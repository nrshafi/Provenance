import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  DOMAIN_IDS,
  type CompactFigureIndexEntry,
  type ContextEvent,
  type DomainId,
  type EraDefinition,
} from "../../scripts/schema.ts";
import { findFiguresAliveInYear } from "../engine/contemporaries.ts";
import {
  buildTimelineLayout,
  formatDualYear,
  formatFigureLifespan,
  getEraTickMarks,
  getFigureSpanPixels,
  getSemanticZoomConfig,
  packLaneRows,
  xToYear,
  yearToX,
  type PackedSpan,
  type ZoomTier,
} from "../engine/timeline-math.ts";
import type { LaneGroupBy } from "../engine/url-state.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";
import { ProphetMedallion } from "../svg/prophets/index.tsx";

const LANE_GUTTER = 188;
const OVERSCAN_PX = 420;
const CONTEXT_STRIP_HEIGHT = 48;
const ERA_HEADER_HEIGHT = 54;

interface TimelineViewProps {
  eras: EraDefinition[];
  contextEvents: ContextEvent[];
  figures: CompactFigureIndexEntry[];
  zoom: ZoomTier;
  focalYear: number | null;
  groupBy: LaneGroupBy;
  dualDate: boolean;
  bookmarks: Set<string>;
  readSlugs: Set<string>;
  selectedSlug: string | null;
  onSelectFigure: (slug: string) => void;
  onChangeZoom: (zoom: ZoomTier) => void;
  onPinYear: (year: number | null) => void;
  onResetFilters: () => void;
}

interface LaneModel {
  key: string;
  label: string;
  sublabel: string;
  domain?: DomainId;
  packed: PackedSpan[];
  rowCount: number;
  height: number;
  totalCount: number;
}

export function TimelineView({
  eras,
  contextEvents,
  figures,
  zoom,
  focalYear,
  groupBy,
  dualDate,
  bookmarks,
  readSlugs,
  selectedSlug,
  onSelectFigure,
  onChangeZoom,
  onPinYear,
  onResetFilters,
}: TimelineViewProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<SVGSVGElement | null>(null);
  const dragStateRef = useRef<{ startX: number; startScrollLeft: number; moved: boolean } | null>(null);
  const minimapDraggingRef = useRef(false);

  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(1200);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [hoveredEvent, setHoveredEvent] = useState<ContextEvent | null>(null);


  const layout = useMemo(() => buildTimelineLayout(eras, zoom), [eras, zoom]);
  const zoomCfg = useMemo(() => getSemanticZoomConfig(zoom), [zoom]);
  const ticks = useMemo(() => getEraTickMarks(layout, dualDate), [layout, dualDate]);

  const sequenceFigures = useMemo(
    () =>
      figures
        .filter((f) => f.dateKind === "sequence_only")
        .sort((a, b) => (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0)),
    [figures]
  );

  const datedFigures = useMemo(
    () => figures.filter((f) => f.dateKind === "dated"),
    [figures]
  );

  // Measure viewport & respond to resizes
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => {
      setViewportWidth(Math.max(320, el.clientWidth - LANE_GUTTER));
      setScrollLeft(el.scrollLeft);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // A filtered chart should open on its first match, not an empty ancient lane.
  const first = figures[0];
  const startYear = first?.birthYear ?? first?.deathYear ?? null;
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const year = focalYear ?? startYear;
    const target = year === null ? 0 : yearToX(year, layout);
    const fraction = focalYear !== null ? 0.45 : 0.15;
    el.scrollLeft = Math.max(0, target - (el.clientWidth - LANE_GUTTER) * fraction);
  }, [focalYear, layout, startYear]);

  const lanes: LaneModel[] = useMemo(() => {
    const buckets = new Map<string, { label: string; sublabel: string; domain?: DomainId; items: CompactFigureIndexEntry[] }>();
    if (groupBy === "domain") {
      for (const id of DOMAIN_IDS) {
        const meta = DOMAIN_META[id];
        buckets.set(id, { label: meta.shortLabel, sublabel: meta.shapeName, domain: id, items: [] });
      }
      for (const fig of datedFigures) {
        buckets.get(fig.domain)?.items.push(fig);
      }
    } else if (groupBy === "region") {
      for (const fig of datedFigures) {
        const key = fig.region.split("(")[0]?.trim() || fig.region;
        if (!buckets.has(key)) {
          buckets.set(key, { label: key, sublabel: "Region", items: [] });
        }
        buckets.get(key)!.items.push(fig);
      }
    } else {
      for (const fig of datedFigures) {
        const key = fig.civilization;
        if (!buckets.has(key)) {
          buckets.set(key, { label: key, sublabel: "Civilization", items: [] });
        }
        buckets.get(key)!.items.push(fig);
      }
    }

    const result: LaneModel[] = [];
    for (const [key, b] of buckets.entries()) {
      if (b.items.length === 0 && groupBy !== "domain") continue;
      if (b.items.length === 0 && groupBy === "domain" && key !== "prophets_sahabah") continue;
      const spans = b.items.map((fig) => getFigureSpanPixels(fig, layout));
      const { items, rowCount } = packLaneRows(spans, 10);
      const height = Math.max(
        64,
        rowCount * (zoomCfg.barHeight + zoomCfg.rowGap) + 14
      );
      result.push({
        key,
        label: b.label,
        sublabel: b.sublabel,
        domain: b.domain,
        packed: items,
        rowCount,
        height,
        totalCount: b.items.length,
      });
    }
    if (groupBy !== "domain") {
      result.sort((a, b) => b.totalCount - a.totalCount || a.label.localeCompare(b.label));
    }
    return result;
  }, [datedFigures, groupBy, layout, zoomCfg]);

  const totalLanesHeight = useMemo(
    () => Math.max(460, lanes.reduce((sum, l) => sum + l.height, 0)),
    [lanes]
  );

  // Virtualization window in canvas X coordinates
  const viewStartX = Math.max(0, scrollLeft - OVERSCAN_PX);
  const viewEndX = scrollLeft + viewportWidth + OVERSCAN_PX;

  // Active meridian year (hover overrides pinned focal year visually)
  const hoverYear = hoverX !== null ? xToYear(hoverX, layout) : null;
  const activeMeridianYear = hoverYear ?? focalYear;
  const activeMeridianX =
    hoverYear !== null ? hoverX : focalYear !== null ? yearToX(focalYear, layout) : null;

  const activeContemporarySlugs = useMemo(() => {
    if (activeMeridianYear === null) return null;
    return new Set(findFiguresAliveInYear(activeMeridianYear, figures).map((f) => f.slug));
  }, [activeMeridianYear, figures]);

  const activeYearCount = activeContemporarySlugs?.size ?? 0;

  // Scroll helper for era jump buttons
  const jumpToEra = (era: EraDefinition) => {
    const el = scrollerRef.current;
    if (!el) return;
    if (era.isSequenceOnly) {
      el.scrollTo({ left: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    const seg = layout.segments.find((s) => s.era.id === era.id);
    if (seg) {
      el.scrollTo({ left: Math.max(0, seg.xStart - 24), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };

  // Pointer drag-to-pan on empty timeline background
  const onCanvasPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a")) return;
    const el = scrollerRef.current;
    if (!el) return;
    dragStateRef.current = {
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const onCanvasPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    setHoverX(x);

    const drag = dragStateRef.current;
    if (drag && scrollerRef.current) {
      const dx = e.clientX - drag.startX;
      if (Math.abs(dx) > 4) drag.moved = true;
      scrollerRef.current.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const onCanvasPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    dragStateRef.current = null;
    if (!drag || drag.moved) return;
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickedX = e.clientX - rect.left;
    const yr = xToYear(clickedX, layout);
    onPinYear(yr === focalYear ? null : yr);
  };

  // Minimap click/drag mapping
  const scrubMinimap = (e: ReactMouseEvent<SVGSVGElement>) => {
    const svg = minimapRef.current;
    const el = scrollerRef.current;
    if (!svg || !el) return;
    const rect = svg.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetCanvasX = ratio * layout.totalWidth;
    el.scrollLeft = Math.max(0, targetCanvasX - viewportWidth / 2);
  };

  const minimapRatioStart = Math.max(0, Math.min(1, scrollLeft / layout.totalWidth));
  const minimapRatioWidth = Math.max(0.03, Math.min(1 - minimapRatioStart, viewportWidth / layout.totalWidth));

  // Context event row packing (2 clean rows)
  const packedEvents = useMemo(() => {
    const rowEnds: number[] = [];
    return contextEvents
      .map((ev) => {
        const x1 = yearToX(ev.startYear, layout);
        const x2 = yearToX(ev.endYear, layout);
        const width = Math.max(ev.kind === "event" ? 18 : 42, x2 - x1);
        let row = rowEnds.findIndex((end) => x1 >= end + 8);
        if (row === -1) {
          row = rowEnds.length;
          rowEnds.push(x1 + width);
        } else {
          rowEnds[row] = x1 + width;
        }
        return { event: ev, x: x1, width, row: row % 2 };
      })
      .filter((item) => item.x + item.width >= viewStartX && item.x <= viewEndX);
  }, [contextEvents, layout, viewStartX, viewEndX]);

  const propheticWidth = layout.propheticXEnd - layout.propheticXStart;

  return (
    <div className="workspace flex h-[calc(100dvh-var(--bar)-var(--controls))] min-h-[520px] flex-col overflow-hidden">
      {/* Sub-toolbar: era jump strip, meridian pin status, zoom tier */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <span className="font-mono-tabular mr-1 text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
            Jump
          </span>
          {eras.map((era) => (
            <button
              key={era.id}
              type="button"
              onClick={() => jumpToEra(era)}
              className="rounded border px-2 py-0.5 text-[11px] font-medium transition-colors hover:opacity-100"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: era.isSequenceOnly ? "var(--domain-prophets)" : "var(--border-subtle)",
                color: era.isSequenceOnly ? "var(--domain-prophets)" : "var(--text-secondary)",
              }}
            >
              {era.shortLabel}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {activeMeridianYear !== null && (
            <div
              className="font-mono-tabular flex items-center gap-2 rounded border px-2.5 py-0.5 text-[11px]"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--cursor-meridian)",
                color: "var(--text-primary)",
              }}
            >
              <span style={{ color: "var(--cursor-meridian)" }}>
                {formatDualYear(activeMeridianYear, dualDate)}
              </span>
              <span style={{ color: "var(--text-muted)" }}>·</span>
              <span style={{ color: "var(--text-secondary)" }}>
                {activeYearCount} alive
              </span>
              {focalYear !== null && (
                <button
                  type="button"
                  onClick={() => onPinYear(null)}
                  className="ml-1 text-[10px] underline"
                  style={{ color: "var(--text-muted)" }}
                >
                  unpin
                </button>
              )}
            </div>
          )}

          {/* Semantic zoom controls */}
          <div
            className="flex items-center rounded border p-0.5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
            role="group"
            aria-label="Timeline zoom tier"
          >
            {(["macro", "meso", "micro"] as ZoomTier[]).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => onChangeZoom(tier)}
                aria-pressed={zoom === tier}
                className="rounded px-2 py-0.5 text-[11px] font-medium capitalize transition-colors"
                style={{
                  backgroundColor: zoom === tier ? "var(--bg-elevated)" : "transparent",
                  color: zoom === tier ? "var(--accent-primary)" : "var(--text-secondary)",
                }}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main virtualized horizontal + vertical scroller */}
      <div
        ref={scrollerRef}
        onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
        className="relative flex-1 overflow-auto"
        style={{ backgroundColor: "var(--bg-canvas)" }}
      >
        <div
          className="relative flex min-h-full"
          style={{ width: `${LANE_GUTTER + layout.totalWidth}px` }}
        >
          {/* Sticky left lane labels */}
          <div
            className="sticky left-0 z-30 shrink-0 border-r"
            style={{
              width: `${LANE_GUTTER}px`,
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
            }}
          >
            {/* Top corner matching Era Header + Context Strip */}
            <div
              className="sticky top-0 z-40 flex flex-col justify-between border-b px-3 py-2"
              style={{
                height: `${ERA_HEADER_HEIGHT + CONTEXT_STRIP_HEIGHT}px`,
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div>
                <div className="font-mono-tabular text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Era & Context
                </div>
                <div className="mt-0.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                  Drag canvas or scroll →
                </div>
              </div>
              <div className="font-mono-tabular text-[10px]" style={{ color: "var(--accent-primary)" }}>
                Lanes · {groupBy}
              </div>
            </div>

            {lanes.map((lane) => (
              <div
                key={lane.key}
                className="flex flex-col justify-center border-b px-3"
                style={{
                  height: `${lane.height}px`,
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex items-center gap-2">
                  {lane.domain && <DomainMarker domain={lane.domain} size={13} />}
                  <span
                    className="truncate text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                    title={lane.label}
                  >
                    {lane.label}
                  </span>
                </div>
                <div className="font-mono-tabular mt-1 text-[10px]" style={{ color: "var(--text-muted)" }}>
                  {lane.totalCount} dated{lane.domain === "prophets_sahabah" && sequenceFigures.length > 0 ? ` + ${sequenceFigures.length} seq` : ""}
                </div>
              </div>
            ))}
          </div>

          {/* Horizontal timeline canvas */}
          <div
            className="cartographic-grid relative shrink-0 select-none"
            style={{
              width: `${layout.totalWidth}px`,
              minHeight: `${ERA_HEADER_HEIGHT + CONTEXT_STRIP_HEIGHT + totalLanesHeight}px`,
            }}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            onPointerLeave={() => {
              setHoverX(null);
              dragStateRef.current = null;
            }}
          >
            {/* Sticky Era Headers + Context Event Strip */}
            <div
              className="sticky top-0 z-20 border-b"
              style={{
                height: `${ERA_HEADER_HEIGHT + CONTEXT_STRIP_HEIGHT}px`,
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
              }}
            >
              {/* Era blocks */}
              <div className="relative flex border-b" style={{ height: `${ERA_HEADER_HEIGHT}px`, borderColor: "var(--border-subtle)" }}>
                {layout.segments.map((seg) => {
                  if (seg.xEnd < viewStartX && !seg.era.isSequenceOnly) return null;
                  if (seg.xStart > viewEndX && !seg.era.isSequenceOnly) return null;
                  return (
                    <div
                      key={seg.era.id}
                      className="absolute bottom-0 top-0 flex flex-col items-start justify-center overflow-x-clip border-r px-3"
                      style={{
                        left: `${seg.xStart}px`,
                        width: `${seg.width}px`,
                        borderColor: seg.era.isSequenceOnly ? "var(--domain-prophets)" : "var(--border-strong)",
                        backgroundColor: seg.era.isSequenceOnly ? "var(--accent-soft)" : "transparent",
                      }}
                    >
                      <div
                        className="sticky left-[200px] inline-flex w-fit flex-col"
                        style={{ maxWidth: `${Math.max(120, Math.min(seg.width - 24, 340))}px` }}
                      >
                        <div className="truncate font-display text-xs font-semibold" style={{ color: seg.era.isSequenceOnly ? "var(--domain-prophets)" : "var(--text-primary)" }}>
                          {seg.era.label}
                        </div>
                        <div className="font-mono-tabular truncate text-[10px]" style={{ color: "var(--text-muted)" }}>
                          {seg.era.subtitle}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Boundary gate label */}
                {propheticWidth > 0 && (
                  <div
                    className="pointer-events-none absolute bottom-0 top-0 flex items-center justify-center"
                    style={{
                      left: `${layout.propheticXEnd}px`,
                      width: `${layout.datedXStart - layout.propheticXEnd}px`,
                      backgroundColor: "var(--bg-canvas)",
                    }}
                  >
                    <span
                      className="font-mono-tabular text-[9px] font-semibold tracking-widest uppercase"
                      style={{
                        color: "var(--domain-prophets)",
                        writingMode: "vertical-rl",
                        transform: "rotate(180deg)",
                      }}
                    >
                      DATED →
                    </span>
                  </div>
                )}
              </div>

              {/* Context event strip */}
              <div className="relative" style={{ height: `${CONTEXT_STRIP_HEIGHT}px`, backgroundColor: "var(--bg-canvas)" }}>
                {propheticWidth > 0 && (
                  <div
                    className="pointer-events-none absolute bottom-0 top-0 flex items-center justify-center px-3 text-center"
                    style={{
                      left: `${layout.propheticXStart}px`,
                      width: `${propheticWidth}px`,
                      color: "var(--text-muted)",
                    }}
                  >
                    <span className="font-mono-tabular text-[10px]">
                      Sequence-only zone · No speculative dates
                    </span>
                  </div>
                )}

                {packedEvents.map(({ event, x, width, row }) => (
                  <button
                    key={event.id}
                    type="button"
                    onMouseEnter={() => setHoveredEvent(event)}
                    onMouseLeave={() => setHoveredEvent(null)}
                    onFocus={() => setHoveredEvent(event)}
                    onBlur={() => setHoveredEvent(null)}
                    className="absolute flex items-center overflow-hidden rounded-sm border px-1.5 text-left transition-colors"
                    style={{
                      left: `${x}px`,
                      width: `${width}px`,
                      top: `${row === 0 ? 4 : 25}px`,
                      height: "18px",
                      backgroundColor:
                        event.kind === "event"
                          ? "var(--accent-soft)"
                          : event.kind === "institution"
                            ? "var(--bg-elevated)"
                            : "var(--bg-surface)",
                      borderColor:
                        event.kind === "event"
                          ? "var(--accent-primary)"
                          : "var(--border-strong)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <span className="truncate font-mono-tabular text-[9.5px]">
                      {event.label}
                    </span>
                  </button>
                ))}

                {hoveredEvent && (
                  <div
                    className="pointer-events-none fixed z-50 max-w-xs rounded border p-2.5 shadow-lg"
                    style={{
                      right: "20px",
                      top: "148px",
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-strong)",
                    }}
                  >
                    <div className="font-display text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                      {hoveredEvent.label}
                    </div>
                    <div className="font-mono-tabular mt-0.5 text-[10px]" style={{ color: "var(--accent-primary)" }}>
                      {formatDualYear(hoveredEvent.startYear, dualDate)}
                      {hoveredEvent.endYear !== hoveredEvent.startYear
                        ? ` – ${formatDualYear(hoveredEvent.endYear, dualDate)}`
                        : ""}
                      {" · "}
                      {hoveredEvent.region}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug" style={{ color: "var(--text-secondary)" }}>
                      {hoveredEvent.note}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Vertical grid ticks */}
            <div className="pointer-events-none absolute bottom-0 top-[102px] left-0 right-0 z-0">
              {ticks
                .filter((t) => t.x >= viewStartX && t.x <= viewEndX)
                .map((tick) => (
                  <div
                    key={`${tick.year}-${tick.x}`}
                    className="absolute bottom-0 top-0"
                    style={{
                      left: `${tick.x}px`,
                      borderLeft: tick.major
                        ? "1px solid var(--border-strong)"
                        : "1px dashed var(--border-subtle)",
                      opacity: tick.major ? 0.55 : 0.35,
                    }}
                  >
                    <span
                      className="font-mono-tabular absolute top-1 left-1 whitespace-nowrap text-[9.5px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {tick.label}
                    </span>
                  </div>
                ))}
            </div>

            {/* Prophetic Sequence Boundary Gate line */}
            {propheticWidth > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 z-10"
                style={{
                  top: `${ERA_HEADER_HEIGHT + CONTEXT_STRIP_HEIGHT}px`,
                  left: `${layout.propheticXEnd}px`,
                  width: `${layout.datedXStart - layout.propheticXEnd}px`,
                  background:
                    "linear-gradient(to right, rgba(214,168,86,0.09), var(--bg-canvas) 38%, var(--bg-canvas) 62%, transparent)",
                  borderLeft: "2px solid var(--domain-prophets)",
                  borderRight: "1px dashed var(--border-strong)",
                }}
              />
            )}

            {/* Zone 0: Prophetic Calligraphic Medallion Panel (all 24 sequence-only Prophets) */}
            {propheticWidth > 0 && sequenceFigures.length > 0 && (
              <div
                className="absolute left-0 z-10 overflow-y-auto px-3 py-4"
                style={{
                  top: `${ERA_HEADER_HEIGHT + CONTEXT_STRIP_HEIGHT}px`,
                  width: `${propheticWidth}px`,
                  maxHeight: `${Math.max(460, totalLanesHeight)}px`,
                }}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--domain-prophets)" }}>
                    Prophets #1–#24 (Adam AS – Isa AS)
                  </span>
                  <span className="font-mono-tabular text-[9px]" style={{ color: "var(--text-muted)" }}>
                    Undated
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {sequenceFigures.map((fig) => {
                    const isSelected = selectedSlug === fig.slug;
                    return (
                      <button
                        key={fig.slug}
                        type="button"
                        onClick={() => onSelectFigure(fig.slug)}
                        className="flex flex-col items-center rounded-md border p-1.5 text-center transition-colors hover:border-[var(--domain-prophets)]"
                        style={{
                          backgroundColor: isSelected ? "var(--bg-elevated)" : "var(--bg-surface)",
                          borderColor: isSelected ? "var(--domain-prophets)" : "var(--border-subtle)",
                        }}
                        title={`${fig.name} (${fig.honorific ?? "AS"}) — Sequence #${fig.sequenceOrder}`}
                      >
                        <span className="font-mono-tabular text-[9px]" style={{ color: "var(--domain-prophets)" }}>
                          #{fig.sequenceOrder}
                        </span>
                        {fig.medallionId && (
                          <ProphetMedallion medallionId={fig.medallionId} size={44} />
                        )}
                        <span className="mt-1 w-full truncate text-[10.5px] font-medium" style={{ color: "var(--text-primary)" }}>
                          {fig.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div
                  className="mt-3 rounded border p-2 text-[10.5px] leading-snug"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Prophet Muhammad ﷺ (570–632 CE) appears on the dated Early Islam continuum to the right.
                </div>
              </div>
            )}

            {/* Swimlanes with virtualized dated lifespan bars */}
            <div className="relative z-10" style={{ paddingTop: "0px" }}>
              {lanes.map((lane) => {
                const visibleSpans = lane.packed.filter(
                  (s) => s.xEnd + 160 >= viewStartX && s.xStart <= viewEndX
                );
                return (
                  <div
                    key={lane.key}
                    className="relative border-b"
                    style={{
                      height: `${lane.height}px`,
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    {visibleSpans.map((span) => {
                      const fig = span.figure;
                      const meta = DOMAIN_META[fig.domain];
                      const isStub = fig.verificationStatus === "seeded_pending";
                      const isSelected = selectedSlug === fig.slug;
                      const isSaved = bookmarks.has(fig.slug);
                      const isRead = readSlugs.has(fig.slug);
                      const isAliveAtMeridian =
                        activeContemporarySlugs === null
                          ? true
                          : activeContemporarySlugs.has(fig.slug);
                      const topPx = 7 + span.row * (zoomCfg.barHeight + zoomCfg.rowGap);
                      const barLabelWidth = Math.max(span.width, 116);

                      return (
                        <button
                          key={fig.slug}
                          type="button"
                          onClick={() => onSelectFigure(fig.slug)}
                          className={`group absolute flex items-center gap-1.5 rounded border px-2 text-left transition-all ${
                            isStub ? "stub-bar-pattern" : ""
                          }`}
                          style={{
                            left: `${span.xStart}px`,
                            top: `${topPx}px`,
                            width: `${span.width}px`,
                            minWidth: `${Math.min(barLabelWidth, 160)}px`,
                            height: `${zoomCfg.barHeight}px`,
                            backgroundColor: isSelected
                              ? "var(--bg-elevated)"
                              : "var(--bg-surface)",
                            borderColor: isSelected
                              ? meta.cssVar
                              : isAliveAtMeridian && activeContemporarySlugs !== null
                                ? "var(--cursor-meridian)"
                                : "var(--border-strong)",
                            borderStyle:
                              span.anchorMode === "death_anchored" || isStub
                                ? "dashed"
                                : "solid",
                            borderLeftWidth:
                              span.anchorMode === "death_anchored" ? "1px" : "3px",
                            borderLeftColor: meta.cssVar,
                            opacity: activeContemporarySlugs !== null && !isAliveAtMeridian ? 0.34 : 1,
                          }}
                          title={`${fig.name} · ${formatFigureLifespan(fig, dualDate)} · ${fig.region}${
                            span.anchorMode === "death_anchored" ? " (birth year unknown; anchored at death year)" : ""
                          }`}
                        >
                          <DomainMarker domain={fig.domain} size={11} />
                          <div className="min-w-0 flex-1 leading-tight">
                            <div className="flex items-center gap-1">
                              <span className="truncate text-[11.5px] font-semibold" style={{ color: "var(--text-primary)" }}>
                                {fig.name}
                              </span>
                              {zoomCfg.showArabicOnBar && fig.arabicName && (
                                <span
                                  dir="rtl"
                                  lang="ar"
                                  className="font-arabic hidden shrink-0 text-[11px] xl:inline"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {fig.arabicName}
                                </span>
                              )}
                              {isSaved && (
                                <span className="shrink-0 text-[10px]" style={{ color: "var(--accent-primary)" }}>
                                  ★
                                </span>
                              )}
                              {isRead && (
                                <span className="shrink-0 text-[9px]" style={{ color: "var(--domain-scholars)" }}>
                                  ✓
                                </span>
                              )}
                            </div>
                            {(zoomCfg.showDatesOnBar || zoomCfg.showCoreWorkOnBar) && (
                              <div className="font-mono-tabular truncate text-[9.5px]" style={{ color: "var(--text-muted)" }}>
                                {zoomCfg.showDatesOnBar && formatFigureLifespan(fig, dualDate)}
                                {zoomCfg.showCoreWorkOnBar && fig.coreWorks[0] && (
                                  <span> · {fig.coreWorks[0]}</span>
                                )}
                              </div>
                            )}
                          </div>
                          {span.anchorMode === "death_anchored" && (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: meta.cssVar }}
                              title="Death-year anchored"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {figures.length === 0 && (
                <div className="px-10 py-16">
                  <p className="font-display text-lg" style={{ color: "var(--text-primary)" }}>
                    No figures match the current filters.
                  </p>
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="mt-3 rounded border px-3 py-1.5 text-xs font-medium"
                    style={{
                      borderColor: "var(--accent-primary)",
                      color: "var(--accent-primary)",
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              )}
            </div>

            {/* Synchronized Meridian Year Hairline Cursor */}
            {activeMeridianX !== null && activeMeridianX >= layout.datedXStart && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 top-0 z-30"
                style={{
                  left: `${activeMeridianX}px`,
                  borderLeft: "1.5px solid var(--cursor-meridian)",
                }}
              >
                <div
                  className="font-mono-tabular sticky top-[106px] -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-0.5 text-[9.5px] font-semibold"
                  style={{
                    backgroundColor: "var(--cursor-meridian)",
                    color: "var(--cursor-meridian-ink)",
                  }}
                >
                  {activeMeridianYear !== null
                    ? formatDualYear(activeMeridianYear, false)
                    : ""}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom interactive SVG minimap */}
      <div
        className="flex h-14 shrink-0 items-center gap-3 border-t px-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <span className="font-mono-tabular hidden shrink-0 text-[10px] uppercase tracking-wider lg:inline" style={{ color: "var(--text-muted)" }}>
          Atlas Minimap
        </span>
        <svg
          ref={minimapRef}
          viewBox={`0 0 ${layout.totalWidth} 36`}
          preserveAspectRatio="none"
          className="h-9 flex-1 cursor-pointer rounded border"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
          }}
          aria-label="Timeline minimap overview"
          onMouseDown={(e) => {
            minimapDraggingRef.current = true;
            scrubMinimap(e);
          }}
          onMouseMove={(e) => {
            if (minimapDraggingRef.current) scrubMinimap(e);
          }}
          onMouseUp={() => {
            minimapDraggingRef.current = false;
          }}
          onMouseLeave={() => {
            minimapDraggingRef.current = false;
          }}
        >
          {layout.segments.map((seg) => (
            <rect
              key={seg.era.id}
              x={seg.xStart}
              y={0}
              width={seg.width}
              height={36}
              fill={seg.era.isSequenceOnly ? "var(--domain-prophets)" : "var(--bg-elevated)"}
              fillOpacity={seg.era.isSequenceOnly ? 0.16 : 0.65}
              stroke="var(--border-subtle)"
              strokeWidth={1}
            />
          ))}

          {datedFigures.map((fig) => {
            const span = getFigureSpanPixels(fig, layout);
            const domainIdx = DOMAIN_IDS.indexOf(fig.domain);
            const y = 4 + domainIdx * 6;
            return (
              <rect
                key={fig.slug}
                x={span.xStart}
                y={y}
                width={Math.max(12, span.width)}
                height={3.5}
                rx={1}
                fill={DOMAIN_META[fig.domain].cssVar}
                fillOpacity={fig.verificationStatus === "primary_verified" ? 0.85 : 0.4}
              />
            );
          })}

          {focalYear !== null && (
            <line
              x1={yearToX(focalYear, layout)}
              x2={yearToX(focalYear, layout)}
              y1={0}
              y2={36}
              stroke="var(--cursor-meridian)"
              strokeWidth={8}
            />
          )}

          {/* Active viewport indicator */}
          <rect
            x={minimapRatioStart * layout.totalWidth}
            y={1}
            width={minimapRatioWidth * layout.totalWidth}
            height={34}
            fill="var(--accent-primary)"
            fillOpacity={0.14}
            stroke="var(--accent-primary)"
            strokeWidth={6}
            rx={2}
          />
        </svg>
        <div className="font-mono-tabular shrink-0 text-[10px]" style={{ color: "var(--text-muted)" }}>
          650 BCE – 2020 CE
        </div>
      </div>
    </div>
  );
}
