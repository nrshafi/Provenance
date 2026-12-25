import { describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { assertStubOutputPath, transformWikidataRowToStub } from "../scripts/ingest-wikidata.ts";
import { lintDataset } from "../scripts/lint-data.ts";

function createTempRepoCopy(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "provenance-lint-"));
  cpSync(path.join(process.cwd(), "data"), path.join(dir, "data"), { recursive: true });
  return dir;
}

describe("data citation & chronology linter", () => {
  test("repository dataset passes linting with zero errors", () => {
    const result = lintDataset({ rootDir: process.cwd() });
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.stats.verified).toBeGreaterThanOrEqual(80);
    expect(result.stats.sequenceOnly).toBe(24);
  });

  test("rejects primary_verified record with missing citations", () => {
    const dir = createTempRepoCopy();
    try {
      const target = path.join(dir, "data", "curated", "bad-missing-citation.json");
      writeFileSync(
        target,
        JSON.stringify({
          slug: "bad-no-cite",
          name: "Test Scholar",
          transliterations: [],
          domain: "islamic_scholars",
          eraId: "golden-age",
          region: "Iraq",
          civilization: "Abbasid",
          dateKind: "dated",
          birthYear: 800,
          deathYear: 860,
          verificationStatus: "primary_verified",
          coreWorks: [],
          brief: {
            whoTheyWere: "A jurist.",
            whatTheyContributed: "A treatise.",
            whyStillKnown: "Known.",
            shapedLaterLife: "Influenced later jurists.",
          },
          citations: [],
          influencedBy: [],
          influenced: [],
        })
      );
      const res = lintDataset({ rootDir: dir });
      expect(res.ok).toBe(false);
      expect(res.errors.some((e) => e.message.includes("at least one citation"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("rejects blocklisted domain and weak-narration/Isra'iliyyat source", () => {
    const dir = createTempRepoCopy();
    try {
      const target = path.join(dir, "data", "curated", "bad-blocklist.json");
      writeFileSync(
        target,
        JSON.stringify({
          slug: "bad-blocklist-fig",
          name: "Blocklist Test",
          transliterations: [],
          domain: "scientists_inventors",
          eraId: "golden-age",
          region: "Persia",
          civilization: "Abbasid",
          dateKind: "dated",
          birthYear: 900,
          deathYear: 960,
          verificationStatus: "primary_verified",
          coreWorks: [],
          brief: {
            whoTheyWere: "A thinker.",
            whatTheyContributed: "Notes.",
            whyStillKnown: "History.",
            shapedLaterLife: "Later notes.",
          },
          citations: [
            {
              title: "Wiki page",
              sourceType: "archive",
              location: "Online",
              url: "https://en.wikipedia.org/wiki/Al-Kindi",
            },
            {
              title: "Unverified Isra'iliyyat report",
              sourceType: "primary_chronicle",
              location: "Folklore book",
            },
          ],
          influencedBy: [],
          influenced: [],
        })
      );
      const res = lintDataset({ rootDir: dir });
      expect(res.ok).toBe(false);
      expect(res.errors.some((e) => e.rule === "blocked-domain")).toBe(true);
      expect(res.errors.some((e) => e.rule === "blocked-source")).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("rejects post-2020 deathYear and living figures with null deathYear", () => {
    const dir = createTempRepoCopy();
    try {
      writeFileSync(
        path.join(dir, "data", "curated", "bad-2021.json"),
        JSON.stringify({
          slug: "bad-post-2020",
          name: "Post 2020 Figure",
          transliterations: [],
          domain: "scientists_inventors",
          eraId: "modern-era",
          region: "Europe",
          civilization: "Modern",
          dateKind: "dated",
          birthYear: 1940,
          deathYear: 2021,
          verificationStatus: "primary_verified",
          coreWorks: [],
          brief: {
            whoTheyWere: "X",
            whatTheyContributed: "Y",
            whyStillKnown: "Z",
            shapedLaterLife: "W",
          },
          citations: [{ title: "Paper", sourceType: "academic_edition", location: "p. 1" }],
          influencedBy: [],
          influenced: [],
        })
      );
      writeFileSync(
        path.join(dir, "data", "stubs", "bad-living.json"),
        JSON.stringify({
          slug: "bad-living-fig",
          name: "Living Figure",
          transliterations: [],
          domain: "scientists_inventors",
          eraId: "modern-era",
          region: "Global",
          civilization: "Modern",
          dateKind: "dated",
          birthYear: 1970,
          deathYear: null,
          verificationStatus: "seeded_pending",
          coreWorks: [],
          brief: null,
          citations: [],
          influencedBy: [],
          influenced: [],
        })
      );
      const res = lintDataset({ rootDir: dir });
      expect(res.ok).toBe(false);
      expect(res.errors.some((e) => e.message.includes("exceeds hard cap 2020"))).toBe(true);
      expect(res.errors.some((e) => e.message.includes("no living figures"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("rejects auto-written prose on seeded_pending stubs", () => {
    const dir = createTempRepoCopy();
    try {
      writeFileSync(
        path.join(dir, "data", "stubs", "bad-stub-prose.json"),
        JSON.stringify({
          slug: "bad-stub-prose",
          name: "Bad Stub",
          transliterations: [],
          domain: "scientists_inventors",
          eraId: "modern-era",
          region: "Europe",
          civilization: "Modern",
          dateKind: "dated",
          birthYear: 1800,
          deathYear: 1850,
          verificationStatus: "seeded_pending",
          coreWorks: [],
          brief: {
            whoTheyWere: "Inferred prose",
            whatTheyContributed: "Should fail",
            whyStillKnown: "Should fail",
            shapedLaterLife: "Should fail",
          },
          summary: "Also forbidden",
          citations: [],
          influencedBy: [],
          influenced: [],
        })
      );
      const res = lintDataset({ rootDir: dir });
      expect(res.ok).toBe(false);
      expect(res.errors.some((e) => e.message.includes("zero auto-written prose"))).toBe(true);
      expect(res.errors.some((e) => e.message.includes('prose field "summary"'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("protects data/prophets-and-sahabah/ from script imports and blocks external portrait media", () => {
    const dir = createTempRepoCopy();
    try {
      writeFileSync(
        path.join(dir, "data", "prophets-and-sahabah", "bad-imported.json"),
        JSON.stringify({
          slug: "bad-imported-companion",
          name: "Imported Entry",
          transliterations: [],
          domain: "prophets_sahabah",
          eraId: "early-islam",
          region: "Arabia",
          civilization: "Early Islam",
          dateKind: "dated",
          birthYear: 590,
          deathYear: 650,
          verificationStatus: "primary_verified",
          protectedManualOnly: true,
          seededByScript: true,
          coreWorks: [],
          brief: {
            whoTheyWere: "Test",
            whatTheyContributed: "Test",
            whyStillKnown: "Test",
            shapedLaterLife: "Test",
          },
          citations: [
            {
              title: "Sahih al-Bukhari",
              sourceType: "hadith_sahih",
              location: "Book 1, Hadith 1",
              url: "https://example.org/portrait.jpg",
            },
          ],
          influencedBy: [],
          influenced: [],
        })
      );
      mkdirSync(path.join(dir, "data", "stubs"), { recursive: true });
      writeFileSync(
        path.join(dir, "data", "stubs", "bad-prophet-stub.json"),
        JSON.stringify({
          slug: "bad-prophet-stub",
          name: "Prophet Stub",
          transliterations: [],
          domain: "prophets_sahabah",
          eraId: "early-islam",
          region: "Arabia",
          civilization: "Early Islam",
          dateKind: "dated",
          birthYear: 590,
          deathYear: 650,
          verificationStatus: "seeded_pending",
          coreWorks: [],
          brief: null,
          citations: [],
          influencedBy: [],
          influenced: [],
        })
      );

      const res = lintDataset({ rootDir: dir });
      expect(res.ok).toBe(false);
      expect(res.errors.some((e) => e.rule === "protected-folder")).toBe(true);
      expect(res.errors.some((e) => e.rule === "forbidden-media")).toBe(true);
      expect(res.errors.some((e) => e.message.includes("may never target domain"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("ingest-wikidata guardrails block protected directories, post-2020 dates, and prophets_sahabah", () => {
    expect(() =>
      assertStubOutputPath(path.join(process.cwd(), "data", "prophets-and-sahabah", "x.json"))
    ).toThrow();
    expect(() =>
      assertStubOutputPath(path.join(process.cwd(), "data", "curated", "x.json"))
    ).toThrow();
    expect(
      assertStubOutputPath(path.join(process.cwd(), "data", "stubs", "batch.json"))
    ).toContain("stubs");

    expect(
      transformWikidataRowToStub({
        qid: "Q999",
        label: "Too Recent",
        domain: "scientists_inventors",
        region: "Global",
        birthYear: 1940,
        deathYear: 2022,
      })
    ).toBeNull();

    expect(() =>
      transformWikidataRowToStub({
        qid: "Q1000",
        label: "Protected Domain Attempt",
        domain: "prophets_sahabah",
        region: "Arabia",
        birthYear: 580,
        deathYear: 640,
      })
    ).toThrow();

    const stub = transformWikidataRowToStub({
      qid: "Q42",
      label: "Al-Jahiz",
      arabicLabel: "الجاحظ",
      domain: "philosophers_thinkers",
      region: "Iraq",
      birthYear: 776,
      deathYear: 868,
    });
    expect(stub).not.toBeNull();
    expect(stub?.verificationStatus).toBe("seeded_pending");
    expect(stub?.brief).toBeNull();
    expect(stub?.citations).toEqual([]);
  });

  test("validates learning paths, rejects unknown/unverified steps, blocked notes, and invalid coordinates", () => {
    const repoLint = lintDataset({ rootDir: process.cwd() });
    expect(repoLint.ok).toBe(true);
    expect(repoLint.learningPaths?.length).toBe(5);
    const datedWithCoords = repoLint.records.filter(
      (r) => r.dateKind === "dated" && r.coordinates !== undefined
    );
    expect(datedWithCoords.length).toBe(88);

    const dir = createTempRepoCopy();
    try {
      writeFileSync(
        path.join(dir, "data", "learning-paths.json"),
        JSON.stringify([
          {
            id: "bad-path",
            title: "Bad Path",
            subtitle: "Testing invalid steps.",
            themeTag: "QA",
            recommendedView: "lineage",
            estimatedMinutes: 5,
            steps: [
              { slug: "non-existent-slug", focusNote: "Missing figure." },
              { slug: "plato", focusNote: "Stub figure with folklore note." },
            ],
          },
        ])
      );
      writeFileSync(
        path.join(dir, "data", "stubs", "bad-coords.json"),
        JSON.stringify({
          slug: "bad-coords-fig",
          name: "Bad Coords",
          transliterations: [],
          domain: "scientists_inventors",
          eraId: "modern-era",
          region: "Europe",
          civilization: "Modern",
          dateKind: "dated",
          birthYear: 1800,
          deathYear: 1850,
          verificationStatus: "seeded_pending",
          coreWorks: [],
          brief: null,
          citations: [],
          influencedBy: [],
          influenced: [],
          coordinates: { lat: 120, lng: 40 },
        })
      );
      const res = lintDataset({ rootDir: dir });
      expect(res.ok).toBe(false);
      expect(res.errors.some((e) => e.rule === "learning-path-slug")).toBe(true);
      expect(res.errors.some((e) => e.rule === "learning-path-unverified")).toBe(true);
      expect(res.errors.some((e) => e.rule === "blocked-source")).toBe(true);
      expect(res.errors.some((e) => e.message.includes("coordinates must have finite lat"))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
