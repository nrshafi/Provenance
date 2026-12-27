import type { CompactFigureIndexEntry, DomainId } from "../../scripts/schema.ts";
import type { LineageEdge } from "./lineage-graph.ts";
import {
  continuousToHistorical,
  DEFAULT_UNKNOWN_LIFESPAN_YEARS,
  historicalToContinuous,
} from "./timeline-math.ts";

export const MAP_WIDTH = 1200;
export const MAP_HEIGHT = 560;
export const MIN_LNG = -180;
export const MAX_LNG = 180;
export const MIN_LAT = -56;
export const MAX_LAT = 84;

export interface MapRegionPreset {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MAP_REGION_PRESETS: MapRegionPreset[] = [
  { id: "global", label: "Global", x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT },
  { id: "arabia-levant", label: "Arabia & Levant", x: 665, y: 155, width: 145, height: 120 },
  { id: "persia-central-asia", label: "Persia & Central Asia", x: 715, y: 110, width: 175, height: 140 },
  { id: "mediterranean-europe", label: "Mediterranean & Europe", x: 520, y: 55, width: 225, height: 165 },
  { id: "south-east-asia", label: "South & East Asia", x: 805, y: 135, width: 265, height: 185 },
  { id: "africa", label: "Africa", x: 520, y: 165, width: 275, height: 330 },
  { id: "americas", label: "Americas", x: 30, y: 10, width: 490, height: 550 },
];

export function mapViewport(x: number, y: number, width: number, height: number): MapRegionPreset {
  const clamp = (v: number, max: number) => max <= 0 ? max / 2 : Math.min(max, Math.max(0, v));
  return {
    id: "custom",
    label: "Custom view",
    width,
    height,
    x: clamp(x - width / 2, MAP_WIDTH - width),
    y: clamp(y - height / 2, MAP_HEIGHT - height),
  };
}

export function zoomMapAt(
  view: MapRegionPreset,
  size: { w: number; h: number },
  x: number,
  y: number,
  factor: number,
): MapRegionPreset {
  const scale = Math.min(size.w / view.width, size.h / view.height);
  const min = Math.min(size.w / MAP_WIDTH, size.h / MAP_HEIGHT);
  const next = Math.max(min, Math.min(14, scale * factor));
  if (Math.abs(next - scale) < 1e-8) return view;
  if (next === min) return MAP_REGION_PRESETS[0]!;
  // Keep the geographic point under the cursor fixed, including letterboxed presets.
  const shift = 1 / scale - 1 / next;
  return mapViewport(
    view.x + view.width / 2 + (x - size.w / 2) * shift,
    view.y + view.height / 2 + (y - size.h / 2) * shift,
    size.w / next,
    size.h / next,
  );
}

export interface MapCluster {
  id: string;
  x: number;
  y: number;
  lat: number;
  lng: number;
  figures: CompactFigureIndexEntry[];
  primaryDomain: DomainId;
  domainCounts: Partial<Record<DomainId, number>>;
  label: string;
}

export interface MapInfluenceArc {
  id: string;
  sourceSlug: string;
  targetSlug: string;
  d: string;
  lengthPx: number;
}

export function projectLatLng(
  lat: number,
  lng: number,
  width = MAP_WIDTH,
  height = MAP_HEIGHT,
): { x: number; y: number } {
  const clampedLng = Math.max(MIN_LNG, Math.min(MAX_LNG, lng));
  const clampedLat = Math.max(MIN_LAT, Math.min(MAX_LAT, lat));
  const x = ((clampedLng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * width;
  const y = ((MAX_LAT - clampedLat) / (MAX_LAT - MIN_LAT)) * height;
  return { x, y };
}

function resolveClusterLabel(lat: number, lng: number, figures: CompactFigureIndexEntry[]): string {
  const count = figures.length;
  if (count === 1) {
    const slug = figures[0]?.slug;
    if (slug === "ibn-al-haytham") return "Cairo";
    if (slug === "al-azami") return "Riyadh";
    if (slug === "rumi") return "Konya";
    if (slug === "einstein") return "Princeton";
    if (slug === "al-shafii") return "Cairo";
    if (slug === "al-farabi") return "Damascus";
    if (slug === "ibn-khaldun") return "Tunis";
    if (slug === "ibn-arabi") return "Murcia & Damascus";
    if (slug === "ibn-battuta") return "Tangier";
    if (slug === "zheng-he") return "Nanjing";
    const first = figures[0];
    if (!first) return "Location";
    const parenMatches = [...first.region.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]).filter(Boolean);
    if (parenMatches.length === 1 && parenMatches[0]) return parenMatches[0];
    const parts = first.region
      .split("&")
      .map((s) => s.trim())
      .filter(Boolean);
    return parts[parts.length - 1] ?? first.region;
  }

  // A zoomed-out pin can span many regions. Name the span, not a single city at its centroid.
  const extent = (axis: "lat" | "lng") => {
    const values = figures.map((f) => f.coordinates![axis]);
    return Math.max(...values) - Math.min(...values);
  };
  if (extent("lng") > 13 || extent("lat") > 10) {
    const axis = extent("lng") > extent("lat") ? "lng" : "lat";
    const sorted = [...figures].sort((a, b) => a.coordinates![axis] - b.coordinates![axis]);
    const ends = [sorted[0]!, sorted.at(-1)!].map((f) =>
      resolveClusterLabel(f.coordinates!.lat, f.coordinates!.lng, [f]),
    );
    return [...new Set(ends)].join(" to ");
  }

  // Disambiguate multi-figure geographic clusters using centroid coordinates
  if (lat >= 35 && lat <= 43 && lng >= -80 && lng <= -70) return "US East Coast";
  if (lat >= 48 && lat <= 55 && lng >= -4 && lng <= 9) return "Western Europe";
  if (lat >= 53 && lat <= 57 && lng >= 17 && lng <= 23) return "Baltic & Prussia";
  if (lat >= 44 && lat <= 52 && lng >= 9 && lng <= 16) return "Central Europe & N. Italy";
  if (lat >= 34 && lat <= 40 && lng >= -7 && lng <= 1) return "Iberia & Morocco";
  if (lat >= 36 && lat <= 43 && lng >= 9 && lng <= 17) return "Italy, Sicily & Tunis";
  if (lat >= 36 && lat <= 43 && lng >= 22 && lng <= 30) return "Athens & Istanbul";
  if (lat >= 28 && lat <= 33 && lng >= 28 && lng <= 33) return "Egypt (Cairo & Alexandria)";
  if (lat >= 31 && lat <= 35 && lng >= 34 && lng <= 38) return "Levant (Damascus & Jerusalem)";
  if (lat >= 21 && lat <= 26 && lng >= 38 && lng <= 42) return "Hijaz (Makkah & Madinah)";
  if (lat >= 31 && lat <= 36 && lng >= 42 && lng <= 47) return "Iraq (Baghdad & Kufa)";
  if (lat >= 35 && lat <= 43 && lng >= 56 && lng <= 66) return "Khurasan & Transoxiana";
  if (lat >= 24 && lat <= 29 && lng >= 74 && lng <= 80) return "Northern India";
  if (lat >= 24 && lat <= 28 && lng >= 82 && lng <= 88) return "Patna (Kusumapura)";
  if (lat >= 30 && lat <= 38 && lng >= 110 && lng <= 122) return "Eastern China";

  const first = figures[0];
  if (!first) return "Location";
  const parenMatch = /\(([^)]+)\)/.exec(first.region);
  if (parenMatch?.[1]) return parenMatch[1];
  return first.region.split("&")[0]?.trim() || first.region;
}

export function clusterMapFigures(
  figures: CompactFigureIndexEntry[],
  zoomScale = 1,
  width = MAP_WIDTH,
  height = MAP_HEIGHT,
  clusterRadius = 22 / Math.max(1, zoomScale),
): {
  clusters: MapCluster[];
  plottedCount: number;
  unplottedCount: number;
} {
  const geocoded = figures.filter((f) => f.coordinates !== undefined);
  const unplottedCount = figures.length - geocoded.length;
  const threshold = clusterRadius;

  const sorted = [...geocoded].sort((a, b) => a.slug.localeCompare(b.slug));
  const buckets: {
    sumX: number;
    sumY: number;
    sumLat: number;
    sumLng: number;
    figures: CompactFigureIndexEntry[];
  }[] = [];

  for (const fig of sorted) {
    const coords = fig.coordinates!;
    const pt = projectLatLng(coords.lat, coords.lng, width, height);
    let matched = buckets.find((bucket) => {
      const cx = bucket.sumX / bucket.figures.length;
      const cy = bucket.sumY / bucket.figures.length;
      return Math.hypot(pt.x - cx, pt.y - cy) <= threshold;
    });
    if (matched) {
      matched.sumX += pt.x;
      matched.sumY += pt.y;
      matched.sumLat += coords.lat;
      matched.sumLng += coords.lng;
      matched.figures.push(fig);
    } else {
      buckets.push({
        sumX: pt.x,
        sumY: pt.y,
        sumLat: coords.lat,
        sumLng: coords.lng,
        figures: [fig],
      });
    }
  }

  // Moving centroids can bring adjacent buckets back into collision on a small map.
  for (let i = 0; i < buckets.length; i++) {
    const a = buckets[i]!;
    for (let j = i + 1; j < buckets.length; j++) {
      const b = buckets[j]!;
      if (
        Math.hypot(
          a.sumX / a.figures.length - b.sumX / b.figures.length,
          a.sumY / a.figures.length - b.sumY / b.figures.length,
        ) >= threshold
      )
        continue;
      a.figures.push(...b.figures);
      a.sumX += b.sumX;
      a.sumY += b.sumY;
      a.sumLat += b.sumLat;
      a.sumLng += b.sumLng;
      buckets.splice(j, 1);
      i = -1;
      break;
    }
  }

  const clusters: MapCluster[] = buckets.map((b) => {
    const count = b.figures.length;
    const domainCounts: Partial<Record<DomainId, number>> = {};
    for (const fig of b.figures) {
      domainCounts[fig.domain] = (domainCounts[fig.domain] ?? 0) + 1;
    }
    const primaryDomain = (Object.entries(domainCounts).sort(
      (a, bEntry) => (bEntry[1] ?? 0) - (a[1] ?? 0) || a[0].localeCompare(bEntry[0]),
    )[0]?.[0] ?? "scientists_inventors") as DomainId;

    const lat = b.sumLat / count;
    const lng = b.sumLng / count;
    return {
      id:
        b.figures
          .map((f) => f.slug)
          .slice(0, 3)
          .join("-") + (count > 3 ? `-${count}` : ""),
      x: b.sumX / count,
      y: b.sumY / count,
      lat,
      lng,
      figures: [...b.figures].sort((a, c) => a.name.localeCompare(c.name)),
      primaryDomain,
      domainCounts,
      label: resolveClusterLabel(lat, lng, b.figures),
    };
  });

  clusters.sort((a, b) => b.figures.length - a.figures.length || a.label.localeCompare(b.label));

  return {
    clusters,
    plottedCount: geocoded.length,
    unplottedCount,
  };
}

export function buildMapInfluenceArcs(
  figures: CompactFigureIndexEntry[],
  edges: LineageEdge[],
  focusSlug: string | null,
  width = MAP_WIDTH,
  height = MAP_HEIGHT,
  maxGlobalArcs = 38,
  clusters: MapCluster[] = [],
): MapInfluenceArc[] {
  const bySlug = new Map<string, CompactFigureIndexEntry>();
  for (const fig of figures) {
    if (fig.coordinates) bySlug.set(fig.slug, fig);
  }

  const markers = new Map<string, MapCluster>();
  for (const cluster of clusters) for (const f of cluster.figures) markers.set(f.slug, cluster);
  const drawn = new Set<string>();
  const arcs: MapInfluenceArc[] = [];
  for (const edge of edges) {
    if (focusSlug && edge.source !== focusSlug && edge.target !== focusSlug) continue;
    const src = bySlug.get(edge.source);
    const dst = bySlug.get(edge.target);
    if (!src?.coordinates || !dst?.coordinates) continue;
    const p1 =
      markers.get(src.slug) ?? projectLatLng(src.coordinates.lat, src.coordinates.lng, width, height);
    const p2 =
      markers.get(dst.slug) ?? projectLatLng(dst.coordinates.lat, dst.coordinates.lng, width, height);
    const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (dist < (clusters.length ? 0.01 : 10)) continue;
    if (clusters.length) {
      const key = [`${p1.x},${p1.y}`, `${p2.x},${p2.y}`].sort().join(":");
      if (drawn.has(key)) continue;
      drawn.add(key);
    }

    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    const lift = Math.min(72, Math.max(14, dist * 0.22));
    const ctrlY = Math.max(8, midY - lift);
    const d = `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    arcs.push({
      id: `${edge.source}->${edge.target}`,
      sourceSlug: edge.source,
      targetSlug: edge.target,
      d,
      lengthPx: dist,
    });
  }

  if (!focusSlug && arcs.length > maxGlobalArcs) {
    arcs.sort((a, b) => b.lengthPx - a.lengthPx || a.id.localeCompare(b.id));
    return arcs.slice(0, maxGlobalArcs);
  }
  return arcs;
}

/** Filters figures whose lifespan overlaps [year - windowYears, year + windowYears], skipping year 0. */
export function filterFiguresByMapYear(
  figures: CompactFigureIndexEntry[],
  year: number | null,
  windowYears = 0,
): CompactFigureIndexEntry[] {
  if (year === null) return figures;
  if (year === 0) return [];
  const centerC = historicalToContinuous(year);
  const minC = centerC - windowYears;
  const maxC = centerC + windowYears;

  return figures.filter((fig) => {
    if (fig.dateKind !== "dated" || fig.deathYear === null) return false;
    const deathC = historicalToContinuous(fig.deathYear);
    const birthC =
      fig.birthYear !== null
        ? historicalToContinuous(fig.birthYear)
        : Math.max(historicalToContinuous(-650), deathC - DEFAULT_UNKNOWN_LIFESPAN_YEARS);
    return birthC <= maxC && deathC >= minC;
  });
}

/** Steps a map scrubber slider index smoothly over historical years without ever returning 0. */
export function mapSliderValueToYear(val: number): number {
  const clamped = Math.max(-650, Math.min(2020, Math.round(val)));
  return clamped === 0 ? 1 : clamped;
}

export function stepHistoricalYear(year: number, delta: number): number {
  const nextC = historicalToContinuous(year) + delta;
  const bounded = Math.max(historicalToContinuous(-650), Math.min(historicalToContinuous(2020), nextC));
  return continuousToHistorical(bounded);
}
