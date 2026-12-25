import type { CompactFigureIndexEntry, EraDefinition, FigureRecord } from "../../scripts/schema.ts";

export type ZoomTier = "macro" | "meso" | "micro";

export const PROPHETIC_ZONE_BASE_WIDTH = 420;
export const PROPHETIC_BOUNDARY_GAP = 44;
export const DEFAULT_UNKNOWN_LIFESPAN_YEARS = 55;
export const MIN_BAR_WIDTH_PX = 28;

export const ZOOM_SCALES: Record<ZoomTier, number> = {
  macro: 0.45,
  meso: 1,
  micro: 2.35,
};

export interface EraSegment {
  era: EraDefinition;
  xStart: number;
  xEnd: number;
  width: number;
  pixelsPerYear: number;
}

export interface TimelineLayout {
  zoom: ZoomTier;
  scale: number;
  propheticXStart: number;
  propheticXEnd: number;
  boundaryX: number;
  datedXStart: number;
  totalWidth: number;
  minYear: number;
  maxYear: number;
  segments: EraSegment[];
}

export interface TickMark {
  year: number;
  x: number;
  label: string;
  major: boolean;
}

export interface FigureSpan {
  figure: CompactFigureIndexEntry;
  xStart: number;
  xEnd: number;
  width: number;
  anchorX: number | null;
  anchorMode: "sequence" | "span" | "death_anchored";
  isSequenceOnly: boolean;
}

export interface PackedSpan extends FigureSpan {
  row: number;
}

export interface SemanticZoomConfig {
  zoom: ZoomTier;
  showArabicOnBar: boolean;
  showCoreWorkOnBar: boolean;
  showDatesOnBar: boolean;
  showRegionOnBar: boolean;
  barHeight: number;
  rowGap: number;
  tickStepAntiquity: number;
  tickStepModern: number;
}

/** Converts astronomical-free historical year (no year 0) to a continuous integer axis. */
export function historicalToContinuous(year: number): number {
  if (year === 0) throw new Error("Historical year 0 does not exist.");
  return year > 0 ? year - 1 : year;
}

/** Converts continuous integer axis back to historical BCE/CE year (no year 0). */
export function continuousToHistorical(continuous: number): number {
  return continuous >= 0 ? continuous + 1 : continuous;
}

/** Approximate Hijri year conversion anchored around the Hijrah (622 CE = 1 AH). */
export function gregorianToHijri(year: number): { year: number; suffix: "AH" | "BH" } {
  const cYear = historicalToContinuous(year);
  const hijrahC = historicalToContinuous(622);
  const deltaSolar = cYear - hijrahC;
  if (deltaSolar >= 0) {
    const ah = Math.floor(deltaSolar * 1.030684) + 1;
    return { year: Math.max(1, ah), suffix: "AH" };
  }
  const bh = Math.max(1, Math.ceil(Math.abs(deltaSolar) * 1.030684));
  return { year: bh, suffix: "BH" };
}

export function formatGregorianYear(year: number, approx = false): string {
  const prefix = approx ? "c. " : "";
  if (year < 0) return `${prefix}${Math.abs(year)} BCE`;
  return `${prefix}${year} CE`;
}

export function formatDualYear(year: number, dualDate: boolean, hijriOverride?: string | null, approx = false): string {
  const greg = formatGregorianYear(year, approx);
  if (!dualDate) return greg;
  if (hijriOverride) return `${greg} / ${hijriOverride}`;
  const hijri = gregorianToHijri(year);
  return `${greg} / ${hijri.year} ${hijri.suffix}`;
}

export function formatFigureLifespan(
  figure: Pick<
    CompactFigureIndexEntry | FigureRecord,
    "dateKind" | "sequenceOrder" | "birthYear" | "deathYear" | "birthHijri" | "deathHijri" | "birthApprox" | "deathApprox"
  >,
  dualDate: boolean
): string {
  if (figure.dateKind === "sequence_only") {
    return figure.sequenceOrder ? `Sequence #${figure.sequenceOrder} · Undated` : "Sequence only · Undated";
  }
  if (figure.deathYear === null) {
    return "Date unavailable";
  }
  if (figure.birthYear === null) {
    return `d. ${formatDualYear(figure.deathYear, dualDate, figure.deathHijri, figure.deathApprox)}`;
  }
  const birth = formatGregorianYear(figure.birthYear, figure.birthApprox);
  const death = formatGregorianYear(figure.deathYear, figure.deathApprox);
  if (!dualDate) return `${birth} – ${death}`;
  const bH = figure.birthHijri ?? (() => {
    const h = gregorianToHijri(figure.birthYear);
    return `${h.year} ${h.suffix}`;
  })();
  const dH = figure.deathHijri ?? (() => {
    const h = gregorianToHijri(figure.deathYear);
    return `${h.year} ${h.suffix}`;
  })();
  return `${birth} – ${death} (${bH} – ${dH})`;
}

export function buildTimelineLayout(eras: EraDefinition[], zoom: ZoomTier): TimelineLayout {
  const scale = ZOOM_SCALES[zoom];
  const propheticEra = eras.find((e) => e.isSequenceOnly);
  const datedEras = eras.filter((e) => !e.isSequenceOnly && e.startYear !== null && e.endYear !== null);

  const propheticWidth = propheticEra
    ? Math.max(260, Math.round(PROPHETIC_ZONE_BASE_WIDTH * Math.max(0.72, Math.min(1.3, scale))))
    : 0;
  const propheticXStart = 0;
  const propheticXEnd = propheticXStart + propheticWidth;
  const boundaryX = propheticXEnd + PROPHETIC_BOUNDARY_GAP / 2;
  const datedXStart = propheticEra ? propheticXEnd + PROPHETIC_BOUNDARY_GAP : 0;

  let cursorX = datedXStart;
  const segments: EraSegment[] = [];

  if (propheticEra) {
    segments.push({
      era: propheticEra,
      xStart: propheticXStart,
      xEnd: propheticXEnd,
      width: propheticWidth,
      pixelsPerYear: 0,
    });
  }

  let minYear = Infinity;
  let maxYear = -Infinity;

  for (const era of datedEras) {
    const startYear = era.startYear!;
    const endYear = era.endYear!;
    minYear = Math.min(minYear, startYear);
    maxYear = Math.max(maxYear, endYear);
    const continuousSpan =
      historicalToContinuous(endYear) - historicalToContinuous(startYear) + 1;
    const pixelsPerYear = era.pixelsPerYearBase * scale;
    const width = Math.max(120, Math.round(continuousSpan * pixelsPerYear));
    segments.push({
      era,
      xStart: cursorX,
      xEnd: cursorX + width,
      width,
      pixelsPerYear: width / continuousSpan,
    });
    cursorX += width;
  }

  return {
    zoom,
    scale,
    propheticXStart,
    propheticXEnd,
    boundaryX,
    datedXStart,
    totalWidth: cursorX + 96,
    minYear: Number.isFinite(minYear) ? minYear : -650,
    maxYear: Number.isFinite(maxYear) ? maxYear : 2020,
    segments,
  };
}

export function yearToX(year: number, layout: TimelineLayout): number {
  const datedSegments = layout.segments.filter((s) => !s.era.isSequenceOnly);
  if (datedSegments.length === 0) return layout.datedXStart;

  const targetC = historicalToContinuous(year);
  for (const seg of datedSegments) {
    const startC = historicalToContinuous(seg.era.startYear!);
    const endC = historicalToContinuous(seg.era.endYear!);
    if (targetC >= startC && targetC <= endC) {
      return seg.xStart + (targetC - startC) * seg.pixelsPerYear;
    }
  }
  const first = datedSegments[0]!;
  if (targetC < historicalToContinuous(first.era.startYear!)) return first.xStart;
  const last = datedSegments[datedSegments.length - 1]!;
  return last.xEnd;
}

/** Returns null when x lies inside the sequence-only Prophetic zone or boundary gap. */
export function xToYear(x: number, layout: TimelineLayout): number | null {
  if (x < layout.datedXStart) return null;
  const datedSegments = layout.segments.filter((s) => !s.era.isSequenceOnly);
  if (datedSegments.length === 0) return null;

  for (const seg of datedSegments) {
    if (x >= seg.xStart && x <= seg.xEnd) {
      const startC = historicalToContinuous(seg.era.startYear!);
      const offsetYears = Math.floor((x - seg.xStart) / seg.pixelsPerYear);
      const clamped = Math.min(
        historicalToContinuous(seg.era.endYear!),
        Math.max(startC, startC + offsetYears)
      );
      return continuousToHistorical(clamped);
    }
  }
  const last = datedSegments[datedSegments.length - 1]!;
  if (x > last.xEnd) return last.era.endYear!;
  return null;
}

export function getSemanticZoomConfig(zoom: ZoomTier): SemanticZoomConfig {
  if (zoom === "macro") {
    return {
      zoom,
      showArabicOnBar: false,
      showCoreWorkOnBar: false,
      showDatesOnBar: false,
      showRegionOnBar: false,
      barHeight: 22,
      rowGap: 4,
      tickStepAntiquity: 250,
      tickStepModern: 100,
    };
  }
  if (zoom === "micro") {
    return {
      zoom,
      showArabicOnBar: true,
      showCoreWorkOnBar: true,
      showDatesOnBar: true,
      showRegionOnBar: true,
      barHeight: 42,
      rowGap: 6,
      tickStepAntiquity: 50,
      tickStepModern: 20,
    };
  }
  return {
    zoom,
    showArabicOnBar: true,
    showCoreWorkOnBar: false,
    showDatesOnBar: true,
    showRegionOnBar: false,
    barHeight: 28,
    rowGap: 4,
    tickStepAntiquity: 100,
    tickStepModern: 50,
  };
}

export function getEraTickMarks(layout: TimelineLayout, dualDate: boolean): TickMark[] {
  const cfg = getSemanticZoomConfig(layout.zoom);
  const marks: TickMark[] = [];
  for (const seg of layout.segments) {
    if (seg.era.isSequenceOnly) continue;
    const startYear = seg.era.startYear!;
    const endYear = seg.era.endYear!;
    const step = seg.era.id === "classical-antiquity" ? cfg.tickStepAntiquity : cfg.tickStepModern;
    const firstTickYear = Math.ceil(startYear / step) * step;

    for (let y = firstTickYear; y <= endYear; y += step) {
      if (y === 0) continue;
      if (y < startYear || y > endYear) continue;
      const x = yearToX(y, layout);
      marks.push({
        year: y,
        x,
        label: dualDate ? formatDualYear(y, true) : formatGregorianYear(y),
        major: y % (step * 2) === 0 || y === 622 || y === 2020,
      });
    }
  }
  return marks;
}

export function getFigureSpanPixels(
  figure: CompactFigureIndexEntry,
  layout: TimelineLayout,
  sequenceIndex = 0,
  sequenceTotal = 24
): FigureSpan {
  if (figure.dateKind === "sequence_only") {
    const padding = 16;
    const available = Math.max(200, layout.propheticXEnd - layout.propheticXStart - padding * 2);
    const cols = 4;
    const cellW = available / cols;
    const col = sequenceIndex % cols;
    const xStart = layout.propheticXStart + padding + col * cellW;
    return {
      figure,
      xStart,
      xEnd: xStart + cellW - 8,
      width: Math.max(48, cellW - 8),
      anchorX: null,
      anchorMode: "sequence",
      isSequenceOnly: true,
    };
  }

  const deathYear = figure.deathYear ?? layout.maxYear;
  const deathX = yearToX(deathYear, layout);

  if (figure.birthYear === null) {
    // Death-year anchored: approximate left tail extends backward from deathX
    const approxBirthC = historicalToContinuous(deathYear) - DEFAULT_UNKNOWN_LIFESPAN_YEARS;
    const approxBirthYear = continuousToHistorical(
      Math.max(historicalToContinuous(layout.minYear), approxBirthC)
    );
    const rawStartX = yearToX(approxBirthYear, layout);
    const xStart = Math.min(rawStartX, deathX - MIN_BAR_WIDTH_PX);
    return {
      figure,
      xStart: Math.max(layout.datedXStart, xStart),
      xEnd: deathX,
      width: Math.max(MIN_BAR_WIDTH_PX, deathX - Math.max(layout.datedXStart, xStart)),
      anchorX: deathX,
      anchorMode: "death_anchored",
      isSequenceOnly: false,
    };
  }

  const birthX = yearToX(figure.birthYear, layout);
  const rawWidth = deathX - birthX;
  const width = Math.max(MIN_BAR_WIDTH_PX, rawWidth);
  return {
    figure,
    xStart: birthX,
    xEnd: birthX + width,
    width,
    anchorX: null,
    anchorMode: "span",
    isSequenceOnly: false,
  };
}

export function packLaneRows(spans: FigureSpan[], gapPx = 10): { items: PackedSpan[]; rowCount: number } {
  const dated = spans.filter((s) => !s.isSequenceOnly);
  const sorted = [...dated].sort((a, b) => a.xStart - b.xStart || b.width - a.width);
  const rowEnds: number[] = [];
  const packed: PackedSpan[] = [];

  for (const span of sorted) {
    // Reserve compact label overhang room at macro/meso so bars rarely collide visually
    const effectiveEnd = span.xStart + Math.max(span.width, 116);
    let placedRow = -1;
    for (let r = 0; r < rowEnds.length; r += 1) {
      if (span.xStart >= rowEnds[r]! + gapPx) {
        placedRow = r;
        break;
      }
    }
    if (placedRow === -1) {
      placedRow = rowEnds.length;
      rowEnds.push(effectiveEnd);
    } else {
      rowEnds[placedRow] = effectiveEnd;
    }
    packed.push({ ...span, row: placedRow });
  }

  return { items: packed, rowCount: Math.max(1, rowEnds.length) };
}
