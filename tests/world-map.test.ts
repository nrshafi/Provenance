import { WORLD_LANDMASSES } from "../src/svg/world-landmass.ts";
import { describe, expect, test } from "bun:test";
import type { CompactFigureIndexEntry } from "../scripts/schema.ts";
import { buildDirectedEdges } from "../src/engine/lineage-graph.ts";
import {
  buildMapInfluenceArcs,
  clusterMapFigures,
  filterFiguresByMapYear,
  MAP_HEIGHT,
  MAX_LAT,
  MAP_REGION_PRESETS,
  zoomMapAt,
  MAP_WIDTH,
  mapSliderValueToYear,
  projectLatLng,
  stepHistoricalYear,
} from "../src/engine/world-map.ts";

function makeFig(slug: string, opts: Partial<CompactFigureIndexEntry>): CompactFigureIndexEntry {
  return {
    slug,
    name: slug,
    transliterations: [],
    domain: "islamic_scholars",
    eraId: "early-islam",
    region: "Arabia (Madinah)",
    civilization: "Early Islam",
    dateKind: "dated",
    birthYear: 570,
    deathYear: 632,
    verificationStatus: "primary_verified",
    coreWorks: [],
    citationCount: 1,
    influencedBy: [],
    influenced: [],
    ...opts,
  };
}

describe("world map engine", () => {
  test("projectLatLng is monotonic and bounded within SVG dimensions", () => {
    const nw = projectLatLng(MAX_LAT, -180);
    const se = projectLatLng(-56, 180);
    expect(nw.x).toBe(0);
    expect(nw.y).toBe(0);
    expect(se.x).toBe(MAP_WIDTH);
    expect(se.y).toBe(MAP_HEIGHT);

    const cordoba = projectLatLng(37.89, -4.78);
    const baghdad = projectLatLng(33.32, 44.37);
    expect(cordoba.x).toBeLessThan(baghdad.x);
    expect(cordoba.y).toBeLessThan(baghdad.y);

    const clamped = projectLatLng(200, -400);
    expect(clamped.x).toBe(0);
    expect(clamped.y).toBe(0);
  });

  test("clusterMapFigures merges co-located hubs and splits at high zoom while counting unplotted records", () => {
    const figs = [
      makeFig("a", { coordinates: { lat: 24.4672, lng: 39.6111 }, domain: "prophets_sahabah" }),
      makeFig("b", { coordinates: { lat: 21.4225, lng: 39.8262 }, domain: "prophets_sahabah" }),
      makeFig("c", {
        coordinates: { lat: 33.3152, lng: 44.3661 },
        domain: "scientists_inventors",
        region: "Iraq (Baghdad)",
      }),
      makeFig("adam", {
        dateKind: "sequence_only",
        birthYear: null,
        deathYear: null,
        coordinates: undefined,
      }),
    ];

    const globalView = clusterMapFigures(figs, 1);
    expect(globalView.plottedCount).toBe(3);
    expect(globalView.unplottedCount).toBe(1);
    expect(globalView.clusters.length).toBe(2);

    const zoomedView = clusterMapFigures(figs, 4);
    expect(zoomedView.clusters.length).toBe(3);
  });

  test("buildMapInfluenceArcs creates arched curves and respects focus filtering", () => {
    const figs = [
      makeFig("euclid", { coordinates: { lat: 31.2, lng: 29.9 }, influenced: ["al-khwarizmi"] }),
      makeFig("al-khwarizmi", { coordinates: { lat: 33.3, lng: 44.4 }, influenced: ["newton"] }),
      makeFig("newton", { coordinates: { lat: 52.2, lng: 0.1 } }),
    ];
    const edges = buildDirectedEdges(figs);
    const allArcs = buildMapInfluenceArcs(figs, edges, null);
    expect(allArcs.length).toBe(2);
    expect(allArcs[0]!.d.includes(" Q ")).toBe(true);

    const focused = buildMapInfluenceArcs(figs, edges, "euclid");
    expect(focused.length).toBe(1);
    expect(focused[0]!.targetSlug).toBe("al-khwarizmi");
  });

  test("filterFiguresByMapYear crosses BCE/CE without year 0 and excludes sequence_only", () => {
    const figs = [
      makeFig("augustus", { birthYear: -63, deathYear: 14, coordinates: { lat: 41.9, lng: 12.5 } }),
      makeFig("euclid", { birthYear: null, deathYear: -270, coordinates: { lat: 31.2, lng: 29.9 } }),
      makeFig("adam", { dateKind: "sequence_only", birthYear: null, deathYear: null }),
    ];
    expect(filterFiguresByMapYear(figs, 1, 0).map((f) => f.slug)).toEqual(["augustus"]);
    expect(filterFiguresByMapYear(figs, 0, 10)).toEqual([]);
    expect(filterFiguresByMapYear(figs, -290, 5).map((f) => f.slug)).toEqual(["euclid"]);
    expect(filterFiguresByMapYear(figs, null).length).toBe(3);

    expect(mapSliderValueToYear(0)).toBe(1);
    expect(stepHistoricalYear(-1, 1)).toBe(1);
    expect(stepHistoricalYear(1, -1)).toBe(-1);
  });
});

test("grouped routes join displayed pin centers and never duplicate the same route", () => {
  const points = [
    makeFig("source", { coordinates: { lat: 30, lng: 30 }, influenced: ["east", "near"] }),
    makeFig("near", { coordinates: { lat: 30, lng: 32 }, influenced: ["east"] }),
    makeFig("east", { coordinates: { lat: 30, lng: 90 } }),
  ];
  const { clusters } = clusterMapFigures(points);
  const arcs = buildMapInfluenceArcs(
    points,
    buildDirectedEdges(points),
    null,
    MAP_WIDTH,
    MAP_HEIGHT,
    38,
    clusters,
  );
  expect(arcs).toHaveLength(1);
  expect(arcs[0]!.d).toStartWith(`M ${clusters[0]!.x.toFixed(1)} ${clusters[0]!.y.toFixed(1)} `);
  expect(arcs[0]!.d).toEndWith(`${clusters[1]!.x.toFixed(1)} ${clusters[1]!.y.toFixed(1)}`);
});

test("coastlines include the Arctic without flattening Greenland and preserve inland water", () => {
  expect(projectLatLng(83, -40).y).toBeGreaterThan(0);
  expect(WORLD_LANDMASSES.some(({ d }) => d.includes("ZM"))).toBe(true);
  expect(WORLD_LANDMASSES.every(({ d }) => /^M[0-9., MZ]+Z$/.test(d))).toBe(true);
});

test("wheel zoom keeps the pointer anchored and stops at the scale limits", () => {
  const world = MAP_REGION_PRESETS[0]!;
  const size = { w: 960, h: 600 };
  const zoomed = zoomMapAt(world, size, 640, 260, 2);
  expect(zoomed.x + 640 * zoomed.width / size.w).toBeCloseTo(800);
  expect(zoomed.y + 260 * zoomed.height / size.h).toBeCloseTo(230);
  expect(zoomMapAt(zoomed, size, 640, 260, 0.5)).toBe(world);
  expect(zoomMapAt(world, size, 640, 260, 0.5)).toBe(world);
  const max = zoomMapAt(zoomed, size, 640, 260, 100);
  expect(zoomMapAt(max, size, 640, 260, 2)).toBe(max);
});
