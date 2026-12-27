import type { CompactFigureIndexEntry } from "../../scripts/schema.ts";
import { mapViewport, projectLatLng } from "../engine/world-map.ts";

export function mappedPerson(figure: CompactFigureIndexEntry) {
  if (!figure.coordinates) return null;
  const { lat, lng } = figure.coordinates;
  return { figure, ...projectLatLng(lat, lng) };
}

type Person = NonNullable<ReturnType<typeof mappedPerson>>;
export interface Connection {
  id: string;
  source: Person;
  target: Person;
}

export function connectionDistance({ source, target }: Connection) {
  return Math.hypot(target.x - source.x, target.y - source.y);
}

export function fitConnection({ source, target }: Connection, size: { w: number; h: number }) {
  const scale = Math.min(
    6,
    (size.w * 0.62) / Math.max(1, Math.abs(target.x - source.x)),
    (size.h * 0.36) / Math.max(1, Math.abs(target.y - source.y)),
  );
  return mapViewport((source.x + target.x) / 2, (source.y + target.y) / 2, size.w / scale, size.h / scale);
}

export function MapConnection({ connection, scale }: { connection: Connection; scale: number }) {
  const { source, target } = connection;
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const length = connectionDistance(connection) * scale;
  const x = (source.x + target.x) / 2;
  const y = (source.y + target.y) / 2;
  const lift = Math.min(110, length * 0.26) / scale;
  return (
    <g fill="var(--accent-primary)">
      <title>{`${source.figure.name} influenced ${target.figure.name}`}</title>
      {length > 32 && (
        <>
          <path
            d={`M${source.x} ${source.y} Q${x} ${y - lift} ${target.x} ${target.y}`}
            fill="none"
            stroke="currentColor"
            color="var(--accent-primary)"
            strokeWidth={2 / scale}
          />
          {/* At t=1/2 the quadratic tangent is parallel to the chord. */}
          <path
            transform={`translate(${x} ${y - lift / 2}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI}) scale(${1 / scale})`}
            d="M8 0 -6 -7 -3 0 -6 7Z"
          />
        </>
      )}
      {[source, target].map((person, i) => (
        <circle
          key={person.figure.slug}
          cx={person.x}
          cy={person.y}
          r={(i ? 5 : 7) / scale}
          fill={i ? "var(--accent-primary)" : "var(--bg-canvas)"}
          stroke={i ? "var(--bg-canvas)" : "var(--accent-primary)"}
          strokeWidth={2 / scale}
        />
      ))}
    </g>
  );
}
