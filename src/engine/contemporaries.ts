import type { CompactFigureIndexEntry, FigureRecord } from "../../scripts/schema.ts";
import { continuousToHistorical, historicalToContinuous } from "./timeline-math.ts";

export const APPROX_DEATH_SPAN_YEARS = 50;

export interface EffectiveLifespan {
  startYear: number;
  endYear: number;
  startContinuous: number;
  endContinuous: number;
  approximate: boolean;
}

export interface LifespanOverlap {
  startYear: number;
  endYear: number;
  overlapYears: number;
  approximate: boolean;
}

export interface ContemporaryMatch {
  figure: CompactFigureIndexEntry;
  overlap: LifespanOverlap;
}

type DateCapable = Pick<
  CompactFigureIndexEntry | FigureRecord,
  "slug" | "dateKind" | "birthYear" | "deathYear" | "birthApprox" | "deathApprox"
>;

/** Returns null for sequence_only records so undated Prophets never produce artificial overlaps. */
export function getEffectiveLifespan(figure: DateCapable): EffectiveLifespan | null {
  if (figure.dateKind === "sequence_only" || figure.deathYear === null) {
    return null;
  }
  const endC = historicalToContinuous(figure.deathYear);
  if (figure.birthYear === null) {
    const startC = endC - APPROX_DEATH_SPAN_YEARS;
    return {
      startYear: continuousToHistorical(startC),
      endYear: figure.deathYear,
      startContinuous: startC,
      endContinuous: endC,
      approximate: true,
    };
  }
  const startC = historicalToContinuous(figure.birthYear);
  return {
    startYear: figure.birthYear,
    endYear: figure.deathYear,
    startContinuous: startC,
    endContinuous: endC,
    approximate: Boolean(figure.birthApprox || figure.deathApprox),
  };
}

/** Computes exact overlap years across BCE/CE using continuous year coordinates (no year 0). */
export function computeLifespanOverlap(a: DateCapable, b: DateCapable): LifespanOverlap | null {
  const spanA = getEffectiveLifespan(a);
  const spanB = getEffectiveLifespan(b);
  if (!spanA || !spanB) return null;

  const startC = Math.max(spanA.startContinuous, spanB.startContinuous);
  const endC = Math.min(spanA.endContinuous, spanB.endContinuous);
  if (startC > endC) return null;

  return {
    startYear: continuousToHistorical(startC),
    endYear: continuousToHistorical(endC),
    overlapYears: endC - startC + 1,
    approximate: spanA.approximate || spanB.approximate,
  };
}

export function findContemporaries(
  target: DateCapable,
  allFigures: CompactFigureIndexEntry[],
  limit = 12
): ContemporaryMatch[] {
  if (target.dateKind === "sequence_only") return [];

  const matches: ContemporaryMatch[] = [];
  for (const candidate of allFigures) {
    if (candidate.slug === target.slug) continue;
    if (candidate.dateKind === "sequence_only") continue;
    const overlap = computeLifespanOverlap(target, candidate);
    if (overlap) {
      matches.push({ figure: candidate, overlap });
    }
  }

  matches.sort(
    (a, b) =>
      b.overlap.overlapYears - a.overlap.overlapYears ||
      Number(b.figure.verificationStatus === "primary_verified") -
        Number(a.figure.verificationStatus === "primary_verified") ||
      a.figure.name.localeCompare(b.figure.name)
  );
  return matches.slice(0, limit);
}

export function findFiguresAliveInYear(
  year: number,
  allFigures: CompactFigureIndexEntry[]
): CompactFigureIndexEntry[] {
  if (year === 0) return [];
  const targetC = historicalToContinuous(year);
  return allFigures.filter((figure) => {
    const span = getEffectiveLifespan(figure);
    if (!span) return false;
    return targetC >= span.startContinuous && targetC <= span.endContinuous;
  });
}
