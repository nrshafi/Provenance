import { describe, expect, test } from "bun:test";
import eras from "../data/eras.json";
import type { CompactFigureIndexEntry, EraDefinition } from "../scripts/schema.ts";
import {
  buildTimelineLayout,
  continuousToHistorical,
  getEraTickMarks,
  getFigureSpanPixels,
  getSemanticZoomConfig,
  gregorianToHijri,
  historicalToContinuous,
  xToYear,
  yearToX,
} from "../src/engine/timeline-math.ts";

const eraList = eras as EraDefinition[];

describe("timeline math engine", () => {
  test("xToYear returns null inside Prophetic sequence zone and boundary gap", () => {
    const layout = buildTimelineLayout(eraList, "meso");
    expect(xToYear(0, layout)).toBeNull();
    expect(xToYear(layout.propheticXEnd - 1, layout)).toBeNull();
    expect(xToYear(layout.boundaryX, layout)).toBeNull();
    expect(xToYear(layout.datedXStart, layout)).toBe(-650);
    expect(xToYear(layout.datedXStart + 2, layout)).toBe(-649);
  });

  test("non-linear era compression allocates more px/year to Golden Age than Classical Antiquity", () => {
    const layout = buildTimelineLayout(eraList, "meso");
    const antiquity = layout.segments.find((s) => s.era.id === "classical-antiquity")!;
    const goldenAge = layout.segments.find((s) => s.era.id === "golden-age")!;
    expect(goldenAge.pixelsPerYear).toBeGreaterThan(antiquity.pixelsPerYear * 2);
  });

  test("semantic zoom tiers scale width and metadata progressively", () => {
    const macro = buildTimelineLayout(eraList, "macro");
    const meso = buildTimelineLayout(eraList, "meso");
    const micro = buildTimelineLayout(eraList, "micro");
    expect(macro.totalWidth).toBeLessThan(meso.totalWidth);
    expect(meso.totalWidth).toBeLessThan(micro.totalWidth);

    expect(getSemanticZoomConfig("macro").showDatesOnBar).toBe(false);
    expect(getSemanticZoomConfig("meso").showDatesOnBar).toBe(true);
    expect(getSemanticZoomConfig("micro").showCoreWorkOnBar).toBe(true);
  });

  test("death-year anchoring pins right edge to yearToX(deathYear)", () => {
    const layout = buildTimelineLayout(eraList, "meso");
    const fatima: CompactFigureIndexEntry = {
      slug: "fatima-al-fihri",
      name: "Fatima al-Fihri",
      transliterations: [],
      domain: "islamic_scholars",
      eraId: "golden-age",
      region: "North Africa (Fez)",
      civilization: "Idrisid Morocco",
      dateKind: "dated",
      birthYear: null,
      deathYear: 880,
      verificationStatus: "primary_verified",
      coreWorks: [],
      citationCount: 1,
      influencedBy: [],
      influenced: [],
    };
    const span = getFigureSpanPixels(fatima, layout);
    expect(span.anchorMode).toBe("death_anchored");
    expect(span.anchorX).toBeCloseTo(yearToX(880, layout), 4);
    expect(span.xEnd).toBeCloseTo(yearToX(880, layout), 4);
    expect(span.xStart).toBeLessThan(span.xEnd);
  });

  test("historical continuous conversion skips year 0 and Hijri epoch aligns around 622 CE", () => {
    expect(historicalToContinuous(-1)).toBe(-1);
    expect(historicalToContinuous(1)).toBe(0);
    expect(continuousToHistorical(-1)).toBe(-1);
    expect(continuousToHistorical(0)).toBe(1);
    expect(() => historicalToContinuous(0)).toThrow();

    expect(gregorianToHijri(622)).toEqual({ year: 1, suffix: "AH" });
    expect(gregorianToHijri(632).suffix).toBe("AH");
    expect(gregorianToHijri(632).year).toBe(11);
    expect(gregorianToHijri(570).suffix).toBe("BH");
  });

  test("Golden Age era ticks align on round historical years without year-0 drift", () => {
    const layout = buildTimelineLayout(eraList, "meso");
    const tickYears = getEraTickMarks(layout, false).map((t) => t.year);
    expect(tickYears).toContain(850);
    expect(tickYears).toContain(900);
    expect(tickYears).toContain(1000);
    expect(tickYears).not.toContain(851);
    expect(tickYears).not.toContain(1001);
    expect(tickYears).not.toContain(0);
  });
});
