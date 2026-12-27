import { useMemo, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
import { Icon } from "./AtlasArt.tsx";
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
  const dragRef = useRef<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    moved: boolean;
  } | null>(null);

  const [scope, setScope] = useState<"ego" | "all">("ego");
  const [maxHops, setMaxHops] = useState<number>(2);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [traceOpen, setTraceOpen] = useState(false);
  const [traceFrom, setTraceFrom] = useState("euclid");
  const [traceTo, setTraceTo] = useState("newton");
  const [graph, setGraph] = useState(false);
  const [trail, setTrail] = useState<string[]>([]);

  const allEdges = useMemo(() => buildDirectedEdges(allFigures), [allFigures]);
  const allBySlug = useMemo(() => new Map(allFigures.map((f) => [f.slug, f])), [allFigures]);
  const hubs = useMemo(
    () => getTopLineageHubs(figures.length > 0 ? figures : allFigures, allEdges, 6),
    [figures, allFigures, allEdges],
  );

  const sortedAll = useMemo(() => [...allFigures].sort((a, b) => a.name.localeCompare(b.name)), [allFigures]);

  const effectiveFocusSlug = useMemo(() => {
    if (focusSlug && allBySlug.has(focusSlug)) return focusSlug;
    return figures.length < allFigures.length ? (figures[0]?.slug ?? null) : (hubs[0]?.figure.slug ?? null);
  }, [focusSlug, allBySlug, hubs, figures, allFigures]);

  const layout = useMemo(
    () =>
      computeLineageLayout(figures, allFigures, {
        scope,
        focusSlug: effectiveFocusSlug,
        maxHops,
        eras,
      }),
    [figures, allFigures, scope, effectiveFocusSlug, maxHops, eras],
  );

  const nodeMap = useMemo(() => new Map(layout.nodes.map((n) => [n.figure.slug, n])), [layout.nodes]);

  const tracedPath = useMemo(() => {
    if (!traceOpen || !traceFrom || !traceTo) return null;
    return findShortestLineagePath(traceFrom, traceTo, allEdges);
  }, [traceOpen, traceFrom, traceTo, allEdges]);

  // Keep the subject in frame when following a chain or changing scale.
  useEffect(() => {
    const stage = scrollerRef.current;
    const subject = scope === "all" ? tracedPath?.[0] : effectiveFocusSlug;
    const node = subject && nodeMap.get(subject);
    if (!stage || !node || (scope === "all" && !traceOpen)) return;
    stage.scrollTo({
      left: (node.x + layout.nodeWidth / 2) * zoomScale - stage.clientWidth / 2,
      top: (node.y + layout.nodeHeight / 2) * zoomScale - stage.clientHeight / 2,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [scope, effectiveFocusSlug, nodeMap, layout, zoomScale, graph, tracedPath, traceOpen]);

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

  function follow(slug: string) {
    if (effectiveFocusSlug && effectiveFocusSlug !== slug) setTrail((prev) => [...prev, effectiveFocusSlug]);
    onChangeFocus(slug);
    if (!graph) window.scrollTo(0, 0);
  }
  function networkList(direction: "incoming" | "outgoing", people: CompactFigureIndexEntry[]) {
    return (
      <section className="relations">
        <h2>
          <Icon name={direction} size={21} />
          {direction === "incoming" ? "Influenced by" : "Influenced"} <small>{people.length}</small>
        </h2>
        {people.length === 0 ? (
          <p>No direct influences recorded.</p>
        ) : (
          people.map((f) => (
            <button key={f.slug} className="person-link" onClick={() => follow(f.slug)}>
              <DomainMarker domain={f.domain} size={14} />
              <span>
                {f.name}
                <small>{formatFigureLifespan(f, dualDate)}</small>
              </span>
              <Icon name="down" size={15} />
            </button>
          ))
        )}
      </section>
    );
  }
  return (
    <main className={`lineage-page ${graph ? "workspace graph-mode" : ""}`}>
      <header className="explorer-bar">
        <h1>Lineage</h1>
        <select
          aria-label="Choose a figure"
          value={effectiveFocusSlug ?? ""}
          onChange={(e) => follow(e.target.value)}
        >
          {sortedAll
            .filter((f) => f.slug === effectiveFocusSlug || figures.includes(f))
            .map((f) => (
              <option key={f.slug} value={f.slug}>
                {f.name}
              </option>
            ))}
        </select>
        <div className="switches">
          <button aria-pressed={!graph} onClick={() => setGraph(false)}>
            Direct links
          </button>
          <button aria-pressed={graph} onClick={() => setGraph(true)}>
            <Icon name="lineage" />
            Graph
          </button>
          <button
            aria-expanded={traceOpen}
            onClick={() => {
              if (!traceOpen && effectiveFocusSlug) {
                setTraceFrom(effectiveFocusSlug);
                setTraceTo(focusDescendants[0]?.slug ?? "newton");
              }
              setTraceOpen(!traceOpen);
            }}
          >
            Trace a path
          </button>
        </div>
      </header>
      {graph && (
        <div className="graph-controls">
          <select
            aria-label="Graph scope"
            value={scope}
            onChange={(e) => setScope(e.target.value === "all" ? "all" : "ego")}
          >
            <option value="ego">Around this figure</option>
            <option value="all">All matching figures</option>
          </select>
          {scope === "ego" && (
            <select aria-label="Depth" value={maxHops} onChange={(e) => setMaxHops(Number(e.target.value))}>
              <option value={1}>Direct links</option>
              <option value={2}>2 steps</option>
              <option value={5}>5 steps</option>
            </select>
          )}
          <span>
            {layout.nodes.length} figures · {layout.edges.length} links
          </span>
          <div className="graph-scale">
            <button
              aria-label="Zoom out graph"
              onClick={() => setZoomScale(Math.max(0.55, zoomScale - 0.15))}
            >
              <Icon name="minus" />
            </button>
            <button aria-label="Reset graph zoom" onClick={() => setZoomScale(1)}>
              {Math.round(zoomScale * 100)}%
            </button>
            <button aria-label="Zoom in graph" onClick={() => setZoomScale(Math.min(1.5, zoomScale + 0.15))}>
              <Icon name="plus" />
            </button>
          </div>
        </div>
      )}
      <div className="path-picker">
        {traceOpen && (
          <div
            className="flex flex-wrap items-center gap-2 border-t pt-2"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <label
              htmlFor="lineage-trace-from"
              className="flex items-center gap-1.5 text-[11px]"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>From</span>
              <select
                id="lineage-trace-from"
                name="traceFrom"
                value={traceFrom}
                onChange={(e) => setTraceFrom(e.target.value)}
                className="min-h-[32px] max-w-[160px] rounded border px-2 text-[11px] md:min-h-[26px]"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                {sortedAll.map((f) => (
                  <option key={f.slug} value={f.slug}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label
              htmlFor="lineage-trace-to"
              className="flex items-center gap-1.5 text-[11px]"
              style={{ color: "var(--text-secondary)" }}
            >
              <span>To</span>
              <select
                id="lineage-trace-to"
                name="traceTo"
                value={traceTo}
                onChange={(e) => setTraceTo(e.target.value)}
                className="min-h-[32px] max-w-[160px] rounded border px-2 text-[11px] md:min-h-[26px]"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                {sortedAll.map((f) => (
                  <option key={f.slug} value={f.slug}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!tracedPath || tracedPath.some((slug) => !figures.some((f) => f.slug === slug))}
              onClick={() => {
                setGraph(true);
                setScope("all");
                setTraceOpen(true);
              }}
              className="min-h-[32px] rounded border px-2.5 text-[11px] font-medium md:min-h-[26px]"
              style={{
                borderColor: "var(--accent-primary)",
                color: "var(--accent-primary)",
                backgroundColor: "var(--accent-soft)",
              }}
            >
              Show on graph
            </button>
            <div className="path-result" aria-live="polite">
              {tracedPath ? (
                <div className="flex flex-wrap items-center gap-1">
                  {tracedPath.map((slug, idx) => (
                    <span key={slug} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectFigure(slug)}
                        className="rounded border px-1.5 py-0.5 text-[10.5px] font-medium"
                        style={{
                          borderColor: "var(--accent-primary)",
                          color: "var(--text-primary)",
                          backgroundColor: "var(--bg-elevated)",
                        }}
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
                  No directed influence chain found from {allBySlug.get(traceFrom)?.name ?? traceFrom} to{" "}
                  {allBySlug.get(traceTo)?.name ?? traceTo}.
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {!graph &&
        (focusFigure ? (
          <div className="wrap lineage-overview">
            <div className="trail-nav">
              {trail.length > 0 ? (
                <button
                  onClick={() => {
                    onChangeFocus(trail.at(-1)!);
                    setTrail(trail.slice(0, -1));
                  }}
                >
                  <Icon name="back" size={17} /> Back to {allBySlug.get(trail.at(-1)!)?.name}
                </button>
              ) : (
                <span>Explore</span>
              )}
              {hubs
                .filter((h) => h.figure.slug !== effectiveFocusSlug)
                .slice(0, 4)
                .map((h) => (
                  <button key={h.figure.slug} onClick={() => follow(h.figure.slug)}>
                    {h.figure.name}
                  </button>
                ))}
            </div>
            <div className="influence-columns" key={focusFigure.slug}>
              {networkList("incoming", focusAncestors)}
              <article className="subject">
                <span className="category" style={{ color: DOMAIN_META[focusFigure.domain].cssVar }}>
                  <DomainMarker domain={focusFigure.domain} size={14} />
                  {DOMAIN_META[focusFigure.domain].label}
                </span>
                {focusFigure.arabicName && (
                  <div className="font-arabic" dir="rtl" lang="ar">
                    {focusFigure.arabicName}
                  </div>
                )}
                <h2>
                  {focusFigure.name} {focusFigure.honorific && <small>({focusFigure.honorific})</small>}
                </h2>
                <p>{formatFigureLifespan(focusFigure, dualDate)}</p>
                <p>{focusFigure.region}</p>
                <button onClick={() => onSelectFigure(focusFigure.slug)}>Read biography</button>
                {focusFigure.coordinates && (
                  <button onClick={() => onLocateOnMap(focusFigure.slug)}>
                    <Icon name="pin" size={15} />
                    Locate on map
                  </button>
                )}
              </article>
              {networkList("outgoing", focusDescendants)}
            </div>
            <p className="lineage-help">
              Select a name to follow its connections. Links show recorded influence, not family descent.
            </p>
          </div>
        ) : (
          <div className="empty">
            <h2>No matching figures</h2>
            <button onClick={onResetFilters}>Clear filters</button>
          </div>
        ))}
      {graph && (
        <>
          <div
            ref={scrollerRef}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onPointerLeave={onStagePointerUp}
            className="cartographic-grid relative flex-1 overflow-auto"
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
                  style={{
                    borderColor: "var(--accent-primary)",
                    color: "var(--accent-primary)",
                    backgroundColor: "var(--accent-soft)",
                  }}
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
                      (tracedNodeSet.size > 0 && !isTraced) || (tracedNodeSet.size === 0 && !isNeighbor);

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
                            follow(fig.slug);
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
                          backgroundColor:
                            isFocus || isSelected || isTraced ? "var(--bg-elevated)" : "var(--bg-surface)",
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
                          <span
                            className="flex min-w-0 items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-wide"
                            style={{ color: domain.cssVar }}
                          >
                            <DomainMarker domain={fig.domain} size={10} />
                            <span className="truncate">{domain.shortLabel}</span>
                          </span>
                          <span
                            className="flex shrink-0 items-center gap-1 font-mono-tabular text-[9.5px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {bookmarks.has(fig.slug) && (
                              <span style={{ color: "var(--accent-primary)" }}>★</span>
                            )}
                            {readSlugs.has(fig.slug) && (
                              <span style={{ color: "var(--domain-scholars)" }}>✓</span>
                            )}
                            <span>
                              {node.inDegree}→{node.outDegree}
                            </span>
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div
                            className="truncate font-display text-[13px] font-semibold leading-tight"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {fig.name}
                          </div>
                          {fig.arabicName && (
                            <div
                              dir="rtl"
                              lang="ar"
                              className="font-arabic truncate text-[11px] leading-tight"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {fig.arabicName}
                            </div>
                          )}
                        </div>

                        <div
                          className="font-mono-tabular truncate text-[9.5px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {formatFigureLifespan(fig, dualDate)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {focusFigure && (
            <footer className="graph-footer">
              <strong>{focusFigure.name}</strong>
              <span>
                {scope === "ego"
                  ? "Select a connected figure to recenter. Drag to pan."
                  : "Select a figure to read. Drag to pan."}
              </span>
              <button onClick={() => onSelectFigure(focusFigure.slug)}>Read biography</button>
              {focusFigure.coordinates && (
                <button onClick={() => onLocateOnMap(focusFigure.slug)}>Map</button>
              )}
            </footer>
          )}
        </>
      )}
    </main>
  );
}
