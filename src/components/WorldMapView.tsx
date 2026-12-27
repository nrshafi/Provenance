import { useMemo, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
import { Icon } from "./AtlasArt.tsx";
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
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [size, setSize] = useState({ w: 960, h: 500 });
  const world = MAP_REGION_PRESETS[0]!;
  const [view, setView] = useState(world);
  const [routes, setRoutes] = useState(false);
  const [year, setYear] = useState<number | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  useLayoutEffect(() => {
    const svg = svgRef.current!;
    const measure = () => {
      if (svg.clientWidth && svg.clientHeight) setSize({ w: svg.clientWidth, h: svg.clientHeight });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);
  const scale = Math.min(size.w / view.width, size.h / view.height);
  const left = view.x + (view.width - size.w / scale) / 2;
  const top = view.y + (view.height - size.h / scale) / 2;
  const mapFigures = useMemo(
    () => (year === null ? figures : filterFiguresByMapYear(figures, year, 35)),
    [figures, year],
  );
  const { clusters, plottedCount, unplottedCount } = useMemo(
    () => clusterMapFigures(mapFigures, MAP_WIDTH / view.width, MAP_WIDTH, MAP_HEIGHT, 34 / scale),
    [mapFigures, view.width, scale],
  );
  const active = clusters.find((c) => c.figures.some((f) => f.slug === (focusSlug ?? group)));
  const focused = active ? focusSlug : null;
  const edges = useMemo(() => buildDirectedEdges(allFigures), [allFigures]);
  const arcs = useMemo(
    () =>
      routes ? buildMapInfluenceArcs(mapFigures, edges, focused, MAP_WIDTH, MAP_HEIGHT, 38, clusters) : [],
    [routes, mapFigures, edges, focused, clusters],
  );
  const visible = clusters.filter(
    (c) => c.x >= left && c.x <= left + size.w / scale && c.y >= top && c.y <= top + size.h / scale,
  );
  const matches = visible.filter((c) =>
    [c.label, ...c.figures.flatMap((f) => [f.name, f.region, f.arabicName])]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const highlight = visible.find((c) => c.id === hover) ?? visible.find((c) => c.id === active?.id);
  // Place captions only in free space; every other label remains available on hover or tap.
  const captions: { x: number; y: number; half: number; label: string; id: string }[] = [];
  if (size.w > 640)
    for (const c of visible) {
      if (c.label.length > 24) continue;
      const x = (c.x - left) * scale,
        half = c.label.length * 3.9 + 9;
      for (const offset of [34, -34]) {
        const y = (c.y - top) * scale + offset;
        if (x < half || x > size.w - half || y < 16 || y > size.h - 45) continue;
        if (
          visible.some(
            (other) =>
              Math.abs((other.x - left) * scale - x) < half + 21 &&
              Math.abs((other.y - top) * scale - y) < 31,
          )
        )
          continue;
        if (captions.some((other) => Math.abs(other.x - x) < other.half + half && Math.abs(other.y - y) < 24))
          continue;
        captions.push({ x, y, half, label: c.label, id: c.id });
        break;
      }
    }
  const clamp = (v: number, max: number) => (max <= 0 ? max / 2 : Math.min(max, Math.max(0, v)));
  function center(x: number, y: number, width: number, height: number) {
    setView({
      id: "custom",
      label: "Custom view",
      width,
      height,
      x: clamp(x - width / 2, MAP_WIDTH - width),
      y: clamp(y - height / 2, MAP_HEIGHT - height),
    });
  }
  function zoom(factor: number) {
    const next = Math.max(Math.min(size.w / MAP_WIDTH, size.h / MAP_HEIGHT), Math.min(14, scale * factor));
    center(
      highlight?.x ?? view.x + view.width / 2,
      highlight?.y ?? view.y + view.height / 2,
      size.w / next,
      size.h / next,
    );
  }
  function preset(id: string) {
    setView(MAP_REGION_PRESETS.find((p) => p.id === id) ?? world);
    setQuery("");
    setGroup(null);
    setHover(null);
    onChangeFocus(null);
  }
  function choose(c: MapCluster) {
    const hit =
      query.trim() &&
      c.figures.find((f) =>
        [f.name, f.arabicName, f.region].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
      );
    setGroup(c.figures[0]!.slug);
    onChangeFocus(hit ? hit.slug : c.figures.length === 1 ? c.figures[0]!.slug : null);
    if (window.matchMedia("(max-width:1023px)").matches) svgRef.current?.scrollIntoView({ block: "center" });
    setHover(null);
  }
  function pan(e: ReactPointerEvent<SVGSVGElement>) {
    if (!drag.current) return;
    const { left, top, x, y } = drag.current;
    center(left + (x - e.clientX) / scale, top + (y - e.clientY) / scale, size.w / scale, size.h / scale);
  }
  const zoomed = scale > Math.min(size.w / MAP_WIDTH, size.h / MAP_HEIGHT) + 0.001;
  return (
    <main className="atlas-map">
      <div className="explorer-bar">
        <h1>World map</h1>
        <select value={view.id} aria-label="Map region" onChange={(e) => preset(e.target.value)}>
          {view.id === "custom" && (
            <option disabled value="custom">
              Custom view
            </option>
          )}
          {MAP_REGION_PRESETS.map((p) => (
            <option value={p.id} key={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        <div className="switches">
          <button aria-pressed={routes} onClick={() => setRoutes(!routes)}>
            <Icon name="lineage" />
            Influence routes
          </button>
          <button aria-pressed={year !== null} onClick={() => setYear(year === null ? 1000 : null)}>
            <Icon name="timeline" />
            By year
          </button>
        </div>
      </div>
      {year !== null && (
        <label className="year-strip">
          {formatDualYear(year, dualDate)}{" "}
          <input
            type="range"
            aria-label="Map year"
            min={-650}
            max={2020}
            step={5}
            value={year}
            onChange={(e) => setYear(mapSliderValueToYear(Number(e.target.value)))}
          />
          Within 35 years
        </label>
      )}
      <div className="map-layout">
        <div className="map-sheet">
          <svg
            ref={svgRef}
            className="globe"
            role="group"
            aria-label="World locations"
            viewBox={`${left} ${top} ${size.w / scale} ${size.h / scale}`}
            style={{ touchAction: zoomed ? "none" : "pan-y", cursor: zoomed ? "grab" : "default" }}
            onPointerDown={(e) => {
              if (!zoomed || e.button !== 0 || (e.target as Element).closest("[data-marker]")) return;
              drag.current = {
                x: e.clientX,
                y: e.clientY,
                left: view.x + view.width / 2,
                top: view.y + view.height / 2,
              };
            }}
            onPointerMove={pan}
            onPointerUp={() => (drag.current = null)}
            onPointerLeave={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            <g
              stroke="var(--border-strong)"
              strokeWidth={0.65 / scale}
              opacity=".45"
              strokeDasharray={`${3 / scale} ${5 / scale}`}
            >
              {GRATICULE_LNGS.map((l) => {
                const { x } = projectLatLng(0, l);
                return <line key={l} x1={x} x2={x} y1={-500} y2={1000} />;
              })}
              {GRATICULE_LATS.map((l) => {
                const { y } = projectLatLng(l, 0);
                return <line key={l} x1={-500} x2={1700} y1={y} y2={y} />;
              })}
            </g>
            <g className="terrain" fillRule="evenodd" strokeWidth={0.75 / scale} strokeLinejoin="round">
              {WORLD_LANDMASSES.map((l) => (
                <path key={l.id} d={l.d} />
              ))}
            </g>
            {size.w > 600 && !zoomed && (
              <g className="oceans" textAnchor="middle" fontSize={12 / scale}>
                <text x="424" y="315">
                  Atlantic
                </text>
                <text x="844" y="432">
                  Indian Ocean
                </text>
                <text x="127" y="356">
                  Pacific
                </text>
              </g>
            )}
            <g
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth={(focused ? 1.65 : 1) / scale}
              opacity={focused ? 0.92 : 0.48}
            >
              {arcs.map((arc) => (
                <path key={arc.id} d={arc.d} className="route-line" pathLength="1" />
              ))}
            </g>
            {visible.map((c) => {
              const count = c.figures.length;
              const hot = highlight === c;
              const r = count > 1 ? Math.min(15, 10 + Math.log2(count) * 1.6) : 6;
              return (
                <g
                  key={c.id}
                  data-marker="true"
                  role="button"
                  aria-label={`${c.label}, ${count} figures`}
                  aria-pressed={active === c}
                  tabIndex={0}
                  transform={`translate(${c.x} ${c.y}) scale(${1 / scale})`}
                  style={{ color: hot ? "var(--accent-primary)" : DOMAIN_META[c.primaryDomain].cssVar }}
                  onMouseEnter={() => setHover(c.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(c.id)}
                  onBlur={() => setHover(null)}
                  onClick={() => choose(c)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      choose(c);
                    }
                  }}
                >
                  <circle r={Math.max(r + 3, 17)} fill="transparent" />
                  <circle className="pin-halo" r={r + 4} fill="currentColor" opacity={hot ? 0.4 : 0.16} />
                  <circle
                    r={r}
                    fill={count > 1 && !hot ? "var(--bg-canvas)" : "currentColor"}
                    stroke={count > 1 ? "currentColor" : "var(--bg-canvas)"}
                    strokeWidth="1.8"
                  />
                  {count > 1 && (
                    <text
                      y="4"
                      fontSize="12"
                      fontWeight="700"
                      textAnchor="middle"
                      fill={hot ? "var(--bg-canvas)" : "var(--text-primary)"}
                    >
                      {count}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          {captions.map(
            (c) =>
              highlight?.id !== c.id && (
                <span className="map-caption" key={c.id} style={{ left: c.x, top: c.y }}>
                  {c.label}
                </span>
              ),
          )}
          {highlight && (
            <div
              className="map-callout"
              style={{
                left: Math.max(97, Math.min(size.w - 97, (highlight.x - left) * scale)),
                top: (highlight.y - top) * scale,
                transform:
                  (highlight.y - top) * scale < 65
                    ? "translate(-50%,24px)"
                    : "translate(-50%,calc(-100% - 24px))",
              }}
            >
              {highlight.label}
            </div>
          )}
          <div className="map-zoom">
            <button aria-label="Zoom in" onClick={() => zoom(1.6)}>
              <Icon name="plus" />
            </button>
            <button aria-label="Zoom out" disabled={!zoomed} onClick={() => zoom(1 / 1.6)}>
              <Icon name="minus" />
            </button>
            <button aria-label="Reset world map" title="Reset world map" onClick={() => preset("global")}>
              <Icon name="reset" />
            </button>
          </div>
          <div className="map-note">
            {plottedCount} mapped{unplottedCount > 0 ? ` · ${unplottedCount} without locations` : ""}
          </div>
        </div>
        <aside className="places" aria-label="Location roster">
          {active ? (
            <>
              <div className="place-head">
                <button
                  onClick={() => {
                    onChangeFocus(null);
                    setGroup(null);
                    setHover(null);
                  }}
                >
                  <Icon name="back" size={16} /> All locations
                </button>
                <h2>{active.label}</h2>
                <p>
                  {active.figures.length} {active.figures.length === 1 ? "figure" : "figures"} ·{" "}
                  {active.lat.toFixed(1)}°, {active.lng.toFixed(1)}°
                </p>
                {focused && routes && (
                  <p>
                    {arcs.length ? `${arcs.length} routes from or to` : "No visible routes for"}{" "}
                    {active.figures.find((f) => f.slug === focused)?.name}
                  </p>
                )}
                {active.figures.length > 1 && scale < 14 && (
                  <button onClick={() => zoom(2)}>Zoom into this area</button>
                )}
              </div>
              <div className="place-list" key={active.id}>
                {[...active.figures]
                  .sort((a, b) => Number(b.slug === focused) - Number(a.slug === focused))
                  .map((f) => (
                    <article key={f.slug} className={focused === f.slug ? "current-place" : ""}>
                      <button className="person-link" onClick={() => onSelectFigure(f.slug)}>
                        <DomainMarker domain={f.domain} size={13} />
                        <span>
                          {f.name}
                          {f.arabicName && (
                            <span className="font-arabic" dir="rtl" lang="ar">
                              {f.arabicName}
                            </span>
                          )}
                          <small>
                            {f.region}
                            <br />
                            {formatFigureLifespan(f, dualDate)} {bookmarks.has(f.slug) && " · Saved"}
                            {readSlugs.has(f.slug) && " · Read"}
                          </small>
                        </span>
                      </button>
                      <div>
                        <button onClick={() => onSelectFigure(f.slug)}>Biography</button>
                        <button onClick={() => onTraceLineage(f.slug)}>Lineage</button>
                        {active.figures.length > 1 && (
                          <button
                            aria-pressed={routes && focused === f.slug}
                            onClick={() => {
                              onChangeFocus(f.slug === focused && routes ? null : f.slug);
                              setRoutes(true);
                            }}
                          >
                            Routes
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
              </div>
            </>
          ) : (
            <>
              <div className="place-head">
                <h2>
                  Locations <small>{visible.length}</small>
                </h2>
                <label>
                  <Icon name="search" size={16} />
                  <input
                    type="search"
                    aria-label="Find a visible location"
                    placeholder="Find a place or person"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              </div>
              <div className="place-list">
                {matches.map((c) => (
                  <button
                    key={c.id}
                    className="place-row"
                    data-hot={highlight === c}
                    onMouseEnter={() => setHover(c.id)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(c.id)}
                    onBlur={() => setHover(null)}
                    onClick={() => choose(c)}
                  >
                    <DomainMarker domain={c.primaryDomain} size={13} />
                    <span>
                      {c.label}
                      <small>
                        {c.figures
                          .slice(0, 2)
                          .map((f) => f.name)
                          .join(", ")}
                        {c.figures.length > 2 ? ` +${c.figures.length - 2}` : ""}
                      </small>
                    </span>
                    <b>{c.figures.length}</b>
                  </button>
                ))}
                {!matches.length && (
                  <div className="place-head">
                    <p>No matching locations in view.</p>
                    <button
                      onClick={() => {
                        setQuery("");
                        preset("global");
                        setYear(null);
                        onResetFilters();
                      }}
                    >
                      Clear filters and reset map
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
