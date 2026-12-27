import {
  useMemo,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { CompactFigureIndexEntry, EraDefinition } from "../../scripts/schema.ts";
import {
  buildDirectedEdges,
  buildEdgeBezierPath,
  collectAncestors,
  collectDescendants,
  computeLineageLayout,
  findShortestLineagePath,
  getTopLineageHubs,
} from "../engine/lineage-graph.ts";
import { formatFigureLifespan } from "../engine/timeline-math.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";

interface LineageViewProps {
  eras: EraDefinition[];
  figures: CompactFigureIndexEntry[];
  allFigures: CompactFigureIndexEntry[];
  focusSlug: string | null;
  dualDate: boolean;
  bookmarks: Set<string>;
  readSlugs: Set<string>;
  selectedSlug: string | null;
  onChangeFocus: (slug: string | null) => void;
  onSelectFigure: (slug: string) => void;
  onLocateOnMap: (slug: string) => void;
  onResetFilters: () => void;
}

export function LineageView({
  eras,
  figures,
  allFigures,
  focusSlug,
  dualDate,
  bookmarks,
  readSlugs,
  selectedSlug,
  onChangeFocus,
  onSelectFigure,
  onLocateOnMap,
  onResetFilters,
}: LineageViewProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; scrollLeft: number; scrollTop: number; moved: boolean } | null>(null);

  const [scope, setScope] = useState<"ego" | "all">("ego");
  const [maxHops, setMaxHops] = useState<number>(2);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceFrom, setTraceFrom] = useState("euclid");
  const [traceTo, setTraceTo] = useState("newton");
  const [mobileGraphOpen, setMobileGraphOpen] = useState(false);

  const allEdges = useMemo(() => buildDirectedEdges(allFigures), [allFigures]);
  const allBySlug = useMemo(() => new Map(allFigures.map((f) => [f.slug, f])), [allFigures]);
  const hubs = useMemo(
    () => getTopLineageHubs(figures.length > 0 ? figures : allFigures, allEdges, 6),
    [figures, allFigures, allEdges]
  );

  const sortedAll = useMemo(
    () => [...allFigures].sort((a, b) => a.name.localeCompare(b.name)),
    [allFigures]
  );

  const effectiveFocusSlug = useMemo(() => {
    if (focusSlug && allBySlug.has(focusSlug)) return focusSlug;
    return hubs[0]?.figure.slug ?? sortedAll[0]?.slug ?? null;
  }, [focusSlug, allBySlug, hubs, sortedAll]);

  const layout = useMemo(
    () =>
      computeLineageLayout(figures, allFigures, {
        scope,
        focusSlug: effectiveFocusSlug,
        maxHops,
        eras,
      }),
    [figures, allFigures, scope, effectiveFocusSlug, maxHops, eras]
  );

  const nodeMap = useMemo(
    () => new Map(layout.nodes.map((n) => [n.figure.slug, n])),
    [layout.nodes]
  );

  // Keep the subject in frame when following a chain or changing scale.
  useEffect(() => {
    const stage = scrollerRef.current;
    const node = effectiveFocusSlug && nodeMap.get(effectiveFocusSlug);
    if (!stage || !node || scope !== "ego") return;
    stage.scrollTo({
      left: (node.x + layout.nodeWidth / 2) * zoomScale - stage.clientWidth / 2,
      top: (node.y + layout.nodeHeight / 2) * zoomScale - stage.clientHeight / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [scope, effectiveFocusSlug, nodeMap, layout, zoomScale, mobileGraphOpen]);

  const tracedPath = useMemo(() => {
    if (!traceOpen || !traceFrom || !traceTo) return null;
    return findShortestLineagePath(traceFrom, traceTo, allEdges);
  }, [traceOpen, traceFrom, traceTo, allEdges]);

  const tracedEdgeSet = useMemo(() => {
    const set = new Set<string>();
    if (!tracedPath || tracedPath.length < 2) return set;
    for (let i = 0; i < tracedPath.length - 1; i += 1) {
      set.add(`${tracedPath[i]}->${tracedPath[i + 1]}`);
    }
    return set;
  }, [tracedPath]);

  const tracedNodeSet = useMemo(() => new Set(tracedPath ?? []), [tracedPath]);

  const activeHighlightSlug = hoveredSlug ?? (scope === "ego" ? effectiveFocusSlug : null);

  const directNeighbors = useMemo(() => {
    if (!activeHighlightSlug) return null;
    const set = new Set<string>([activeHighlightSlug]);
    for (const e of layout.edges) {
      if (e.source === activeHighlightSlug) set.add(e.target);
      if (e.target === activeHighlightSlug) set.add(e.source);
    }
    return set;
  }, [activeHighlightSlug, layout.edges]);

  const focusFigure = effectiveFocusSlug ? allBySlug.get(effectiveFocusSlug) : undefined;

  const focusAncestors = useMemo(() => {
    if (!effectiveFocusSlug) return [];
    const map = collectAncestors(effectiveFocusSlug, allEdges, 1);
    return Array.from(map.keys())
      .map((s) => allBySlug.get(s))
      .filter((f): f is CompactFigureIndexEntry => Boolean(f))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [effectiveFocusSlug, allEdges, allBySlug]);

  const focusDescendants = useMemo(() => {
    if (!effectiveFocusSlug) return [];
    const map = collectDescendants(effectiveFocusSlug, allEdges, 1);
    return Array.from(map.keys())
      .map((s) => allBySlug.get(s))
      .filter((f): f is CompactFigureIndexEntry => Boolean(f))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [effectiveFocusSlug, allEdges, allBySlug]);

  const onStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("select") || target.closest("a")) return;
    const el = scrollerRef.current;
    if (!el) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
      moved: false,
    };
  };

  const onStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const el = scrollerRef.current;
    if (!drag || !el) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true;
    el.scrollLeft = drag.scrollLeft - dx;
    el.scrollTop = drag.scrollTop - dy;
  };

  const onStagePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <main className="workspace flex w-full flex-col overflow-x-hidden md:h-[calc(100dvh-var(--bar)-var(--controls))] md:min-h-[520px] md:overflow-hidden">
      {/* Sub-toolbar */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 md:px-4"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded border p-0.5"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            role="group"
            aria-label="Lineage scope"
          >
            <button
              type="button"
              onClick={() => setScope("ego")}
              aria-pressed={scope === "ego"}
              className="min-h-[34px] rounded px-2.5 text-[11px] font-medium md:min-h-[26px]"
              style={{
                backgroundColor: scope === "ego" ? "var(--bg-elevated)" : "transparent",
                color: scope === "ego" ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              Focused Lineage
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              aria-pressed={scope === "all"}
              className="min-h-[34px] rounded px-2.5 text-[11px] font-medium md:min-h-[26px]"
              style={{
                backgroundColor: scope === "all" ? "var(--bg-elevated)" : "transparent",
                color: scope === "all" ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              Full Filtered Graph
            </button>
          </div>

          {scope === "ego" && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="lineage-focus-select" className="font-mono-tabular text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Focus
              </label>
              <select
                id="lineage-focus-select"
                name="focus"
                value={effectiveFocusSlug ?? ""}
                onChange={(e) => onChangeFocus(e.target.value || null)}
                className="min-h-[34px] max-w-[180px] rounded border px-2 text-[11px] md:min-h-[26px]"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                {sortedAll.map((fig) => (
                  <option key={fig.slug} value={fig.slug}>
                    {fig.name}
                  </option>
                ))}
              </select>

              <select
                id="lineage-hops-select"
                name="hops"
                aria-label="Hop depth"
                value={String(maxHops)}
                onChange={(e) => setMaxHops(Number(e.target.value))}
                className="min-h-[34px] rounded border px-2 text-[11px] md:min-h-[26px]"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="1">1 hop</option>
                <option value="2">2 hops</option>
                <option value="5">All chain</option>
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => setTraceOpen((v) => !v)}
            aria-expanded={traceOpen}
            className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium md:min-h-[26px]"
            style={{
              backgroundColor: traceOpen ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: traceOpen ? "var(--accent-primary)" : "var(--border-subtle)",
              color: traceOpen ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            Trace path
          </button>
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <span className="font-mono-tabular text-[10.5px]" style={{ color: "var(--text-muted)" }}>
            {layout.nodes.length} nodes · {layout.edges.length} links
            {layout.isolatedCount > 0 ? ` · ${layout.isolatedCount} unlinked` : ""}
          </span>
          <div
            className="flex items-center rounded border"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            role="group"
            aria-label="Graph zoom"
          >
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out graph"
              className="px-2 py-0.5 text-xs"
              style={{ color: "var(--text-secondary)" }}
            >
              -
            </button>
            <button
              type="button"
              onClick={() => setZoomScale(1)}
              className="font-mono-tabular border-x px-2 py-0.5 text-[10.5px]"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
              aria-label="Reset graph zoom"
            >
              {Math.round(zoomScale * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in graph"
              className="px-2 py-0.5 text-xs"
              style={{ color: "var(--text-secondary)" }}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Hub quick chips & optional path tracer */}
      <div
        className="flex shrink-0 flex-col gap-2 border-b px-3 py-1.5 md:px-4"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
          <span className="font-mono-tabular shrink-0 text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Hubs
          </span>
          {hubs.map((hub) => {
            const active = effectiveFocusSlug === hub.figure.slug && scope === "ego";
            return (
              <button
                key={hub.figure.slug}
                type="button"
                onClick={() => {
                  setScope("ego");
                  onChangeFocus(hub.figure.slug);
                }}
                className="flex min-h-[30px] shrink-0 items-center gap-1.5 rounded border px-2 text-[11px] font-medium md:min-h-[24px]"
                style={{
                  backgroundColor: active ? "var(--bg-elevated)" : "var(--bg-canvas)",
                  borderColor: active ? DOMAIN_META[hub.figure.domain].cssVar : "var(--border-subtle)",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                <DomainMarker domain={hub.figure.domain} size={10} />
                <span>{hub.figure.name}</span>
                <span className="font-mono-tabular text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {hub.totalDegree}
                </span>
              </button>
            );
          })}
        </div>

        {traceOpen && (
          <div className="flex flex-wrap items-center gap-2 border-t pt-2" style={{ borderColor: "var(--border-subtle)" }}>
            <label htmlFor="lineage-trace-from" className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
              <span>From</span>
              <select
                id="lineage-trace-from"
                name="traceFrom"
                value={traceFrom}
                onChange={(e) => setTraceFrom(e.target.value)}
                className="min-h-[32px] max-w-[160px] rounded border px-2 text-[11px] md:min-h-[26px]"
                style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
              >
                {sortedAll.map((f) => (
                  <option key={f.slug} value={f.slug}>{f.name}</option>
                ))}
              </select>
            </label>
            <label htmlFor="lineage-trace-to" className="flex items-center gap-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
              <span>To</span>
              <select
                id="lineage-trace-to"
                name="traceTo"
                value={traceTo}
                onChange={(e) => setTraceTo(e.target.value)}
                className="min-h-[32px] max-w-[160px] rounded border px-2 text-[11px] md:min-h-[26px]"
                style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
              >
                {sortedAll.map((f) => (
                  <option key={f.slug} value={f.slug}>{f.name}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                setScope("all");
                setTraceOpen(true);
              }}
              className="min-h-[32px] rounded border px-2.5 text-[11px] font-medium md:min-h-[26px]"
              style={{ borderColor: "var(--accent-primary)", color: "var(--accent-primary)", backgroundColor: "var(--accent-soft)" }}
            >
              Highlight on full graph
            </button>
            <div className="min-w-0 flex-1 text-[11px]" aria-live="polite">
              {tracedPath ? (
                <div className="flex flex-wrap items-center gap-1">
                  {tracedPath.map((slug, idx) => (
                    <span key={slug} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectFigure(slug)}
                        className="rounded border px-1.5 py-0.5 text-[10.5px] font-medium"
                        style={{ borderColor: "var(--accent-primary)", color: "var(--text-primary)", backgroundColor: "var(--bg-elevated)" }}
                      >
                        {allBySlug.get(slug)?.name ?? slug}
                      </button>
                      {idx < tracedPath.length - 1 && (
                        <span style={{ color: "var(--accent-primary)" }}>→</span>
                      )}
                    </span>
                  ))}
                </div>
              ) : (
                <span style={{ color: "var(--text-muted)" }}>
                  No directed influence chain found from {allBySlug.get(traceFrom)?.name ?? traceFrom} to {allBySlug.get(traceTo)?.name ?? traceTo}.
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mobile clean hierarchical lineage view */}
      <div className="space-y-4 px-3 py-4 md:hidden">
        {focusFigure && (
          <section className="rounded-md border p-3.5" style={{ backgroundColor: "var(--bg-surface)", borderColor: DOMAIN_META[focusFigure.domain].cssVar }}>
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider" style={{ color: DOMAIN_META[focusFigure.domain].cssVar }}>
              <DomainMarker domain={focusFigure.domain} size={11} />
              <span>Focused figure</span>
            </div>
            <h1 className="font-display mt-1 text-xl font-semibold" style={{ color: "var(--text-primary)" }}>
              {focusFigure.name}
            </h1>
            {focusFigure.arabicName && (
              <div className="text-left">
                <span dir="rtl" lang="ar" className="font-arabic inline-block text-base" style={{ color: "var(--text-secondary)" }}>
                  {focusFigure.arabicName}
                </span>
              </div>
            )}
            <div className="font-mono-tabular mt-1 text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {formatFigureLifespan(focusFigure, dualDate)}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onSelectFigure(focusFigure.slug)}
                className="min-h-[40px] rounded border px-3 text-xs font-medium"
                style={{ borderColor: "var(--accent-primary)", backgroundColor: "var(--accent-soft)", color: "var(--accent-primary)" }}
              >
                Read biography
              </button>
              {focusFigure.coordinates && (
                <button
                  type="button"
                  onClick={() => onLocateOnMap(focusFigure.slug)}
                  className="min-h-[40px] rounded border px-3 text-xs font-medium"
                  style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
                >
                  Locate on map
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileGraphOpen((v) => !v)}
                aria-expanded={mobileGraphOpen}
                className="min-h-[40px] rounded border px-3 text-xs font-medium"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
              >
                {mobileGraphOpen ? "Hide graph canvas" : "Show graph canvas"}
              </button>
            </div>
          </section>
        )}

        <section>
          <h2 className="font-mono-tabular mb-2 text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Preceded & influenced by ({focusAncestors.length})
          </h2>
          {focusAncestors.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>No recorded upstream links.</p>
          ) : (
            <ul className="space-y-2">
              {focusAncestors.map((fig) => (
                <li key={fig.slug}>
                  <button
                    type="button"
                    onClick={() => onChangeFocus(fig.slug)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded border px-3 py-2 text-left"
                    style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <DomainMarker domain={fig.domain} size={12} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold" style={{ color: "var(--text-primary)" }}>{fig.name}</div>
                        <div className="font-mono-tabular truncate text-[10px]" style={{ color: "var(--text-muted)" }}>{formatFigureLifespan(fig, dualDate)}</div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px]" style={{ color: "var(--accent-primary)" }}>Focus →</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="font-mono-tabular mb-2 text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Shaped & influenced ({focusDescendants.length})
          </h2>
          {focusDescendants.length === 0 ? (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>No recorded downstream links.</p>
          ) : (
            <ul className="space-y-2">
              {focusDescendants.map((fig) => (
                <li key={fig.slug}>
                  <button
                    type="button"
                    onClick={() => onChangeFocus(fig.slug)}
                    className="flex min-h-[48px] w-full items-center justify-between gap-2 rounded border px-3 py-2 text-left"
                    style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <DomainMarker domain={fig.domain} size={12} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold" style={{ color: "var(--text-primary)" }}>{fig.name}</div>
                        <div className="font-mono-tabular truncate text-[10px]" style={{ color: "var(--text-muted)" }}>{formatFigureLifespan(fig, dualDate)}</div>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px]" style={{ color: "var(--accent-primary)" }}>Focus →</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Interactive SVG + HTML graph stage (desktop always visible, mobile toggleable) */}
      <div
        ref={scrollerRef}
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={onStagePointerUp}
        onPointerLeave={onStagePointerUp}
        className={`cartographic-grid relative flex-1 overflow-auto ${mobileGraphOpen ? "mx-3 mb-4 block h-[380px] rounded border md:mx-0 md:mb-0 md:h-auto md:rounded-none md:border-0" : "hidden md:block"}`}
        style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-strong)" }}
      >
        {layout.nodes.length === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center p-8 text-center">
            <h1 className="font-display text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
              No linked lineage nodes match the active filters.
            </h1>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-3 rounded border px-4 py-1.5 text-xs font-medium"
              style={{ borderColor: "var(--accent-primary)", color: "var(--accent-primary)", backgroundColor: "var(--accent-soft)" }}
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div
            className="relative"
            style={{
              width: `${Math.round(layout.width * zoomScale)}px`,
              height: `${Math.round(layout.height * zoomScale)}px`,
            }}
          >
            <div
              className="relative origin-top-left select-none transition-transform duration-300"
              style={{
                width: `${layout.width}px`,
                height: `${layout.height}px`,
                transform: `scale(${zoomScale})`,
              }}
            >
              {/* Column headings */}
              {layout.columns.map((col) => (
                <div
                  key={`${col.index}-${col.label}`}
                  className="font-mono-tabular pointer-events-none absolute top-4 truncate border-b pb-1 text-[10px] font-semibold uppercase tracking-wider"
                  style={{
                    left: `${col.x}px`,
                    width: `${layout.nodeWidth}px`,
                    color: col.label === "Focus" ? "var(--accent-primary)" : "var(--text-muted)",
                    borderColor: col.label === "Focus" ? "var(--accent-primary)" : "var(--border-subtle)",
                  }}
                >
                  {col.label}
                </div>
              ))}

              {/* Directed SVG edges */}
              <svg
                width={layout.width}
                height={layout.height}
                className="pointer-events-none absolute inset-0"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="lineage-arrow-muted"
                    markerWidth="7"
                    markerHeight="7"
                    refX="6"
                    refY="3.5"
                    orient="auto"
                  >
                    <path d="M 0 0 L 7 3.5 L 0 7 z" fill="var(--border-strong)" />
                  </marker>
                  <marker
                    id="lineage-arrow-active"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M 0 0 L 8 4 L 0 8 z" fill="var(--accent-primary)" />
                  </marker>
                </defs>

                {layout.edges.map((edge) => {
                  const src = nodeMap.get(edge.source);
                  const dst = nodeMap.get(edge.target);
                  if (!src || !dst) return null;
                  const key = `${edge.source}->${edge.target}`;
                  const isTraced = tracedEdgeSet.has(key);
                  const isIncident =
                    activeHighlightSlug !== null &&
                    (edge.source === activeHighlightSlug || edge.target === activeHighlightSlug);
                  const highlighted = isTraced || isIncident;
                  const dimmed =
                    (tracedEdgeSet.size > 0 && !isTraced) ||
                    (tracedEdgeSet.size === 0 && activeHighlightSlug !== null && !isIncident);

                  return (
                    <path
                      key={key}
                      d={buildEdgeBezierPath(src, dst, layout.nodeWidth, layout.nodeHeight)}
                      fill="none"
                      stroke={highlighted ? "var(--accent-primary)" : "var(--border-strong)"}
                      strokeWidth={isTraced ? 2.6 : isIncident ? 2 : 1.25}
                      strokeOpacity={dimmed ? 0.16 : highlighted ? 0.95 : 0.65}
                      markerEnd={highlighted ? "url(#lineage-arrow-active)" : "url(#lineage-arrow-muted)"}
                    />
                  );
                })}
              </svg>

              {/* Semantic interactive node buttons */}
              {layout.nodes.map((node) => {
                const fig = node.figure;
                const domain = DOMAIN_META[fig.domain];
                const isFocus = scope === "ego" && fig.slug === effectiveFocusSlug;
                const isSelected = selectedSlug === fig.slug;
                const isStub = fig.verificationStatus === "seeded_pending";
                const isTraced = tracedNodeSet.has(fig.slug);
                const isNeighbor = directNeighbors ? directNeighbors.has(fig.slug) : true;
                const dimmed =
                  (tracedNodeSet.size > 0 && !isTraced) ||
                  (tracedNodeSet.size === 0 && !isNeighbor);

                return (
                  <button
                    key={fig.slug}
                    type="button"
                    onMouseEnter={() => setHoveredSlug(fig.slug)}
                    onMouseLeave={() => setHoveredSlug(null)}
                    onFocus={() => setHoveredSlug(fig.slug)}
                    onBlur={() => setHoveredSlug(null)}
                    onClick={() => {
                      if (scope === "ego" && fig.slug !== effectiveFocusSlug) {
                        onChangeFocus(fig.slug);
                      } else {
                        onSelectFigure(fig.slug);
                      }
                    }}
                    className={`absolute flex flex-col justify-between rounded-md border px-2.5 py-2 text-left transition-opacity ${
                      isStub ? "stub-bar-pattern" : ""
                    }`}
                    style={{
                      left: `${node.x}px`,
                      top: `${node.y}px`,
                      width: `${layout.nodeWidth}px`,
                      height: `${layout.nodeHeight}px`,
                      backgroundColor: isFocus || isSelected || isTraced ? "var(--bg-elevated)" : "var(--bg-surface)",
                      borderColor: isTraced
                        ? "var(--accent-primary)"
                        : isFocus || isSelected
                          ? domain.cssVar
                          : "var(--border-strong)",
                      borderStyle: isStub ? "dashed" : "solid",
                      borderLeftWidth: "3px",
                      borderLeftColor: domain.cssVar,
                      opacity: dimmed ? 0.34 : 1,
                    }}
                    title={`${fig.name} (${node.inDegree} in, ${node.outDegree} out). Click to ${scope === "ego" && !isFocus ? "focus" : "open biography"}.`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex min-w-0 items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-wide" style={{ color: domain.cssVar }}>
                        <DomainMarker domain={fig.domain} size={10} />
                        <span className="truncate">{domain.shortLabel}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 font-mono-tabular text-[9.5px]" style={{ color: "var(--text-muted)" }}>
                        {bookmarks.has(fig.slug) && <span style={{ color: "var(--accent-primary)" }}>★</span>}
                        {readSlugs.has(fig.slug) && <span style={{ color: "var(--domain-scholars)" }}>✓</span>}
                        <span>{node.inDegree}→{node.outDegree}</span>
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="truncate font-display text-[13px] font-semibold leading-tight" style={{ color: "var(--text-primary)" }}>
                        {fig.name}
                      </div>
                      {fig.arabicName && (
                        <div dir="rtl" lang="ar" className="font-arabic truncate text-[11px] leading-tight" style={{ color: "var(--text-secondary)" }}>
                          {fig.arabicName}
                        </div>
                      )}
                    </div>

                    <div className="font-mono-tabular truncate text-[9.5px]" style={{ color: "var(--text-muted)" }}>
                      {formatFigureLifespan(fig, dualDate)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Desktop bottom focus inspector bar */}
      {focusFigure && (
        <div
          className="hidden shrink-0 items-center justify-between gap-4 border-t px-4 py-2.5 md:flex"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <DomainMarker domain={focusFigure.domain} size={14} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                  {focusFigure.name}
                </span>
                <span className="font-mono-tabular text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {formatFigureLifespan(focusFigure, dualDate)}
                </span>
              </div>
              <div className="font-mono-tabular text-[10.5px]" style={{ color: "var(--text-secondary)" }}>
                {focusAncestors.length} direct predecessor{focusAncestors.length === 1 ? "" : "s"} · {focusDescendants.length} direct descendant{focusDescendants.length === 1 ? "" : "s"} · Click a neighbor to refocus, or click the focus node to read.
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectFigure(focusFigure.slug)}
              className="rounded border px-3 py-1 text-[11px] font-medium"
              style={{
                borderColor: "var(--accent-primary)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-primary)",
              }}
            >
              Read biography
            </button>
            {focusFigure.coordinates && (
              <button
                type="button"
                onClick={() => onLocateOnMap(focusFigure.slug)}
                className="rounded border px-3 py-1 text-[11px] font-medium"
                style={{
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--bg-canvas)",
                  color: "var(--text-primary)",
                }}
              >
                Locate on map
              </button>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
