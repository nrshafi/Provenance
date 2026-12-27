import { useMemo, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { CompactFigureIndexEntry } from "../../scripts/schema.ts";
import { buildDirectedEdges } from "../engine/lineage-graph.ts";
import { formatDualYear, formatFigureLifespan } from "../engine/timeline-math.ts";
import {
  mapViewport,
  zoomMapAt,
  type MapRegionPreset,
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
import { MapConnection, NetworkPins } from "./MapConnection.tsx";
import { mapNetwork, fitNetwork, journeyLayers, spreadPins } from "../engine/map-network.ts";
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
  const [camera, setView] = useState<MapRegionPreset | null>(null);
  const [mode, setMode] = useState<"Influence" | "Explore" | "Journey">("Influence");
  const routes = mode !== "Explore";
  const journey = mode === "Journey";
  const [step, setStep] = useState(1);
  const [pairId, setPairId] = useState("");
  const [edgeHover, setEdgeHover] = useState("");
  const [year, setYear] = useState<number | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  function revealMap() {
    if (window.matchMedia("(max-width:1023px)").matches) svgRef.current?.scrollIntoView({ block: "center" });
  }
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
  const mapFigures = useMemo(
    () => (year === null ? figures : filterFiguresByMapYear(figures, year, 35)),
    [figures, year],
  );
  const edges = useMemo(() => buildDirectedEdges(allFigures), [allFigures]);
  const network = useMemo(() => mapNetwork(mapFigures, edges), [mapFigures, edges]);
  const { people, links, bySlug, degree } = network;
  const root =
    bySlug.get(focusSlug ?? "") ??
    (journey ? (bySlug.get("aristotle") ?? links[0]?.source ?? people[0]) : undefined);
  const selected = root?.figure.slug;
  const layers = useMemo(
    () => (journey && selected ? journeyLayers(selected, links) : []),
    [journey, selected, links],
  );
  const stage = Math.min(step, layers.length);
  const shown = journey ? layers.slice(0, stage).flat() : links;
  const current = journey
    ? (layers[stage - 1] ?? [])
    : links.filter((l) => l.source === root || l.target === root);
  const picked = shown.find((l) => l.id === pairId);
  const pair = shown.find((l) => l.id === edgeHover) ?? picked;
  const results = people.filter(({ figure: f }) =>
    [f.name, f.region, f.arabicName].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  const spotlight = root ?? bySlug.get(hover ?? "");
  const related = new Set<string>();
  if (spotlight) related.add(spotlight.figure.slug);
  const illuminated = new Set(
    shown.filter((l) =>
      pair
        ? l === pair
        : journey
          ? current.includes(l)
          : spotlight && (l.source === spotlight || l.target === spotlight),
    ),
  );
  for (const l of illuminated) {
    related.add(l.source.figure.slug);
    related.add(l.target.figure.slug);
  }
  const journeyPoints = new Set([...(root ? [root] : []), ...shown.flatMap((l) => [l.source, l.target])]);
  const fitPoints = journey
    ? [...journeyPoints]
    : root
      ? [root, ...current.flatMap((l) => [l.source, l.target])]
      : links.flatMap((l) => [l.source, l.target]);
  const view = camera ?? (routes && fitPoints.length ? fitNetwork(fitPoints, size) : world);
  const scale = Math.min(size.w / view.width, size.h / view.height);
  const pins = useMemo(() => spreadPins(routes ? people : [], scale), [people, scale, routes]);
  const left = view.x + (view.width - size.w / scale) / 2;
  const top = view.y + (view.height - size.h / scale) / 2;
  useLayoutEffect(() => {
    const svg = svgRef.current!;
    function wheel(event: WheelEvent) {
      if (event.ctrlKey || event.metaKey || drag.current || !event.cancelable) return;
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? 16
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? size.h
            : 1;
      const factor = Math.exp(Math.max(-0.45, Math.min(0.45, -event.deltaY * unit * 0.0025)));
      const rect = svg.getBoundingClientRect();
      const next = zoomMapAt(view, size, event.clientX - rect.left, event.clientY - rect.top, factor);
      if (next === view) return;
      event.preventDefault();
      setView(next);
    }
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => svg.removeEventListener("wheel", wheel);
  }, [size, view, setView]);
  const { clusters, plottedCount, unplottedCount } = useMemo(
    () => clusterMapFigures(routes ? [] : mapFigures, MAP_WIDTH / view.width, MAP_WIDTH, MAP_HEIGHT, 34 / scale),
    [mapFigures, view.width, scale, routes],
  );
  const active = clusters.find((c) => c.figures.some((f) => f.slug === (focusSlug ?? group)));
  const focused = active ? focusSlug : null;
  const visible = clusters.filter(
    (c) => c.x >= left && c.x <= left + size.w / scale && c.y >= top && c.y <= top + size.h / scale,
  );
  const matches = visible.filter((c) =>
    [c.label, ...c.figures.flatMap((f) => [f.name, f.region, f.arabicName])]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const highlight = routes
    ? undefined
    : (visible.find((c) => c.id === hover) ?? visible.find((c) => c.id === active?.id));
  // Place captions only in free space; every other label remains available on hover or tap.
  const captions: { x: number; y: number; half: number; label: string; id: string }[] = [];
  if (!routes && size.w > 640)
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
  function center(x: number, y: number, width: number, height: number) {
    setView(mapViewport(x, y, width, height));
  }
  function fitView() {
    setView(null);
    setPairId("");
    setHover(null);
    setEdgeHover("");
  }
  function resetNetwork() {
    fitView();
    setStep(1);
    setQuery("");
    setGroup(null);
  }
  function selectPerson(slug: string | null) {
    resetNetwork();
    onChangeFocus(slug);
    revealMap();
  }
  function openLink(id: string) {
    const item = shown.find((l) => l.id === id);
    if (!item) return;
    setPairId(id);
    setEdgeHover("");
    setHover(null);
    setView(fitNetwork([item.source, item.target], size));
    revealMap();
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
    fitView();
    setView(MAP_REGION_PRESETS.find((p) => p.id === id) ?? world);
    setQuery("");
    setGroup(null);
    setHover(null);
    if (!routes) onChangeFocus(null);
  }
  function choose(c: MapCluster) {
    const hit =
      query.trim() &&
      c.figures.find((f) =>
        [f.name, f.arabicName, f.region].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
      );
    setGroup(c.figures[0]!.slug);
    onChangeFocus(hit ? hit.slug : c.figures.length === 1 ? c.figures[0]!.slug : null);
    revealMap();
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
        <select
          value={camera?.id ?? (routes ? "network" : "global")}
          aria-label="Map region"
          onChange={(e) => (e.target.value === "network" ? fitView() : preset(e.target.value))}
        >
          {routes && <option value="network">Fit network</option>}
          {camera?.id === "custom" && (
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
          {(["Influence", "Explore", "Journey"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                resetNetwork();
                setMode(m);
              }}
            >
              <Icon name={m === "Influence" ? "lineage" : m === "Explore" ? "map" : "paths"} size={16} />
              {m}
            </button>
          ))}
          <button
            aria-pressed={year !== null}
            onClick={() => {
              resetNetwork();
              setYear(year === null ? 1000 : null);
            }}
          >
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
            onChange={(e) => {
              resetNetwork();
              setYear(mapSliderValueToYear(Number(e.target.value)));
            }}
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
            {routes &&
              [...shown]
                .sort((a, b) => Number(illuminated.has(a)) - Number(illuminated.has(b)))
                .map((l) => {
                  if (Math.hypot(l.source.x - l.target.x, l.source.y - l.target.y) < 0.01) return null;
                  const lit = illuminated.has(l);
                  const color =
                    lit && !journey && l.target === spotlight
                      ? "var(--domain-scholars)"
                      : "var(--accent-primary)";
                  return (
                    <MapConnection
                      key={l.id}
                      scale={scale}
                      connection={{
                        ...l,
                        source: pins.get(l.source.figure.slug)!,
                        target: pins.get(l.target.figure.slug)!,
                      }}
                      color={color}
                      lit={lit}
                      muted={!lit && !!(pair || spotlight) && !journey}
                      onHover={setEdgeHover}
                      onChoose={() => openLink(l.id)}
                    />
                  );
                })}
            {routes && (
              <NetworkPins
                pins={
                  journey
                    ? new Map([...pins].filter(([, p]) => journeyPoints.has(bySlug.get(p.figure.slug)!)))
                    : pins
                }
                scale={scale}
                left={left}
                top={top}
                size={size}
                selected={selected}
                related={related}
                hover={hover}
                onHover={setHover}
                onSelect={selectPerson}
              />
            )}
            {!routes &&
              visible.map((c) => {
                const count = c.figures.length;
                const hot = highlight === c;
                const r = count > 1 ? 8 : 5;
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
                    {count > 1 && <circle r="4" fill={hot ? "var(--bg-canvas)" : "currentColor"} />}
                  </g>
                );
              })}
          </svg>
          {routes && (pair || (hover && bySlug.has(hover))) && (
            <div className="connection-summary" aria-live="polite">
              {pair ? (
                <>
                  <strong>{pair.source.figure.name}</strong> influenced{" "}
                  <strong>{pair.target.figure.name}</strong>
                  {pair.source.x === pair.target.x && pair.source.y === pair.target.y && (
                    <small>Same mapped location</small>
                  )}
                </>
              ) : (
                bySlug.get(hover!)?.figure.name
              )}
            </div>
          )}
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
              {highlight.label} ·{" "}
              {highlight.figures.length === 1
                ? highlight.figures[0]!.name
                : `${highlight.figures.length} figures`}
            </div>
          )}
          <div className="map-zoom">
            <button aria-label="Zoom in" disabled={scale >= 14} onClick={() => zoom(1.6)}>
              <Icon name="plus" />
            </button>
            <button aria-label="Zoom out" disabled={!zoomed} onClick={() => zoom(1 / 1.6)}>
              <Icon name="minus" />
            </button>
            <button
              aria-label={routes ? "Fit network" : "Reset world map"}
              title={routes ? "Fit network" : "Reset world map"}
              onClick={() => (routes ? fitView() : preset("global"))}
            >
              <Icon name="reset" />
            </button>
          </div>
          <div className="map-note">
            {routes ? (
              spotlight && !journey ? (
                <>
                  <b>Incoming</b> · <strong>Outgoing</strong>
                </>
              ) : (
                "Arrows show influence, not travel"
              )
            ) : (
              "Select a place"
            )}
            <span> · Scroll to zoom</span>
          </div>
        </div>
        <aside className="places" aria-label={routes ? "Influence connections" : "Location roster"}>
          {routes ? (
            <>
              <div className="place-head network-head">
                {!people.length ? (
                  <>
                    <p>No mapped figures match these filters.</p>
                    <button
                      onClick={() => {
                        resetNetwork();
                        setYear(null);
                        onResetFilters();
                      }}
                    >
                      Clear filters and reset map
                    </button>
                  </>
                ) : (
                  <>
                    {root && !journey && (
                      <button onClick={() => selectPerson(null)}>
                        <Icon name="back" size={16} /> All figures
                      </button>
                    )}
                    <h2>{journey ? "Influence journey" : (root?.figure.name ?? "Influence network")}</h2>
                    {journey && (
                      <select
                        aria-label="Start journey with"
                        value={selected}
                        onChange={(e) => selectPerson(e.target.value)}
                      >
                        {[...people]
                          .sort((a, b) => a.figure.name.localeCompare(b.figure.name))
                          .map((p) => (
                            <option key={p.figure.slug} value={p.figure.slug}>
                              {p.figure.name}
                            </option>
                          ))}
                      </select>
                    )}
                    {root ? (
                      <>
                        <p>
                          {root.figure.region} · {formatFigureLifespan(root.figure, dualDate)}
                        </p>
                        <div className="network-actions">
                          <button onClick={() => onSelectFigure(root.figure.slug)}>Biography</button>
                          <button onClick={() => onTraceLineage(root.figure.slug)}>Lineage</button>
                          {!journey && current.some(l => l.source === root) && (
                            <button onClick={() => { resetNetwork(); setMode("Journey"); revealMap(); }}>Start journey</button>
                          )}
                        </div>
                        {journey && stage > 0 && (
                          <div className="journey-step">
                            <button
                              disabled={stage <= 1}
                              onClick={() => {
                                resetNetwork();
                                setStep(stage - 1);
                                revealMap();
                              }}
                            >
                              Previous
                            </button>
                            <span>
                              Step {stage} of {layers.length}
                            </span>
                            <button
                              disabled={stage >= layers.length}
                              onClick={() => {
                                resetNetwork();
                                setStep(stage + 1);
                                revealMap();
                              }}
                            >
                              Next
                            </button>
                          </div>
                        )}
                        <p>
                          {!current.length
                            ? "No mapped links for this selection."
                            : journey
                              ? "Each step follows one more documented link."
                              : "Select a link to see it on the map."}
                        </p>
                      </>
                    ) : (
                      <>
                        <p>
                          {people.length} mapped figures · {links.length} recorded links
                        </p>
                        <p>Select a figure to trace their connections.</p>
                        <label>
                          <Icon name="search" size={16} />
                          <input
                            type="search"
                            aria-label="Find a figure"
                            placeholder="Find a figure or region"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                          />
                        </label>
                      </>
                    )}
                  </>
                )}
              </div>
              <div className="place-list" key={`${mode}:${selected}:${stage}:${pairId}`}>
                {picked && (
                  <article className="current-place">
                    <button className="person-link" onClick={() => selectPerson(picked.source.figure.slug)}>
                      {picked.source.figure.name}
                    </button>
                    <small>influenced</small>
                    <button className="person-link" onClick={() => selectPerson(picked.target.figure.slug)}>
                      {picked.target.figure.name}
                    </button>
                    <button
                      className="return-network"
                      onClick={() => {
                        setPairId("");
                        setView(null);
                      }}
                    >
                      Back to network
                    </button>
                  </article>
                )}
                {!root && people.length > 0 && !results.length && (
                  <div className="place-head">
                    <p>No figures found.</p>
                    <button onClick={() => setQuery("")}>Clear search</button>
                  </div>
                )}
                {root
                  ? current.map((item) => (
                      <button
                        key={item.id}
                        className="connection-row"
                        aria-pressed={pair === item}
                        onMouseEnter={() => setEdgeHover(item.id)}
                        onMouseLeave={() => setEdgeHover("")}
                        onFocus={() => setEdgeHover(item.id)}
                        onBlur={() => setEdgeHover("")}
                        onClick={() => openLink(item.id)}
                      >
                        {item.source.figure.name}
                        <small style={{ color: item.target === root ? "var(--domain-scholars)" : undefined }}>
                          influenced
                        </small>
                        {item.target.figure.name}
                      </button>
                    ))
                  : results.map(({ figure: f }) => (
                      <button
                        key={f.slug}
                        className="place-row"
                        data-hot={hover === f.slug}
                        onMouseEnter={() => setHover(f.slug)}
                        onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover(f.slug)}
                        onBlur={() => setHover(null)}
                        onClick={() => selectPerson(f.slug)}
                      >
                        <DomainMarker domain={f.domain} size={15} />
                        <span>
                          {f.name}
                          <small>
                            {f.region} · {degree.get(f.slug) ?? 0} links
                          </small>
                        </span>
                        <Icon name="down" size={14} />
                      </button>
                    ))}
              </div>
            </>
          ) : active ? (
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
                        <button
                          onClick={() => {
                            onChangeFocus(f.slug);
                            resetNetwork();
                            setMode("Influence");
                            revealMap();
                          }}
                        >
                          Connections
                        </button>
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
                <p>
                  {plottedCount} mapped{unplottedCount > 0 ? ` · ${unplottedCount} without locations` : ""}
                </p>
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
