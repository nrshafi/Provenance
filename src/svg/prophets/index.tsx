import type { ProphetMedallionId } from "../../../scripts/schema.ts";

interface ProphetCalligraphySpec {
  arabic: string;
  latin: string;
  ringVariant: 0 | 1 | 2 | 3 | 4;
  tickCount: number;
  fontScale: number;
}

/**
 * Hand-crafted calligraphic seal specifications for all 25 Quranic Prophets.
 * Zero portraits or human silhouettes: purely geometric rings and Arabic calligraphy.
 */
export const PROPHET_MEDALLIONS: Record<ProphetMedallionId, ProphetCalligraphySpec> = {
  adam: { arabic: "آدَم", latin: "Adam", ringVariant: 0, tickCount: 12, fontScale: 0.44 },
  idris: { arabic: "إدريس", latin: "Idris", ringVariant: 1, tickCount: 8, fontScale: 0.36 },
  nuh: { arabic: "نُوح", latin: "Nuh", ringVariant: 2, tickCount: 12, fontScale: 0.44 },
  hud: { arabic: "هُود", latin: "Hud", ringVariant: 3, tickCount: 8, fontScale: 0.42 },
  salih: { arabic: "صالح", latin: "Salih", ringVariant: 4, tickCount: 16, fontScale: 0.36 },
  ibrahim: { arabic: "إبراهيم", latin: "Ibrahim", ringVariant: 0, tickCount: 16, fontScale: 0.29 },
  lut: { arabic: "لُوط", latin: "Lut", ringVariant: 1, tickCount: 8, fontScale: 0.42 },
  ismail: { arabic: "إسماعيل", latin: "Ismail", ringVariant: 2, tickCount: 12, fontScale: 0.28 },
  ishaq: { arabic: "إسحاق", latin: "Ishaq", ringVariant: 3, tickCount: 12, fontScale: 0.31 },
  yaqub: { arabic: "يعقوب", latin: "Yaqub", ringVariant: 4, tickCount: 16, fontScale: 0.33 },
  yusuf: { arabic: "يُوسُف", latin: "Yusuf", ringVariant: 0, tickCount: 12, fontScale: 0.36 },
  ayyub: { arabic: "أيّوب", latin: "Ayyub", ringVariant: 1, tickCount: 8, fontScale: 0.35 },
  shuayb: { arabic: "شعيب", latin: "Shuayb", ringVariant: 2, tickCount: 16, fontScale: 0.35 },
  musa: { arabic: "مُوسى", latin: "Musa", ringVariant: 0, tickCount: 16, fontScale: 0.37 },
  harun: { arabic: "هارون", latin: "Harun", ringVariant: 3, tickCount: 12, fontScale: 0.33 },
  "dhul-kifl": { arabic: "ذو الكفل", latin: "Dhul-Kifl", ringVariant: 4, tickCount: 12, fontScale: 0.25 },
  dawud: { arabic: "داوُد", latin: "Dawud", ringVariant: 1, tickCount: 12, fontScale: 0.37 },
  sulayman: { arabic: "سُليمان", latin: "Sulayman", ringVariant: 2, tickCount: 16, fontScale: 0.29 },
  ilyas: { arabic: "إلياس", latin: "Ilyas", ringVariant: 3, tickCount: 8, fontScale: 0.34 },
  "al-yasa": { arabic: "اليسَع", latin: "Al-Yasa", ringVariant: 4, tickCount: 12, fontScale: 0.32 },
  yunus: { arabic: "يُونُس", latin: "Yunus", ringVariant: 0, tickCount: 12, fontScale: 0.36 },
  zakariyya: { arabic: "زَكريّا", latin: "Zakariyya", ringVariant: 1, tickCount: 16, fontScale: 0.31 },
  yahya: { arabic: "يحيى", latin: "Yahya", ringVariant: 2, tickCount: 12, fontScale: 0.36 },
  isa: { arabic: "عيسى", latin: "Isa", ringVariant: 0, tickCount: 16, fontScale: 0.38 },
  muhammad: { arabic: "مُحَمَّد", latin: "Muhammad", ringVariant: 0, tickCount: 24, fontScale: 0.35 },
};

function escapeXml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildRingPolygonPoints(radius: number, sides: number, rotationDeg: number): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = ((Math.PI * 2) / sides) * i + (rotationDeg * Math.PI) / 180;
    pts.push(`${(Math.cos(a) * radius).toFixed(2)},${(Math.sin(a) * radius).toFixed(2)}`);
  }
  return pts.join(" ");
}

/** Pure SVG markup string for embedding Prophet calligraphic medallions into standalone study card SVGs. */
export function renderProphetMedallionMarkup(
  medallionId: ProphetMedallionId,
  cx: number,
  cy: number,
  r: number,
  accentColor: string,
  bgColor: string,
  inkColor: string
): string {
  const spec = PROPHET_MEDALLIONS[medallionId];
  const isFinal = medallionId === "muhammad";
  const ticks: string[] = [];
  for (let i = 0; i < spec.tickCount; i += 1) {
    const angle = (Math.PI * 2 * i) / spec.tickCount;
    const inner = r * (i % 2 === 0 ? 0.87 : 0.9);
    const outer = r * 0.95;
    ticks.push(
      `<line x1="${(Math.cos(angle) * inner).toFixed(2)}" y1="${(Math.sin(angle) * inner).toFixed(2)}" x2="${(Math.cos(angle) * outer).toFixed(2)}" y2="${(Math.sin(angle) * outer).toFixed(2)}" stroke="${accentColor}" stroke-width="${(r * 0.025).toFixed(2)}" stroke-opacity="0.7"/>`
    );
  }

  let geometry = "";
  if (spec.ringVariant === 0) {
    const sq = r * 1.18;
    geometry = `
      <rect x="${(-sq / 2).toFixed(2)}" y="${(-sq / 2).toFixed(2)}" width="${sq.toFixed(2)}" height="${sq.toFixed(2)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.03).toFixed(2)}" stroke-opacity="${isFinal ? "0.75" : "0.42"}"/>
      <rect x="${(-sq / 2).toFixed(2)}" y="${(-sq / 2).toFixed(2)}" width="${sq.toFixed(2)}" height="${sq.toFixed(2)}" transform="rotate(45)" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.03).toFixed(2)}" stroke-opacity="${isFinal ? "0.75" : "0.42"}"/>
    `;
  } else if (spec.ringVariant === 1) {
    geometry = `<polygon points="${buildRingPolygonPoints(r * 0.84, 8, 22.5)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.03).toFixed(2)}" stroke-opacity="0.48"/>`;
  } else if (spec.ringVariant === 2) {
    geometry = `
      <polygon points="${buildRingPolygonPoints(r * 0.82, 6, -90)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.028).toFixed(2)}" stroke-opacity="0.45"/>
      <polygon points="${buildRingPolygonPoints(r * 0.82, 6, -60)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.028).toFixed(2)}" stroke-opacity="0.32"/>
    `;
  } else if (spec.ringVariant === 3) {
    geometry = `<polygon points="${buildRingPolygonPoints(r * 0.83, 12, -90)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.03).toFixed(2)}" stroke-opacity="0.48"/>`;
  } else {
    geometry = `<circle cx="0" cy="0" r="${(r * 0.8).toFixed(2)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.03).toFixed(2)}" stroke-dasharray="${(r * 0.14).toFixed(2)} ${(r * 0.08).toFixed(2)}" stroke-opacity="0.58"/>`;
  }

  return `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)})">
    <circle cx="0" cy="0" r="${r.toFixed(2)}" fill="${bgColor}" stroke="${accentColor}" stroke-width="${(r * (isFinal ? 0.065 : 0.045)).toFixed(2)}"/>
    <circle cx="0" cy="0" r="${(r * 0.72).toFixed(2)}" fill="${accentColor}" fill-opacity="${isFinal ? "0.14" : "0.08"}" stroke="${accentColor}" stroke-width="${(r * 0.022).toFixed(2)}" stroke-opacity="0.45"/>
    ${geometry}
    ${ticks.join("")}
    <circle cx="0" cy="${(-r * 0.69).toFixed(2)}" r="${(r * 0.042).toFixed(2)}" fill="${accentColor}"/>
    <circle cx="0" cy="${(r * 0.69).toFixed(2)}" r="${(r * 0.042).toFixed(2)}" fill="${accentColor}"/>
    <text x="0" y="${(r * 0.11).toFixed(2)}" text-anchor="middle" direction="rtl" xml:lang="ar" fill="${inkColor}" font-family="'Amiri', 'Traditional Arabic', serif" font-weight="700" font-size="${(r * spec.fontScale * 2.0).toFixed(2)}">${escapeXml(spec.arabic)}</text>
  </g>`;
}

export function ProphetMedallion({
  medallionId,
  size = 64,
  className = "",
}: {
  medallionId: ProphetMedallionId;
  size?: number;
  className?: string;
}) {
  const spec = PROPHET_MEDALLIONS[medallionId];
  const isFinal = medallionId === "muhammad";
  const r = 46;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      role="img"
      aria-label={`Calligraphic medallion for Prophet ${spec.latin}`}
      className={className}
      style={{ flexShrink: 0 }}
    >
      <circle
        cx="0"
        cy="0"
        r={r}
        fill="var(--bg-elevated)"
        stroke="var(--domain-prophets)"
        strokeWidth={isFinal ? 3 : 2}
      />
      <circle
        cx="0"
        cy="0"
        r={r * 0.72}
        fill="var(--domain-prophets)"
        fillOpacity={isFinal ? 0.14 : 0.08}
        stroke="var(--domain-prophets)"
        strokeWidth="1"
        strokeOpacity="0.48"
      />
      {spec.ringVariant === 0 && (
        <g stroke="var(--domain-prophets)" strokeWidth="1.2" fill="none" strokeOpacity={isFinal ? 0.78 : 0.44}>
          <rect x="-27.2" y="-27.2" width="54.4" height="54.4" />
          <rect x="-27.2" y="-27.2" width="54.4" height="54.4" transform="rotate(45)" />
        </g>
      )}
      {spec.ringVariant === 1 && (
        <polygon
          points={buildRingPolygonPoints(38.5, 8, 22.5)}
          fill="none"
          stroke="var(--domain-prophets)"
          strokeWidth="1.3"
          strokeOpacity="0.5"
        />
      )}
      {spec.ringVariant === 2 && (
        <g fill="none" stroke="var(--domain-prophets)" strokeWidth="1.2">
          <polygon points={buildRingPolygonPoints(37.5, 6, -90)} strokeOpacity="0.48" />
          <polygon points={buildRingPolygonPoints(37.5, 6, -60)} strokeOpacity="0.3" />
        </g>
      )}
      {spec.ringVariant === 3 && (
        <polygon
          points={buildRingPolygonPoints(38.2, 12, -90)}
          fill="none"
          stroke="var(--domain-prophets)"
          strokeWidth="1.3"
          strokeOpacity="0.48"
        />
      )}
      {spec.ringVariant === 4 && (
        <circle
          cx="0"
          cy="0"
          r="36.5"
          fill="none"
          stroke="var(--domain-prophets)"
          strokeWidth="1.4"
          strokeDasharray="6 4"
          strokeOpacity="0.58"
        />
      )}
      {Array.from({ length: spec.tickCount }).map((_, idx) => {
        const angle = (Math.PI * 2 * idx) / spec.tickCount;
        const inner = idx % 2 === 0 ? 40 : 41.5;
        const outer = 44;
        return (
          <line
            key={idx}
            x1={Math.cos(angle) * inner}
            y1={Math.sin(angle) * inner}
            x2={Math.cos(angle) * outer}
            y2={Math.sin(angle) * outer}
            stroke="var(--domain-prophets)"
            strokeWidth="1"
            strokeOpacity="0.65"
          />
        );
      })}
      <circle cx="0" cy="-32" r="1.8" fill="var(--domain-prophets)" />
      <circle cx="0" cy="32" r="1.8" fill="var(--domain-prophets)" />
      <text
        x="0"
        y="6"
        textAnchor="middle"
        direction="rtl"
        lang="ar"
        fill="var(--text-primary)"
        style={{
          fontFamily: "var(--font-arabic)",
          fontWeight: 700,
          fontSize: `${Math.round(spec.fontScale * 90)}px`,
        }}
      >
        {spec.arabic}
      </text>
    </svg>
  );
}
