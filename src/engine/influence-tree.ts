import type { CompactFigureIndexEntry as Figure } from "../../scripts/schema.ts";
import type { LineageEdge } from "./lineage-graph.ts";

export interface TreeMeasurements {
  width: number;
  labels: Map<string, { width: number; height: number }>;
}

interface Position {
  figure: Figure;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

type Route = LineageEdge & {
  a: Position;
  b: Position;
  side: -1 | 1;
  lane: number;
};

// Reuse a margin track only after its previous connection has ended.
function assignTracks(routes: Route[]) {
  const tracks = { "-1": [] as number[], "1": [] as number[] };
  const first = ({ a, b }: Route) => Math.min(a.row, b.row);
  for (const route of [...routes].sort((a, b) => first(a) - first(b))) {
    const { a, b } = route;
    if (Math.abs(a.row - b.row) < 2) continue;
    const lanes = tracks[route.side];
    const free = lanes.findIndex((end) => end < first(route));
    route.lane = free < 0 ? lanes.length : free;
    lanes[route.lane] = Math.max(a.row, b.row);
  }
  return tracks;
}

export function layoutBranches(
  figures: Figure[],
  edges: LineageEdge[],
  compact: boolean,
  measurements?: TreeMeasurements,
) {
  const width = measurements?.width || (compact ? 360 : 1000);
  const local = new Set(figures.map((f) => f.slug));
  const connections = edges.filter((e) => local.has(e.source) && local.has(e.target));
  const parents = new Map<string, Set<string>>();
  for (const { source, target } of connections) {
    if (!parents.has(target)) parents.set(target, new Set());
    parents.get(target)!.add(source);
  }
  const rows: Figure[][] = [];
  for (const figure of figures) {
    const row = rows.at(-1);
    const previous = row?.[0];
    const incoming = parents.get(figure.slug);
    const siblings = previous && [...(incoming ?? [])].some((id) => parents.get(previous.slug)?.has(id));
    // A direct horizontal link can only join adjacent columns. Never skip over a label.
    const blocked = row
      ?.slice(0, -1)
      .some((f) => incoming?.has(f.slug) || parents.get(f.slug)?.has(figure.slug));
    if (
      row &&
      previous &&
      previous.slug !== "adam" &&
      !blocked &&
      row.length < (compact ? 2 : 3) &&
      (siblings || (!incoming && !parents.has(previous.slug)))
    )
      row.push(figure);
    else rows.push([figure]);
  }

  // SVG and HTML share CSS pixels, including after font loading and date wrapping.
  const positions = new Map<string, Position>();
  const rowRadii: number[] = [];
  const rowGap = compact ? 76 : 92;
  let height = 0;
  rows.forEach((row, index) => {
    const boxes = row.map(
      (f) =>
        measurements?.labels.get(f.slug) ?? {
          width: width * (compact ? 0.38 : 0.25),
          height: f.dateKind === "dated" ? 185 : 140,
        },
    );
    const rowHeight = Math.max(...boxes.map((box) => box.height));
    rowRadii.push(rowHeight / 2);
    const y = height + (rowHeight + rowGap) / 2;
    row.forEach((figure, col) => {
      const ratio = row.length === 1 ? 0.5 : row.length === 2 ? 0.26 + 0.48 * col : 0.18 + 0.32 * col;
      positions.set(figure.slug, { figure, row: index, x: width * ratio, y, ...boxes[col]! });
    });
    height += rowHeight + rowGap;
  });
  const routes: Route[] = connections.map((edge) => {
    const a = positions.get(edge.source)!,
      b = positions.get(edge.target)!;
    return { ...edge, a, b, side: a.x + b.x <= width ? -1 : 1, lane: -1 };
  });
  const tracks = assignTracks(routes);
  // Fan multiple connections out across the same label instead of stacking arrowheads.
  function port(route: Route, node: Position, dir: number) {
    const peers = routes.filter((r) => {
      const other = r.a === node ? r.b : r.b === node ? r.a : null;
      return other && Math.sign(other.row - node.row) === dir;
    });
    if (peers.length < 2) return node.x;
    const order = (r: Route) =>
      r.lane === -1 ? (r.a === node ? r.b.x : r.a.x) : r.side < 0 ? r.lane : width - r.lane;
    peers.sort((a, b) => order(a) - order(b));
    return node.x + (peers.indexOf(route) - (peers.length - 1) / 2) * Math.min(15, node.width / peers.length);
  }
  const paths = routes.map((route) => {
    const { source, target, a, b, side, lane } = route;
    let d: string;
    if (a.row === b.row) {
      const sign = Math.sign(b.x - a.x);
      d = `M${a.x + sign * (a.width / 2 + 4)} ${a.y} H${b.x - sign * (b.width / 2 + 4)}`;
    } else {
      const dir = Math.sign(b.row - a.row);
      const x1 = port(route, a, dir),
        x2 = port(route, b, -dir);
      const start = a.y + dir * (a.height / 2 + 6),
        end = b.y - dir * (b.height / 2 + 6);
      // Give the 8px chevron a straight shaft so a wide curve cannot cross its wings.
      const landing = end - dir * 16;
      if (lane === -1) {
        const middle = (start + landing) / 2;
        d = `M${x1} ${start} C${x1} ${middle} ${x2} ${middle} ${x2} ${landing} V${end}`;
      } else {
        const spacing = Math.min(10, (width * (compact ? 0.06 : 0.045)) / (tracks[side].length + 1));
        const gutter = (side === -1 ? 0 : width) - side * (lane + 1) * spacing;
        // Turn only inside the whitespace between rows, even if siblings differ in height.
        const exit = a.y + dir * rowRadii[a.row]!;
        const entry = b.y - dir * rowRadii[b.row]!;
        const bend = dir * (36 + (lane % 4) * 6);
        d = `M${x1} ${start} V${exit + dir * 7} C${x1} ${exit + bend} ${gutter} ${exit + bend} ${gutter} ${exit + dir * rowGap} L${gutter} ${entry - dir * rowGap} C${gutter} ${entry - bend} ${x2} ${entry - bend} ${x2} ${entry - dir * 22} V${end}`;
      }
    }
    return { source, target, d, long: lane !== -1 };
  });
  return { nodes: [...positions.values()], paths, height, width };
}
