import type { Connection, Person } from "../engine/map-network.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";

export function MapConnection({
  connection,
  scale,
  color = "var(--accent-primary)",
  lit = false,
  muted = false,
  onHover,
  onChoose,
}: {
  connection: Connection;
  scale: number;
  color?: string;
  lit?: boolean;
  muted?: boolean;
  onHover?: (id: string) => void;
  onChoose?: () => void;
}) {
  const { source, target } = connection;
  const dx = target.x - source.x,
    dy = target.y - source.y;
  const length = Math.hypot(dx, dy) * scale;
  const x = (source.x + target.x) / 2,
    y = (source.y + target.y) / 2;
  const lift = Math.min(132, length * 0.37) / scale;
  const d = `M${source.x} ${source.y} Q${x} ${y - lift} ${target.x} ${target.y}`;
  return (
    <g
      color={color}
      opacity={muted ? 0.07 : lit ? 1 : 0.53}
      fill="none"
      stroke="currentColor"
      onMouseEnter={() => onHover?.(connection.id)}
      onMouseLeave={() => onHover?.("")}
      onClick={onChoose}
    >
      <title>{`${source.figure.name} influenced ${target.figure.name}`}</title>
      {length > 1 && (
        <>
          <path d={d} strokeWidth={(lit ? 2 : 1.1) / scale} />
          {length > 26 && (
            <path
              transform={`translate(${x} ${y - lift / 2}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI}) scale(${(lit ? 1 : 0.65) / scale})`}
              fill="currentColor"
              stroke="none"
              d="M6 0 -5 -4 -3 0 -5 4Z"
            />
          )}
          {!muted && (lit || length > 150) && (
            <path className="network-pulse" pathLength="1" d={d} strokeWidth={2.4 / scale} />
          )}
          {!muted && (
            <path d={d} stroke="transparent" strokeWidth={9 / scale} style={{ cursor: "pointer" }} />
          )}
        </>
      )}
    </g>
  );
}

const hubs: [number, number, string][] = [
  [33.3, 44.4, "Baghdad"],
  [31.2, 29.9, "Alexandria"],
  [24.5, 39.6, "Madinah"],
  [51.5, -0.1, "London"],
  [37.9, -4.8, "Córdoba"],
  [38, 23.7, "Athens"],
  [39.8, 64.5, "Bukhara"],
  [30, 31.2, "Cairo"],
  [33.5, 36.3, "Damascus"],
  [25.6, 85.1, "Patna"],
  [40.4, -74.7, "Princeton"],
  [41.9, 12.5, "Rome"],
  [48.9, 2.4, "Paris"],
  [32.1, 118.8, "Nanjing"],
  [28.6, 77.2, "Delhi"],
  [41, 29, "Istanbul"],
  [52.2, 0.1, "Cambridge"],
  [21.4, 39.8, "Makkah"],
  [34.3, 108.9, "Chang’an"],
];

export function NetworkPins({
  pins,
  scale,
  left,
  top,
  size,
  selected,
  related,
  hover,
  onHover,
  onSelect,
}: {
  pins: Map<string, Person>;
  scale: number;
  left: number;
  top: number;
  size: { w: number; h: number };
  selected?: string;
  related: Set<string>;
  hover: string | null;
  onHover: (slug: string | null) => void;
  onSelect: (slug: string) => void;
}) {
  const points = [...pins.values()]
    .map((p) => ({ ...p, x: (p.x - left) * scale, y: (p.y - top) * scale }))
    .filter((p) => p.x >= 0 && p.x <= size.w && p.y >= 0 && p.y <= size.h);
  const labels: { x: number; y: number; text: string; half: number; px: number; py: number }[] = [];
  const rank = (p: Person) =>
    p.figure.slug === hover ? 3 : p.figure.slug === selected ? 2 : related.has(p.figure.slug) ? 1 : 0;
  for (const p of [...points].sort((a, b) => rank(b) - rank(a))) {
    const { lat, lng } = p.figure.coordinates!;
    const hub = hubs.find(([a, b]) => Math.abs(a - lat) < 0.18 && Math.abs(b - lng) < 0.18)?.[2];
    const text = rank(p) || scale > 2.6 ? p.figure.name : hub;
    if (!text || labels.some((l) => l.text === text)) continue;
    const half = text.length * 3.6 + 7;
    for (const dy of [-21, 21, -40, 40, -60, 60, -80, 80]) {
      const x = Math.max(half + 4, Math.min(size.w - half - 4, p.x)),
        y = p.y + dy;
      if (
        y < 18 ||
        y > size.h - 48 ||
        labels.some((l) => Math.abs(l.x - x) < l.half + half + 4 && Math.abs(l.y - y) < 22)
      )
        continue;
      if (points.some((q) => Math.abs(q.x - x) < half + 4 && Math.abs(q.y - y) < 14)) continue;
      labels.push({ x, y, text, half, px: p.x, py: p.y });
      break;
    }
  }
  return (
    <g transform={`translate(${left} ${top}) scale(${1 / scale})`}>
      {labels.map((l) => (
        <g key={l.text} pointerEvents="none">
          <line x1={l.px} y1={l.py} x2={l.x} y2={l.y} stroke="var(--text-muted)" opacity=".65" />
          <rect
            x={l.x - l.half}
            y={l.y - 10}
            width={l.half * 2}
            height={20}
            rx={4}
            fill="var(--bg-canvas)"
            opacity=".92"
          />
          <text
            x={l.x}
            y={l.y + 4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="var(--text-primary)"
          >
            {l.text}
          </text>
        </g>
      ))}
      {points.map((p) => {
        const { slug, name, domain } = p.figure;
        const hot = rank(p) > 0;
        return (
          <g
            key={slug}
            transform={`translate(${p.x} ${p.y})`}
            role="button"
            tabIndex={0}
            data-marker="true"
            aria-label={name}
            aria-pressed={selected === slug}
            color={DOMAIN_META[domain].cssVar}
            opacity={!hot && related.size ? 0.36 : 1}
            onMouseEnter={() => onHover(slug)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(slug)}
            onBlur={() => onHover(null)}
            onClick={() => onSelect(slug)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(slug);
              }
            }}
          >
            <title>{name}</title>
            <circle className="pin-halo" r={hot ? 10 : 6} fill="currentColor" opacity={hot ? 0.32 : 0.18} />
            <circle r={hot ? 7 : 4.5} fill="var(--bg-canvas)" />
            <g transform={hot ? "translate(-7 -7)" : "translate(-5 -5)"} pointerEvents="none">
              <DomainMarker domain={domain} size={hot ? 14 : 10} />
            </g>
            {slug === selected && <circle r="8" stroke="var(--text-primary)" fill="none" />}
          </g>
        );
      })}
    </g>
  );
}
