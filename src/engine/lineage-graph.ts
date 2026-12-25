import type { CompactFigureIndexEntry, EraDefinition } from "../../scripts/schema.ts";

export interface LineageEdge {
  source: string;
  target: string;
}

export interface LineageNodeLayout {
  figure: CompactFigureIndexEntry;
  column: number;
  depth: number;
  x: number;
  y: number;
  inDegree: number;
  outDegree: number;
}

export interface LineageColumnMeta {
  index: number;
  label: string;
  x: number;
}

export interface LineageLayoutResult {
  scope: "ego" | "all";
  focusSlug: string | null;
  nodes: LineageNodeLayout[];
  edges: LineageEdge[];
  columns: LineageColumnMeta[];
  width: number;
  height: number;
  nodeWidth: number;
  nodeHeight: number;
  isolatedCount: number;
}

export const LINEAGE_NODE_WIDTH = 188;
export const LINEAGE_NODE_HEIGHT = 76;
export const LINEAGE_COL_GAP = 64;
export const LINEAGE_ROW_GAP = 16;
export const LINEAGE_PAD_X = 48;
export const LINEAGE_PAD_Y = 54;

/** Deduplicates directed influence edges (source -> target) restricted to the supplied figures. */
export function buildDirectedEdges(figures: CompactFigureIndexEntry[]): LineageEdge[] {
  const present = new Set(figures.map((f) => f.slug));
  const keys = new Set<string>();
  const edges: LineageEdge[] = [];

  const add = (source: string, target: string) => {
    if (source === target) return;
    if (!present.has(source) || !present.has(target)) return;
    const key = `${source}->${target}`;
    if (keys.has(key)) return;
    keys.add(key);
    edges.push({ source, target });
  };

  for (const fig of figures) {
    for (const src of fig.influencedBy) {
      add(src, fig.slug);
    }
    for (const dst of fig.influenced) {
      add(fig.slug, dst);
    }
  }

  edges.sort((a, b) => a.source.localeCompare(b.source) || a.target.localeCompare(b.target));
  return edges;
}

function buildAdjacency(edges: LineageEdge[]): {
  incoming: Map<string, string[]>;
  outgoing: Map<string, string[]>;
} {
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    const outList = outgoing.get(edge.source);
    if (outList) outList.push(edge.target);
    else outgoing.set(edge.source, [edge.target]);

    const inList = incoming.get(edge.target);
    if (inList) inList.push(edge.source);
    else incoming.set(edge.target, [edge.source]);
  }
  return { incoming, outgoing };
}

function collectByDirection(
  startSlug: string,
  adjacency: Map<string, string[]>,
  maxDepth: number
): Map<string, number> {
  const distances = new Map<string, number>();
  const visited = new Set<string>([startSlug]);
  const queue: { slug: string; depth: number }[] = [{ slug: startSlug, depth: 0 }];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) continue;
    const neighbors = adjacency.get(current.slug) ?? [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      visited.add(next);
      const nextDepth = current.depth + 1;
      distances.set(next, nextDepth);
      queue.push({ slug: next, depth: nextDepth });
    }
  }
  return distances;
}

/** Cycle-safe BFS collecting upstream predecessors up to maxDepth hops. */
export function collectAncestors(
  slug: string,
  edges: LineageEdge[],
  maxDepth = 3
): Map<string, number> {
  const { incoming } = buildAdjacency(edges);
  return collectByDirection(slug, incoming, maxDepth);
}

/** Cycle-safe BFS collecting downstream legacy figures up to maxDepth hops. */
export function collectDescendants(
  slug: string,
  edges: LineageEdge[],
  maxDepth = 3
): Map<string, number> {
  const { outgoing } = buildAdjacency(edges);
  return collectByDirection(slug, outgoing, maxDepth);
}

/** Finds shortest directed influence chain from fromSlug to toSlug, or null if unreachable. */
export function findShortestLineagePath(
  fromSlug: string,
  toSlug: string,
  edges: LineageEdge[]
): string[] | null {
  if (fromSlug === toSlug) return [fromSlug];
  const { outgoing } = buildAdjacency(edges);
  const visited = new Set<string>([fromSlug]);
  const parent = new Map<string, string>();
  const queue: string[] = [fromSlug];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const nextList = outgoing.get(current) ?? [];
    for (const next of nextList) {
      if (visited.has(next)) continue;
      visited.add(next);
      parent.set(next, current);
      if (next === toSlug) {
        const path: string[] = [toSlug];
        let cursor: string | undefined = current;
        while (cursor !== undefined) {
          path.push(cursor);
          cursor = parent.get(cursor);
        }
        path.reverse();
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

export interface LineageHub {
  figure: CompactFigureIndexEntry;
  inDegree: number;
  outDegree: number;
  totalDegree: number;
}

export function getTopLineageHubs(
  figures: CompactFigureIndexEntry[],
  edges: LineageEdge[],
  limit = 8
): LineageHub[] {
  const inCount = new Map<string, number>();
  const outCount = new Map<string, number>();
  for (const edge of edges) {
    outCount.set(edge.source, (outCount.get(edge.source) ?? 0) + 1);
    inCount.set(edge.target, (inCount.get(edge.target) ?? 0) + 1);
  }
  return figures
    .map((figure) => {
      const inDegree = inCount.get(figure.slug) ?? 0;
      const outDegree = outCount.get(figure.slug) ?? 0;
      return { figure, inDegree, outDegree, totalDegree: inDegree + outDegree };
    })
    .filter((h) => h.totalDegree > 0)
    .sort((a, b) => b.totalDegree - a.totalDegree || a.figure.name.localeCompare(b.figure.name))
    .slice(0, limit);
}

function chronologicalSortValue(fig: CompactFigureIndexEntry): number {
  if (fig.dateKind === "sequence_only") {
    return -10000 + (fig.sequenceOrder ?? 0);
  }
  return fig.birthYear ?? (fig.deathYear ?? 0) - 55;
}

function sortByChronology(a: CompactFigureIndexEntry, b: CompactFigureIndexEntry): number {
  return chronologicalSortValue(a) - chronologicalSortValue(b) || a.name.localeCompare(b.name);
}

/** Computes horizontal layered graph coordinates for focused ego view or full filtered graph. */
export function computeLineageLayout(
  figures: CompactFigureIndexEntry[],
  allFigures: CompactFigureIndexEntry[],
  options: {
    scope: "ego" | "all";
    focusSlug: string | null;
    maxHops: number;
    eras: EraDefinition[];
  }
): LineageLayoutResult {
  const { scope, maxHops, eras } = options;
  const fullEdges = buildDirectedEdges(allFigures);
  const allBySlug = new Map(allFigures.map((f) => [f.slug, f]));
  const globalIn = new Map<string, number>();
  const globalOut = new Map<string, number>();
  for (const e of fullEdges) {
    globalOut.set(e.source, (globalOut.get(e.source) ?? 0) + 1);
    globalIn.set(e.target, (globalIn.get(e.target) ?? 0) + 1);
  }

  if (scope === "ego") {
    const validFocus =
      (options.focusSlug && allBySlug.get(options.focusSlug)) ??
      getTopLineageHubs(figures.length > 0 ? figures : allFigures, fullEdges, 1)[0]?.figure ??
      allFigures[0];

    if (!validFocus) {
      return {
        scope: "ego",
        focusSlug: null,
        nodes: [],
        edges: [],
        columns: [],
        width: 480,
        height: 240,
        nodeWidth: LINEAGE_NODE_WIDTH,
        nodeHeight: LINEAGE_NODE_HEIGHT,
        isolatedCount: 0,
      };
    }

    const ancestors = collectAncestors(validFocus.slug, fullEdges, maxHops);
    const descendants = collectDescendants(validFocus.slug, fullEdges, maxHops);

    const colBuckets = new Map<number, { figure: CompactFigureIndexEntry; depth: number }[]>();
    const addToBucket = (col: number, figure: CompactFigureIndexEntry, depth: number) => {
      const list = colBuckets.get(col);
      if (list) list.push({ figure, depth });
      else colBuckets.set(col, [{ figure, depth }]);
    };

    const placed = new Set<string>([validFocus.slug]);
    addToBucket(0, validFocus, 0);

    for (const [slug, dist] of ancestors.entries()) {
      if (placed.has(slug)) continue;
      const fig = allBySlug.get(slug);
      if (!fig) continue;
      placed.add(slug);
      addToBucket(-dist, fig, -dist);
    }

    for (const [slug, dist] of descendants.entries()) {
      if (placed.has(slug)) continue;
      const fig = allBySlug.get(slug);
      if (!fig) continue;
      placed.add(slug);
      addToBucket(dist, fig, dist);
    }

    const colKeys = Array.from(colBuckets.keys()).sort((a, b) => a - b);
    const maxRows = Math.max(1, ...colKeys.map((k) => colBuckets.get(k)?.length ?? 0));
    const innerHeight = maxRows * LINEAGE_NODE_HEIGHT + (maxRows - 1) * LINEAGE_ROW_GAP;
    const height = Math.max(300, innerHeight + LINEAGE_PAD_Y * 2);

    const nodes: LineageNodeLayout[] = [];
    const columns: LineageColumnMeta[] = [];

    colKeys.forEach((depthKey, colIdx) => {
      const entries = (colBuckets.get(depthKey) ?? []).sort((a, b) =>
        sortByChronology(a.figure, b.figure)
      );
      const colX = LINEAGE_PAD_X + colIdx * (LINEAGE_NODE_WIDTH + LINEAGE_COL_GAP);
      const colHeight = entries.length * LINEAGE_NODE_HEIGHT + Math.max(0, entries.length - 1) * LINEAGE_ROW_GAP;
      const startY = LINEAGE_PAD_Y + Math.max(0, (innerHeight - colHeight) / 2);

      const label =
        depthKey === 0
          ? "Focus"
          : depthKey < 0
            ? `${Math.abs(depthKey)} hop${Math.abs(depthKey) === 1 ? "" : "s"} prior`
            : `+${depthKey} hop${depthKey === 1 ? "" : "s"} later`;

      columns.push({ index: colIdx, label, x: colX });

      entries.forEach((entry, rowIdx) => {
        nodes.push({
          figure: entry.figure,
          column: colIdx,
          depth: entry.depth,
          x: colX,
          y: startY + rowIdx * (LINEAGE_NODE_HEIGHT + LINEAGE_ROW_GAP),
          inDegree: globalIn.get(entry.figure.slug) ?? 0,
          outDegree: globalOut.get(entry.figure.slug) ?? 0,
        });
      });
    });

    const visibleEdges = fullEdges.filter((e) => placed.has(e.source) && placed.has(e.target));
    const width =
      LINEAGE_PAD_X * 2 +
      colKeys.length * LINEAGE_NODE_WIDTH +
      Math.max(0, colKeys.length - 1) * LINEAGE_COL_GAP;

    return {
      scope: "ego",
      focusSlug: validFocus.slug,
      nodes,
      edges: visibleEdges,
      columns,
      width: Math.max(640, width),
      height,
      nodeWidth: LINEAGE_NODE_WIDTH,
      nodeHeight: LINEAGE_NODE_HEIGHT,
      isolatedCount: 0,
    };
  }

  // Full filtered graph: era columns refined into topological sub-columns for left-to-right flow
  const filteredEdges = buildDirectedEdges(figures);
  const connected = new Set<string>();
  for (const e of filteredEdges) {
    connected.add(e.source);
    connected.add(e.target);
  }
  const connectedFigures = figures.filter((f) => connected.has(f.slug));
  const isolatedCount = figures.length - connectedFigures.length;

  if (connectedFigures.length === 0) {
    return {
      scope: "all",
      focusSlug: options.focusSlug,
      nodes: [],
      edges: [],
      columns: [],
      width: 640,
      height: 240,
      nodeWidth: LINEAGE_NODE_WIDTH,
      nodeHeight: LINEAGE_NODE_HEIGHT,
      isolatedCount,
    };
  }

  const eraOrder = new Map<string, number>();
  const eraLabels = new Map<string, string>();
  eras.forEach((era, idx) => {
    eraOrder.set(era.id, idx);
    eraLabels.set(era.id, era.shortLabel);
  });

  // Group by era and split intra-era dependency chains into sub-columns
  const { incoming, outgoing } = buildAdjacency(filteredEdges);
  const eraSubCol = new Map<string, number>();
  const byEra = new Map<string, CompactFigureIndexEntry[]>();
  for (const fig of connectedFigures) {
    const bucket = byEra.get(fig.eraId);
    if (bucket) bucket.push(fig);
    else byEra.set(fig.eraId, [fig]);
  }

  for (const figs of byEra.values()) {
    const ordered = [...figs].sort(sortByChronology);
    const eraSlugs = new Set(ordered.map((f) => f.slug));
    for (const fig of ordered) {
      let depth = 0;
      const preds = incoming.get(fig.slug) ?? [];
      for (const pred of preds) {
        if (eraSlugs.has(pred)) {
          depth = Math.max(depth, (eraSubCol.get(pred) ?? 0) + 1);
        }
      }
      eraSubCol.set(fig.slug, Math.min(depth, 3));
    }
  }

  const bucketKeyFor = (fig: CompactFigureIndexEntry) => {
    const eIdx = eraOrder.get(fig.eraId) ?? 99;
    const sub = eraSubCol.get(fig.slug) ?? 0;
    return `${String(eIdx).padStart(2, "0")}-${sub}`;
  };

  const colGroups = new Map<string, { label: string; figs: CompactFigureIndexEntry[] }>();
  for (const fig of connectedFigures) {
    const key = bucketKeyFor(fig);
    const existing = colGroups.get(key);
    const sub = eraSubCol.get(fig.slug) ?? 0;
    const baseLabel = eraLabels.get(fig.eraId) ?? fig.eraId;
    const label = sub === 0 ? baseLabel : `${baseLabel} (${sub + 1})`;
    if (existing) existing.figs.push(fig);
    else colGroups.set(key, { label, figs: [fig] });
  }

  const sortedKeys = Array.from(colGroups.keys()).sort();
  const columnLists = sortedKeys.map((k) => {
    const entry = colGroups.get(k)!;
    entry.figs.sort(sortByChronology);
    return { label: entry.label, figs: entry.figs };
  });

  // 2-pass barycenter vertical ordering to reduce edge crossings
  const rowPos = new Map<string, number>();
  const refreshRowPos = () => {
    columnLists.forEach((col) => {
      col.figs.forEach((fig, idx) => rowPos.set(fig.slug, idx));
    });
  };
  refreshRowPos();

  for (let pass = 0; pass < 2; pass += 1) {
    for (let c = 1; c < columnLists.length; c += 1) {
      columnLists[c]!.figs.sort((a, b) => {
        const predsA = (incoming.get(a.slug) ?? []).filter((p) => rowPos.has(p));
        const predsB = (incoming.get(b.slug) ?? []).filter((p) => rowPos.has(p));
        const avgA =
          predsA.length > 0
            ? predsA.reduce((s, p) => s + (rowPos.get(p) ?? 0), 0) / predsA.length
            : rowPos.get(a.slug) ?? 0;
        const avgB =
          predsB.length > 0
            ? predsB.reduce((s, p) => s + (rowPos.get(p) ?? 0), 0) / predsB.length
            : rowPos.get(b.slug) ?? 0;
        return avgA - avgB || sortByChronology(a, b);
      });
      refreshRowPos();
    }
    for (let c = columnLists.length - 2; c >= 0; c -= 1) {
      columnLists[c]!.figs.sort((a, b) => {
        const nextA = (outgoing.get(a.slug) ?? []).filter((p) => rowPos.has(p));
        const nextB = (outgoing.get(b.slug) ?? []).filter((p) => rowPos.has(p));
        const avgA =
          nextA.length > 0
            ? nextA.reduce((s, p) => s + (rowPos.get(p) ?? 0), 0) / nextA.length
            : rowPos.get(a.slug) ?? 0;
        const avgB =
          nextB.length > 0
            ? nextB.reduce((s, p) => s + (rowPos.get(p) ?? 0), 0) / nextB.length
            : rowPos.get(b.slug) ?? 0;
        return avgA - avgB || sortByChronology(a, b);
      });
      refreshRowPos();
    }
  }

  const maxRows = Math.max(1, ...columnLists.map((c) => c.figs.length));
  const innerHeight = maxRows * LINEAGE_NODE_HEIGHT + (maxRows - 1) * LINEAGE_ROW_GAP;
  const height = Math.max(360, innerHeight + LINEAGE_PAD_Y * 2);

  const nodes: LineageNodeLayout[] = [];
  const columns: LineageColumnMeta[] = [];

  columnLists.forEach((col, colIdx) => {
    const colX = LINEAGE_PAD_X + colIdx * (LINEAGE_NODE_WIDTH + LINEAGE_COL_GAP);
    const colHeight = col.figs.length * LINEAGE_NODE_HEIGHT + Math.max(0, col.figs.length - 1) * LINEAGE_ROW_GAP;
    const startY = LINEAGE_PAD_Y + Math.max(0, (innerHeight - colHeight) / 2);
    columns.push({ index: colIdx, label: col.label, x: colX });
    col.figs.forEach((fig, rowIdx) => {
      nodes.push({
        figure: fig,
        column: colIdx,
        depth: colIdx,
        x: colX,
        y: startY + rowIdx * (LINEAGE_NODE_HEIGHT + LINEAGE_ROW_GAP),
        inDegree: globalIn.get(fig.slug) ?? 0,
        outDegree: globalOut.get(fig.slug) ?? 0,
      });
    });
  });

  const width =
    LINEAGE_PAD_X * 2 +
    columnLists.length * LINEAGE_NODE_WIDTH +
    Math.max(0, columnLists.length - 1) * LINEAGE_COL_GAP;

  return {
    scope: "all",
    focusSlug: options.focusSlug,
    nodes,
    edges: filteredEdges,
    columns,
    width: Math.max(760, width),
    height,
    nodeWidth: LINEAGE_NODE_WIDTH,
    nodeHeight: LINEAGE_NODE_HEIGHT,
    isolatedCount,
  };
}

/** Generates a smooth horizontal cubic Bezier SVG path between two laid-out lineage nodes. */
export function buildEdgeBezierPath(
  source: Pick<LineageNodeLayout, "x" | "y">,
  target: Pick<LineageNodeLayout, "x" | "y">,
  nodeWidth = LINEAGE_NODE_WIDTH,
  nodeHeight = LINEAGE_NODE_HEIGHT
): string {
  const startY = source.y + nodeHeight / 2;
  const endY = target.y + nodeHeight / 2;

  if (target.x >= source.x + nodeWidth * 0.4) {
    const startX = source.x + nodeWidth;
    const endX = target.x - 4;
    const dx = Math.max(36, (endX - startX) * 0.5);
    return `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${(startX + dx).toFixed(1)} ${startY.toFixed(1)}, ${(endX - dx).toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`;
  }

  // Same-column or backward edge: clean arc slightly to the right/above
  const startX = source.x + nodeWidth / 2;
  const endX = target.x + nodeWidth / 2;
  const arcOffset = Math.max(28, Math.abs(endY - startY) * 0.25);
  return `M ${startX.toFixed(1)} ${(source.y).toFixed(1)} C ${(startX + arcOffset).toFixed(1)} ${(source.y - 36).toFixed(1)}, ${(endX + arcOffset).toFixed(1)} ${(target.y - 36).toFixed(1)}, ${endX.toFixed(1)} ${(target.y - 4).toFixed(1)}`;
}
