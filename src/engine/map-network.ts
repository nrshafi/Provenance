import type { CompactFigureIndexEntry } from "../../scripts/schema.ts";
import { collectDescendants, type LineageEdge } from "./lineage-graph.ts";
import { mapViewport, projectLatLng } from "./world-map.ts";

export function mappedPerson(figure: CompactFigureIndexEntry) {
  if (!figure.coordinates) return null;
  const { lat, lng } = figure.coordinates;
  return { figure, ...projectLatLng(lat, lng) };
}
export type Person = NonNullable<ReturnType<typeof mappedPerson>>;
export interface Connection {
  id: string;
  source: Person;
  target: Person;
}

export function mapNetwork(figures: CompactFigureIndexEntry[], edges: LineageEdge[]) {
  const people = figures.map(mappedPerson).filter((p): p is Person => !!p);
  const bySlug = new Map(people.map((p) => [p.figure.slug, p]));
  const degree = new Map<string, number>();
  const links = edges.flatMap((edge) => {
    const source = bySlug.get(edge.source),
      target = bySlug.get(edge.target);
    if (!source || !target) return [];
    for (const id of [edge.source, edge.target]) degree.set(id, (degree.get(id) ?? 0) + 1);
    return [{ id: `${edge.source}:${edge.target}`, source, target }];
  });
  people.sort((a, b) => (degree.get(b.figure.slug) ?? 0) - (degree.get(a.figure.slug) ?? 0));
  return { people, bySlug, links, degree };
}

// Each step follows a recorded edge to the next shortest-path layer, never a cycle.
export function journeyLayers(start: string, links: Connection[]) {
  const edges = links.map((l) => ({ source: l.source.figure.slug, target: l.target.figure.slug }));
  const depths = collectDescendants(start, edges, edges.length);
  depths.set(start, 0);
  const layers: Connection[][] = [];
  for (const link of links) {
    const d = depths.get(link.source.figure.slug);
    if (d !== undefined && depths.get(link.target.figure.slug) === d + 1) (layers[d] ??= []).push(link);
  }
  return layers;
}

export function fitNetwork(points: Person[], size: { w: number; h: number }) {
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const scale = Math.min(
    4,
    (size.w * 0.69) / Math.max(1, maxX - minX),
    (size.h * 0.55) / Math.max(1, maxY - minY),
  );
  return mapViewport((minX + maxX) / 2, (minY + maxY) / 2, size.w / scale, size.h / scale);
}

// Separate people sharing a hub without changing the underlying geographic data.
export function spreadPins(people: Person[], scale: number) {
  const pins = new Map<string, Person>();
  for (const person of people) {
    let pin = person;
    for (let i = 1; i <= 160; i++) {
      if (![...pins.values()].some((p) => Math.hypot(p.x - pin.x, p.y - pin.y) * scale < 11)) break;
      const r = (7 * Math.sqrt(i)) / scale,
        angle = i * 2.4;
      pin = { ...person, x: person.x + Math.cos(angle) * r, y: person.y + Math.sin(angle) * r };
    }
    pins.set(person.figure.slug, pin);
  }
  return pins;
}
