import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { CompactFigureIndexEntry } from "../../scripts/schema.ts";
import { buildDirectedEdges } from "../engine/lineage-graph.ts";
import { formatDualYear, formatFigureLifespan } from "../engine/timeline-math.ts";
import {
  buildMapInfluenceArcs,
  clusterMapFigures,
  filterFiguresByMapYear,
  MAP_HEIGHT,
  MAP_REGION_PRESETS,
  MAP_WIDTH,
  mapSliderValueToYear,
  projectLatLng,
  type MapCluster,
} from "../engine/world-map.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";
import { WORLD_LANDMASSES } from "../svg/world-landmass.ts";

interface WorldMapViewProps {
  figures: CompactFigureIndexEntry[];
  allFigures: CompactFigureIndexEntry[];
  focusSlug: string | null;
  dualDate: boolean;
  bookmarks: Set<string>;
  readSlugs: Set<string>;
  onSelectFigure: (slug: string) => void;
  onTraceLineage: (slug: string) => void;
  onChangeFocus: (slug: string | null) => void;
  onResetFilters: () => void;
}

const GRATICULE_LNGS = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];
const GRATICULE_LATS = [-30, 0, 30, 60];

export function WorldMapView({
  figures,
  allFigures,
  focusSlug,
  dualDate,
  bookmarks,
  readSlugs,
  onSelectFigure,
  onTraceLineage,
  onChangeFocus,
  onResetFilters,
}: WorldMapViewProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; vbX: number; vbY: number } | null>(null);

  const [presetId, setPresetId] = useState<string>("global");
  const [viewBox, setViewBox] = useState({ x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT });
  const [showArcs, setShowArcs] = useState<boolean>(true);
  const [timeSliceEnabled, setTimeSliceEnabled] = useState<boolean>(false);
  const [sliceYear, setSliceYear] = useState<number>(1000);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);

  const zoomScale = Math.max(1, MAP_WIDTH / viewBox.width);

  const mapFigures = useMemo(
    () =>
      timeSliceEnabled
        ? filterFiguresByMapYear(figures, sliceYear, 35)
        : figures,
    [figures, timeSliceEnabled, sliceYear]
  );

  const { clusters, plottedCount, unplottedCount } = useMemo(
    () => clusterMapFigures(mapFigures, zoomScale, MAP_WIDTH, MAP_HEIGHT),
    [mapFigures, zoomScale]
  );

  const allEdges = useMemo(() => buildDirectedEdges(allFigures), [allFigures]);

  const arcs = useMemo(() => {
    if (!showArcs) return [];
    return buildMapInfluenceArcs(mapFigures, allEdges, focusSlug, MAP_WIDTH, MAP_HEIGHT, 34);
  }, [showArcs, focusSlug, mapFigures, allEdges]);

  const activeCluster: MapCluster | undefined = useMemo(() => {
    if (selectedClusterId) {
      const exact = clusters.find((c) => c.id === selectedClusterId);
      if (exact) return exact;
    }
    if (focusSlug) {
      return clusters.find((c) => c.figures.some((f) => f.slug === focusSlug));
    }
    return undefined;
  }, [selectedClusterId, focusSlug, clusters]);

  const applyPreset = (id: string) => {
    const preset = MAP_REGION_PRESETS.find((p) => p.id === id) ?? MAP_REGION_PRESETS[0]!;
    setPresetId(preset.id);
    setViewBox({ x: preset.x, y: preset.y, width: preset.width, height: preset.height });
  };

  const zoomMapBy = (factor: number) => {
    setViewBox((prev) => {
      const nextW = Math.max(110, Math.min(MAP_WIDTH, prev.width * factor));
      const nextH = Math.max(55, Math.min(MAP_HEIGHT, (nextW * MAP_HEIGHT) / MAP_WIDTH));
      const cx = prev.x + prev.width / 2;
      const cy = prev.y + prev.height / 2;
      const nextX = Math.max(0, Math.min(MAP_WIDTH - nextW, cx - nextW / 2));
      const nextY = Math.max(0, Math.min(MAP_HEIGHT - nextH, cy - nextH / 2));
      return { x: nextX, y: nextY, width: nextW, height: nextH };
    });
  };

  const onMapPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || zoomScale <= 1.05) return;
    if ((e.target as HTMLElement).closest("[data-map-marker='true']")) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      vbX: viewBox.x,
      vbY: viewBox.y,
    };
  };

  const onMapPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    const svg = svgRef.current;
    if (!drag || !svg) return;
    const rect = svg.getBoundingClientRect();
    const dx = ((e.clientX - drag.startX) / Math.max(1, rect.width)) * viewBox.width;
    const dy = ((e.clientY - drag.startY) / Math.max(1, rect.height)) * viewBox.height;
    setViewBox((prev) => ({
      ...prev,
      x: Math.max(0, Math.min(MAP_WIDTH - prev.width, drag.vbX - dx)),
      y: Math.max(0, Math.min(MAP_HEIGHT - prev.height, drag.vbY - dy)),
    }));
  };

  const onMapPointerUp = () => {
    dragRef.current = null;
  };

  const markerScale = Math.max(0.28, 1 / Math.pow(zoomScale, 0.72));

  return (
    <main className="workspace flex w-full flex-col overflow-x-hidden lg:h-[calc(100dvh-var(--bar)-var(--controls))] lg:min-h-[520px] lg:overflow-hidden">
      {/* Sub-toolbar */}
      <div
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-2 md:px-4"
        style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
      >
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Map region presets">
          {MAP_REGION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              aria-pressed={presetId === preset.id}
              className="min-h-[32px] shrink-0 rounded border px-2.5 text-[11px] font-medium md:min-h-[26px]"
              style={{
                backgroundColor: presetId === preset.id ? "var(--accent-soft)" : "var(--bg-surface)",
                borderColor: presetId === preset.id ? "var(--accent-primary)" : "var(--border-subtle)",
                color: presetId === preset.id ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArcs((v) => !v)}
            aria-pressed={showArcs}
            className="min-h-[32px] rounded border px-2.5 text-[11px] font-medium md:min-h-[26px]"
            style={{
              backgroundColor: showArcs ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: showArcs ? "var(--accent-primary)" : "var(--border-subtle)",
              color: showArcs ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            Influence routes
          </button>

          <button
            type="button"
            onClick={() => setTimeSliceEnabled((v) => !v)}
            aria-pressed={timeSliceEnabled}
            className="min-h-[32px] rounded border px-2.5 text-[11px] font-medium md:min-h-[26px]"
            style={{
              backgroundColor: timeSliceEnabled ? "var(--accent-soft)" : "var(--bg-surface)",
              borderColor: timeSliceEnabled ? "var(--cursor-meridian)" : "var(--border-subtle)",
              color: timeSliceEnabled ? "var(--cursor-meridian)" : "var(--text-secondary)",
            }}
          >
            Time slice
          </button>

          <div
            className="flex items-center rounded border"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            role="group"
            aria-label="Map zoom"
          >
            <button
              type="button"
              onClick={() => zoomMapBy(1.35)}
              aria-label="Zoom out map"
              className="min-h-[32px] px-2.5 text-xs md:min-h-[26px]"
              style={{ color: "var(--text-secondary)" }}
            >
              -
            </button>
            <button
              type="button"
              onClick={() => applyPreset("global")}
              className="font-mono-tabular min-h-[32px] border-x px-2 text-[10.5px] md:min-h-[26px]"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => zoomMapBy(0.74)}
              aria-label="Zoom in map"
              className="min-h-[32px] px-2.5 text-xs md:min-h-[26px]"
              style={{ color: "var(--text-secondary)" }}
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Optional time-slice bar */}
      {timeSliceEnabled && (
        <div
          className="flex shrink-0 flex-wrap items-center gap-3 border-b px-3 py-2 md:px-4"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <label htmlFor="map-year-slider" className="font-mono-tabular text-[11px] font-semibold" style={{ color: "var(--cursor-meridian)" }}>
            {formatDualYear(sliceYear, dualDate)} (±35y)
          </label>
          <input
            id="map-year-slider"
            name="sliceYear"
            type="range"
            min={-650}
            max={2020}
            step={5}
            value={sliceYear}
            onChange={(e) => setSliceYear(mapSliderValueToYear(Number(e.target.value)))}
            className="min-w-[180px] flex-1 accent-[var(--cursor-meridian)]"
          />
          <span className="font-mono-tabular text-[10.5px]" style={{ color: "var(--text-muted)" }}>
            {plottedCount} active
          </span>
        </div>
      )}

      {/* Map canvas + accessible Location Roster */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          className="relative flex min-h-[260px] flex-1 flex-col justify-between overflow-hidden lg:min-h-0"
          style={{ backgroundColor: "var(--bg-canvas)" }}
        >
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`Historical world map showing ${plottedCount} geocoded figures`}
            onPointerDown={onMapPointerDown}
            onPointerMove={onMapPointerMove}
            onPointerUp={onMapPointerUp}
            onPointerLeave={onMapPointerUp}
            className={`h-full w-full flex-1 select-none ${zoomScale > 1.05 ? "cursor-grab active:cursor-grabbing" : ""}`}
          >
            {/* Ocean backdrop */}
            <rect x={0} y={0} width={MAP_WIDTH} height={MAP_HEIGHT} fill="var(--bg-canvas)" />

            {/* Subtle astrolabe graticule */}
            <g aria-hidden="true">
              {GRATICULE_LNGS.map((lng) => {
                const { x } = projectLatLng(0, lng);
                return (
                  <line
                    key={`lng-${lng}`}
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={MAP_HEIGHT}
                    stroke={lng === 0 ? "var(--border-strong)" : "var(--grid-line)"}
                    strokeWidth={lng === 0 ? 0.9 * markerScale : 0.7 * markerScale}
                    strokeDasharray={lng === 0 ? "4 4" : undefined}
                  />
                );
              })}
              {GRATICULE_LATS.map((lat) => {
                const { y } = projectLatLng(lat, 0);
                return (
                  <line
                    key={`lat-${lat}`}
                    x1={0}
                    y1={y}
                    x2={MAP_WIDTH}
                    y2={y}
                    stroke={lat === 0 ? "var(--border-strong)" : "var(--grid-line)"}
                    strokeWidth={lat === 0 ? 1 * markerScale : 0.7 * markerScale}
                    strokeDasharray={lat === 0 ? "5 5" : undefined}
                  />
                );
              })}
            </g>

            {/* Pure SVG vector landmasses */}
            <g aria-hidden="true">
              {WORLD_LANDMASSES.map((land) => (
                <path
                  key={land.id}
                  d={land.d}
                  fill="var(--bg-surface)"
                  stroke="var(--border-strong)"
                  strokeWidth={0.85 * markerScale}
                  strokeLinejoin="round"
                />
              ))}
            </g>

            {/* Astrolabe compass rose */}
            <g aria-hidden="true" transform="translate(86, 470)" opacity="0.65">
              <circle cx={0} cy={0} r={24} fill="none" stroke="var(--border-strong)" strokeWidth="0.9" />
              <circle cx={0} cy={0} r={18} fill="none" stroke="var(--border-subtle)" strokeWidth="0.7" />
              <path d="M 0 -22 L 4 0 L 0 22 L -4 0 Z" fill="var(--accent-primary)" fillOpacity="0.45" />
              <path d="M -22 0 L 0 -4 L 22 0 L 0 4 Z" fill="var(--text-muted)" fillOpacity="0.4" />
              <text x={0} y={-27} textAnchor="middle" fill="var(--text-muted)" fontSize="8" fontFamily="monospace">N</text>
            </g>

            {/* Arched influence routes */}
            {arcs.length > 0 && (
              <g aria-hidden="true">
                {arcs.map((arc) => {
                  const isFocused =
                    focusSlug !== null &&
                    (arc.sourceSlug === focusSlug || arc.targetSlug === focusSlug);
                  return (
                    <path
                      key={arc.id}
                      d={arc.d}
                      fill="none"
                      stroke={isFocused ? "var(--accent-primary)" : "var(--border-strong)"}
                      strokeWidth={(isFocused ? 1.8 : 0.85) * markerScale}
                      strokeOpacity={isFocused ? 0.9 : 0.4}
                      strokeDasharray={isFocused ? undefined : `${3 * markerScale} ${3 * markerScale}`}
                    />
                  );
                })}
              </g>
            )}

            {/* City / figure cluster markers */}
            <g>
              {clusters.map((cluster) => {
                const isActive = activeCluster?.id === cluster.id;
                const count = cluster.figures.length;
                const domainMeta = DOMAIN_META[cluster.primaryDomain];
                const radius = (count > 1 ? Math.min(18, 9 + Math.log2(count) * 3.1) : 6.5) * markerScale;

                return (
                  <g
                    key={cluster.id}
                    data-map-marker="true"
                    transform={`translate(${cluster.x.toFixed(1)}, ${cluster.y.toFixed(1)})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${cluster.label}: ${count} figure${count === 1 ? "" : "s"}`}
                    className="cursor-pointer focus:outline-none"
                    onClick={() => {
                      setSelectedClusterId(cluster.id);
                      if (count === 1 && cluster.figures[0]) {
                        onChangeFocus(cluster.figures[0].slug);
                      } else {
                        onChangeFocus(null);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedClusterId(cluster.id);
                      }
                    }}
                  >
                    <circle
                      cx={0}
                      cy={0}
                      r={radius + 4 * markerScale}
                      fill={domainMeta.cssVar}
                      fillOpacity={isActive ? 0.28 : 0.08}
                    />
                    <circle
                      cx={0}
                      cy={0}
                      r={radius}
                      fill={isActive ? "var(--bg-elevated)" : "var(--bg-canvas)"}
                      stroke={isActive ? "var(--accent-primary)" : domainMeta.cssVar}
                      strokeWidth={(isActive ? 2.4 : 1.7) * markerScale}
                    />
                    {count > 1 ? (
                      <text
                        x={0}
                        y={3.2 * markerScale}
                        textAnchor="middle"
                        fill="var(--text-primary)"
                        fontSize={Math.max(8, 9.5) * markerScale}
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {count}
                      </text>
                    ) : (
                      <circle cx={0} cy={0} r={2.8 * markerScale} fill={domainMeta.cssVar} />
                    )}
                  </g>
                );
              })}
            </g>
          </svg>

          {/* Subtle status bar under map */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-1.5 text-[10.5px]"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
          >
            <span className="font-mono-tabular">
              {plottedCount} plotted across {clusters.length} hub{clusters.length === 1 ? "" : "s"}
              {focusSlug ? ` · Focused: ${allFigures.find((f) => f.slug === focusSlug)?.name ?? focusSlug}` : ""}
            </span>
            <span>
              {unplottedCount > 0 && `${unplottedCount} undated Prophetic records (view in Timeline or Grid)`}
            </span>
          </div>
        </div>

        {/* Accessible Location Roster sidebar */}
        <aside
          aria-label="Location roster"
          className="flex w-full shrink-0 flex-col border-t lg:w-[340px] lg:border-l lg:border-t-0"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center justify-between border-b px-3.5 py-2.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="min-w-0">
              <h1 className="font-display truncate text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                {activeCluster ? activeCluster.label : "Geographic hubs"}
              </h1>
              <p className="font-mono-tabular text-[10px]" style={{ color: "var(--text-muted)" }}>
                {activeCluster
                  ? `${activeCluster.figures.length} figure${activeCluster.figures.length === 1 ? "" : "s"} · ${activeCluster.lat.toFixed(1)}°, ${activeCluster.lng.toFixed(1)}°`
                  : "Choose a location to explore its figures"}
              </p>
            </div>
            {(activeCluster || focusSlug) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedClusterId(null);
                  onChangeFocus(null);
                }}
                className="shrink-0 rounded border px-2 py-1 text-[10.5px] font-medium"
                style={{ borderColor: "var(--border-strong)", color: "var(--text-secondary)" }}
              >
                All hubs
              </button>
            )}
          </div>

          <div key={activeCluster?.id ?? "hubs"} className="roster flex-1 overflow-y-auto p-3">
            {plottedCount === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  No geocoded figures match the active filters or year slice.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTimeSliceEnabled(false);
                    onResetFilters();
                  }}
                  className="mt-3 rounded border px-3 py-1.5 text-xs font-medium"
                  style={{ borderColor: "var(--accent-primary)", color: "var(--accent-primary)" }}
                >
                  Reset filters
                </button>
              </div>
            ) : activeCluster ? (
              <ul className="space-y-2">
                {activeCluster.figures.map((fig) => {
                  const meta = DOMAIN_META[fig.domain];
                  const isStub = fig.verificationStatus === "seeded_pending";
                  return (
                    <li
                      key={fig.slug}
                      className="rounded-md border p-2.5"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        borderColor: focusSlug === fig.slug ? meta.cssVar : "var(--border-subtle)",
                        borderStyle: isStub ? "dashed" : "solid",
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-wide" style={{ color: meta.cssVar }}>
                            <DomainMarker domain={fig.domain} size={10} />
                            <span className="truncate">{meta.shortLabel}</span>
                          </div>
                          <div className="font-display mt-0.5 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                            {fig.name}
                          </div>
                          {fig.arabicName && (
                            <div className="text-left">
                              <span dir="rtl" lang="ar" className="font-arabic inline-block text-xs" style={{ color: "var(--text-secondary)" }}>
                                {fig.arabicName}
                              </span>
                            </div>
                          )}
                        </div>
                        <span className="flex shrink-0 items-center gap-1 text-[10px]">
                          {bookmarks.has(fig.slug) && <span style={{ color: "var(--accent-primary)" }}>★</span>}
                          {readSlugs.has(fig.slug) && <span style={{ color: "var(--domain-scholars)" }}>✓</span>}
                        </span>
                      </div>
                      <div className="font-mono-tabular mt-1 text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                        {formatFigureLifespan(fig, dualDate)}
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectFigure(fig.slug)}
                          className="min-h-[32px] flex-1 rounded border px-2 text-[11px] font-medium"
                          style={{
                            borderColor: "var(--accent-primary)",
                            backgroundColor: "var(--accent-soft)",
                            color: "var(--accent-primary)",
                          }}
                        >
                          Read biography
                        </button>
                        <button
                          type="button"
                          onClick={() => onTraceLineage(fig.slug)}
                          className="min-h-[32px] rounded border px-2 text-[11px] font-medium"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          Lineage
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul className="space-y-1.5">
                {clusters.map((cluster) => (
                  <li key={cluster.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClusterId(cluster.id);
                        if (cluster.figures.length === 1 && cluster.figures[0]) {
                          onChangeFocus(cluster.figures[0].slug);
                        }
                      }}
                      className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded border px-3 py-1.5 text-left transition-colors hover:border-[var(--accent-primary)]"
                      style={{ backgroundColor: "var(--bg-canvas)", borderColor: "var(--border-subtle)" }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <DomainMarker domain={cluster.primaryDomain} size={11} />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                            {cluster.label}
                          </div>
                          <div className="font-mono-tabular truncate text-[10px]" style={{ color: "var(--text-muted)" }}>
                            {cluster.figures.slice(0, 2).map((f) => f.name).join(", ")}
                            {cluster.figures.length > 2 ? ` +${cluster.figures.length - 2}` : ""}
                          </div>
                        </div>
                      </div>
                      <span
                        className="font-mono-tabular shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-semibold"
                        style={{ backgroundColor: "var(--bg-elevated)", color: "var(--accent-primary)" }}
                      >
                        {cluster.figures.length}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
