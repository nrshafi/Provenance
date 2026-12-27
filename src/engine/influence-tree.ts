import type { CompactFigureIndexEntry as Figure } from "../../scripts/schema.ts";
import type { LineageEdge } from "./lineage-graph.ts";

export interface Position {
  figure: Figure;
  x: number;
  y: number;
}

// The SVG and HTML labels share a 1000-unit horizontal axis. Vertical units are pixels.
// Keep the source order; consecutive figures with a common predecessor share a fork.
export function layoutBranches(figures: Figure[], edges: LineageEdge[], compact: boolean) {
  const parents = new Map<string, Set<string>>();
  for (const { source, target } of edges) {
    if (!parents.has(target)) parents.set(target, new Set());
    parents.get(target)!.add(source);
  }
  const rows: Figure[][] = [];
  for (const figure of figures) {
    const row = rows.at(-1);
    const previous = row?.[0];
    const incoming = parents.get(figure.slug);
    const siblings = previous && [...(incoming ?? [])].some((id) => parents.get(previous.slug)?.has(id));
    if (
      row &&
      previous &&
      previous.slug !== "adam" &&
      row.length < (compact ? 2 : 3) &&
      (siblings || (!incoming && !parents.has(previous.slug)))
    )
      row.push(figure);
    else rows.push([figure]);
  }
  const dated = figures.some((f) => f.dateKind === "dated");
  const step = dated ? (compact ? 330 : 294) : compact ? 238 : 222;
  const radius = (step - 66) / 2;
  const positions = new Map<string, Position>();
  rows.forEach((row, r) =>
    row.forEach((figure, col) => {
      const x = row.length === 1 ? 500 : row.length === 2 ? (col === 0 ? 260 : 740) : 180 + 320 * col;
      positions.set(figure.slug, { figure, x, y: step * (r + 0.5) });
    }),
  );
  const paths = [];
  for (const edge of edges) {
    const a = positions.get(edge.source),
      b = positions.get(edge.target);
    if (!a || !b) continue;
    const direction = b.y >= a.y ? 1 : -1;
    const start = a.y + direction * radius,
      end = b.y - direction * radius;
    const middle = (start + end) / 2;
    let d: string;
    if (a.y === b.y) {
      const sign = b.x > a.x ? 1 : -1;
      const offset = (compact ? 203 : 133) * sign;
      d = `M${a.x + offset} ${a.y} H${b.x - offset}`;
    } else if (Math.abs(a.y - b.y) === step) {
      d = `M${a.x} ${start} C${a.x} ${middle} ${b.x} ${middle} ${b.x} ${end}`;
    } else {
      // Run long links in the outer margins, not through intervening labels.
      const side = a.x + b.x <= 1000 ? 1 : -1;
      const gutter = (side === 1 ? 0 : 1000) + side * (12 + (paths.length % 4) * 6);
      const exit = start + direction * 26,
        entry = end - direction * 26;
      d = `M${a.x} ${start} C${a.x} ${exit} ${gutter} ${exit - 16 * direction} ${gutter} ${exit + 24 * direction} L${gutter} ${entry - 24 * direction} C${gutter} ${entry + 16 * direction} ${b.x} ${entry} ${b.x} ${end}`;
    }
    paths.push({ ...edge, d, long: Math.abs(a.y - b.y) > step });
  }
  return { nodes: [...positions.values()], paths, height: step * rows.length };
}
