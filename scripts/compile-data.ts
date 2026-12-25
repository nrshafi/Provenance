import { createHash } from "node:crypto";
import { lintDataset } from "./lint-data.ts";
import type {
  CompactFigureIndexEntry,
  DataIndexPayload,
  DataManifest,
  FigureRecord,
} from "./schema.ts";

export interface CompiledDataset {
  indexHash: string;
  indexFileName: string;
  indexJson: string;
  manifest: DataManifest;
  manifestJson: string;
  figures: {
    slug: string;
    fileName: string;
    publicPath: string;
    json: string;
  }[];
  stats: {
    total: number;
    verified: number;
    pending: number;
  };
}

export function sha256Short(content: string | Uint8Array): string {
  return createHash("sha256").update(content).digest("hex").slice(0, 10);
}

function sortFiguresChronologically(records: FigureRecord[]): FigureRecord[] {
  return [...records].sort((a, b) => {
    if (a.dateKind === "sequence_only" && b.dateKind === "sequence_only") {
      return (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0);
    }
    if (a.dateKind === "sequence_only") return -1;
    if (b.dateKind === "sequence_only") return 1;
    const aYear = a.birthYear ?? (a.deathYear ?? 0) - 55;
    const bYear = b.birthYear ?? (b.deathYear ?? 0) - 55;
    if (aYear !== bYear) return aYear - bYear;
    return a.name.localeCompare(b.name);
  });
}

function toCompactEntry(record: FigureRecord): CompactFigureIndexEntry {
  return {
    slug: record.slug,
    name: record.name,
    ...(record.arabicName ? { arabicName: record.arabicName } : {}),
    ...(record.honorific ? { honorific: record.honorific } : {}),
    transliterations: record.transliterations,
    domain: record.domain,
    eraId: record.eraId,
    region: record.region,
    civilization: record.civilization,
    dateKind: record.dateKind,
    ...(record.sequenceOrder !== undefined ? { sequenceOrder: record.sequenceOrder } : {}),
    birthYear: record.birthYear,
    deathYear: record.deathYear,
    ...(record.birthHijri !== undefined ? { birthHijri: record.birthHijri } : {}),
    ...(record.deathHijri !== undefined ? { deathHijri: record.deathHijri } : {}),
    ...(record.birthApprox ? { birthApprox: true } : {}),
    ...(record.deathApprox ? { deathApprox: true } : {}),
    verificationStatus: record.verificationStatus,
    ...(record.medallionId ? { medallionId: record.medallionId } : {}),
    coreWorks: record.coreWorks,
    citationCount: record.citations.length,
    influencedBy: record.influencedBy,
    influenced: record.influenced,
    ...(record.coordinates ? { coordinates: record.coordinates } : {}),
  };
}

export function compileDataset(rootDir = process.cwd()): CompiledDataset {
  const lint = lintDataset({ rootDir });
  if (!lint.ok || !lint.eras || !lint.contextEvents) {
    const summary = lint.errors.map((e) => `[${e.rule}] ${e.file}: ${e.message}`).join("\n");
    throw new Error(`Cannot compile dataset because linting failed:\n${summary}`);
  }

  const ordered = sortFiguresChronologically(lint.records);
  const compactFigures = ordered.map(toCompactEntry);

  const indexPayload: DataIndexPayload = {
    generatedAt: "2026-12-25",
    eras: lint.eras,
    contextEvents: lint.contextEvents,
    learningPaths: lint.learningPaths ?? [],
    figures: compactFigures,
  };
  const indexJson = JSON.stringify(indexPayload);
  const indexHash = sha256Short(indexJson);
  const indexFileName = `index.${indexHash}.json`;
  const indexPath = `/data/${indexFileName}`;

  const manifestFigures: Record<string, string> = {};
  const figures = ordered.map((record) => {
    const json = JSON.stringify(record);
    const hash = sha256Short(json);
    const fileName = `${record.slug}.${hash}.json`;
    const publicPath = `/data/figures/${fileName}`;
    manifestFigures[record.slug] = publicPath;
    return {
      slug: record.slug,
      fileName,
      publicPath,
      json,
    };
  });

  const manifest: DataManifest = {
    version: indexHash,
    indexPath,
    totalFigures: lint.stats.total,
    verifiedCount: lint.stats.verified,
    pendingCount: lint.stats.pending,
    figures: manifestFigures,
  };
  const manifestJson = JSON.stringify(manifest);

  return {
    indexHash,
    indexFileName,
    indexJson,
    manifest,
    manifestJson,
    figures,
    stats: {
      total: lint.stats.total,
      verified: lint.stats.verified,
      pending: lint.stats.pending,
    },
  };
}
