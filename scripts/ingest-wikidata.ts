import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  isDomainId,
  MAX_ALLOWED_YEAR,
  type DomainId,
  type FigureRecord,
} from "./schema.ts";

export interface RawWikidataRow {
  qid: string;
  label: string;
  arabicLabel?: string;
  domain: string;
  region: string;
  civilization?: string;
  birthYear: number | null;
  deathYear: number | null;
  coreWorks?: string[];
  transliterations?: string[];
  coordinates?: { lat: number; lng: number };
}

export function slugifyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function resolveEraForYears(birthYear: number | null, deathYear: number): string {
  const anchor = birthYear !== null ? Math.round((birthYear + deathYear) / 2) : deathYear;
  if (anchor < 500) return "classical-antiquity";
  if (anchor < 750) return "early-islam";
  if (anchor <= 1258) return "golden-age";
  if (anchor <= 1699) return "late-medieval-early-modern";
  return "modern-era";
}

export function assertStubOutputPath(targetPath: string, repoRoot = process.cwd()): string {
  const stubsDir = path.resolve(repoRoot, "data", "stubs");
  const resolvedTarget = path.resolve(targetPath);
  const relative = path.relative(stubsDir, resolvedTarget);
  if (relative.startsWith("..") || path.isAbsolute(relative) || relative.length === 0) {
    throw new Error(
      `Refusing to write outside data/stubs/. Target "${resolvedTarget}" is protected.`
    );
  }
  return resolvedTarget;
}

export function transformWikidataRowToStub(
  row: RawWikidataRow,
  importedAt = new Date().toISOString().slice(0, 10)
): FigureRecord | null {
  if (!isDomainId(row.domain)) {
    throw new Error(`Invalid domain "${row.domain}" for Wikidata item ${row.qid}.`);
  }
  if (row.domain === "prophets_sahabah") {
    throw new Error(
      `Refusing to seed "${row.label}" (${row.qid}): prophets_sahabah is strictly manual-only.`
    );
  }
  if (row.deathYear === null || !Number.isInteger(row.deathYear)) {
    return null; // Drop living figures or undated items.
  }
  if (row.deathYear === 0 || row.deathYear > MAX_ALLOWED_YEAR) {
    return null; // Enforce <= 2020 hard cap and zero year 0.
  }
  const birthYear =
    row.birthYear !== null && Number.isInteger(row.birthYear) && row.birthYear !== 0
      ? row.birthYear
      : null;
  if (birthYear !== null && birthYear > row.deathYear) {
    return null;
  }

  const slug = slugifyName(row.label);
  if (!slug) return null;

  const hasValidCoords =
    row.coordinates !== undefined &&
    Number.isFinite(row.coordinates.lat) &&
    Number.isFinite(row.coordinates.lng) &&
    row.coordinates.lat >= -90 &&
    row.coordinates.lat <= 90 &&
    row.coordinates.lng >= -180 &&
    row.coordinates.lng <= 180;

  return {
    slug,
    name: row.label.trim(),
    ...(row.arabicLabel?.trim() ? { arabicName: row.arabicLabel.trim() } : {}),
    transliterations: row.transliterations ?? [],
    domain: row.domain as Exclude<DomainId, "prophets_sahabah">,
    eraId: resolveEraForYears(birthYear, row.deathYear),
    region: row.region.trim() || "Unknown Region",
    civilization: row.civilization?.trim() || "Historical Record",
    dateKind: "dated",
    birthYear,
    deathYear: row.deathYear,
    verificationStatus: "seeded_pending",
    wikidataId: row.qid,
    coreWorks: row.coreWorks ?? [],
    brief: null,
    citations: [],
    influencedBy: [],
    influenced: [],
    ...(hasValidCoords ? { coordinates: { lat: row.coordinates!.lat, lng: row.coordinates!.lng } } : {}),
    importedAt,
    seededByScript: true,
  };
}

function collectExistingProtectedSlugs(repoRoot: string): Set<string> {
  const slugs = new Set<string>();
  for (const dir of ["prophets-and-sahabah", "curated"]) {
    const full = path.join(repoRoot, "data", dir);
    if (!existsSync(full)) continue;
    for (const file of readdirSync(full).filter((f) => f.endsWith(".json"))) {
      const parsed = JSON.parse(readFileSync(path.join(full, file), "utf8"));
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of list) {
        if (item && typeof item.slug === "string") slugs.add(item.slug);
      }
    }
  }
  return slugs;
}

const DEFAULT_SPARQL_QUERY = `
SELECT DISTINCT ?item ?itemLabel ?arabicLabel ?birth ?death ?countryLabel WHERE {
  VALUES ?occ { wd:Q901 wd:Q170790 wd:Q39631 wd:Q4964182 }
  ?item wdt:P31 wd:Q5 ;
        wdt:P106 ?occ ;
        wdt:P570 ?deathDate .
  OPTIONAL { ?item wdt:P569 ?birthDate . }
  OPTIONAL { ?item wdt:P27 ?country . }
  OPTIONAL { ?item rdfs:label ?arabicLabel FILTER (LANG(?arabicLabel) = "ar") . }
  BIND(YEAR(?deathDate) AS ?death)
  BIND(YEAR(?birthDate) AS ?birth)
  FILTER(?death <= 2020 && ?death > 0)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 25
`.trim();

function parseYearFromSparql(val?: string): number | null {
  if (!val) return null;
  const n = Number.parseInt(val, 10);
  return Number.isInteger(n) && n !== 0 ? n : null;
}

async function fetchLiveWikidataRows(): Promise<RawWikidataRow[]> {
  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(DEFAULT_SPARQL_QUERY)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "ProvenanceHistoricalAtlas/0.1 (static metadata seeder)",
      Accept: "application/sparql-results+json",
    },
  });
  if (!res.ok) {
    throw new Error(`Wikidata SPARQL request failed with HTTP ${res.status}.`);
  }
  const json = (await res.json()) as {
    results: { bindings: Record<string, { value: string }>[] };
  };
  return json.results.bindings.map((b) => {
    const uri = b.item?.value ?? "";
    const qid = uri.split("/").pop() ?? "Q0";
    return {
      qid,
      label: b.itemLabel?.value ?? qid,
      arabicLabel: b.arabicLabel?.value,
      domain: "scientists_inventors",
      region: b.countryLabel?.value ?? "Global",
      civilization: "Historical Record",
      birthYear: parseYearFromSparql(b.birth?.value),
      deathYear: parseYearFromSparql(b.death?.value),
    };
  });
}

function parseArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 ? args[idx + 1] : undefined;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const fixturePath = parseArg(args, "--fixture");
  const outArg = parseArg(args, "--out") ?? path.join("data", "stubs", "wikidata-batch.json");
  const repoRoot = process.cwd();
  const safeOutPath = assertStubOutputPath(path.resolve(repoRoot, outArg), repoRoot);

  const rawRows: RawWikidataRow[] = fixturePath
    ? (JSON.parse(readFileSync(path.resolve(repoRoot, fixturePath), "utf8")) as RawWikidataRow[])
    : await fetchLiveWikidataRows();

  const protectedSlugs = collectExistingProtectedSlugs(repoRoot);
  const existingStubs = new Map<string, FigureRecord>();
  if (existsSync(safeOutPath)) {
    const current = JSON.parse(readFileSync(safeOutPath, "utf8"));
    const list = Array.isArray(current) ? current : [current];
    for (const item of list) {
      if (item && typeof item.slug === "string") existingStubs.set(item.slug, item);
    }
  }

  let skippedProtected = 0;
  let skippedPost2020 = 0;
  let added = 0;

  for (const row of rawRows) {
    const candidate = transformWikidataRowToStub(row);
    if (!candidate) {
      skippedPost2020 += 1;
      continue;
    }
    if (protectedSlugs.has(candidate.slug)) {
      skippedProtected += 1;
      continue;
    }
    if (!existingStubs.has(candidate.slug)) {
      existingStubs.set(candidate.slug, candidate);
      added += 1;
    }
  }

  mkdirSync(path.dirname(safeOutPath), { recursive: true });
  const sorted = Array.from(existingStubs.values()).sort((a, b) => a.slug.localeCompare(b.slug));
  writeFileSync(safeOutPath, `${JSON.stringify(sorted, null, 2)}\n`, "utf8");
  console.log(
    `[OK] Wrote ${sorted.length} metadata-only stub(s) to ${path.relative(repoRoot, safeOutPath)} (added=${added}, skippedProtected=${skippedProtected}, dropped=${skippedPost2020}).`
  );
}
