import { createElement } from "react";
import type { DomainId } from "../../scripts/schema.ts";
import { DOMAIN_META } from "./domain-markers.tsx";

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function extractInitials(name: string): string {
  const skip = new Set(["al", "ibn", "bin", "bint", "abu", "abi", "of", "the", "de", "and"]);
  const parts = name
    .replace(/[()]/g, " ")
    .split(/[\s-]+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !skip.has(p.toLowerCase()));
  const selected = parts.length >= 2 ? [parts[0]!, parts[parts.length - 1]!] : parts.slice(0, 2);
  if (selected.length === 0) return name.slice(0, 2).toUpperCase();
  return selected
    .map((p) => p[0]!.toUpperCase())
    .join("")
    .slice(0, 2);
}

function escapeXml(str: string): string {
  return str.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function buildPolygon(r: number, sides: number, rotDeg: number): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = ((Math.PI * 2) / sides) * i + (rotDeg * Math.PI) / 180;
    pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
  }
  return pts.join(" ");
}

/** Deterministic geometric SVG emblem markup for standalone study card export. */
export function renderEmblemMarkup(
  opts: {
    slug: string;
    name: string;
    domain: DomainId;
    eraId: string;
  },
  cx: number,
  cy: number,
  r: number,
  accentColor: string,
  bgColor: string,
  inkColor: string
): string {
  const seed = hashSeed(`${opts.slug}|${opts.domain}|${opts.eraId}`);
  const rot = seed % 360;
  const rays = 6 + (seed % 5) * 2;
  const initials = extractInitials(opts.name);

  let motif = "";
  if (opts.domain === "prophets_sahabah") {
    const sq = r * 1.15;
    motif = `
      <rect x="${(-sq / 2).toFixed(2)}" y="${(-sq / 2).toFixed(2)}" width="${sq.toFixed(2)}" height="${sq.toFixed(2)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.032).toFixed(2)}" stroke-opacity="0.5"/>
      <rect x="${(-sq / 2).toFixed(2)}" y="${(-sq / 2).toFixed(2)}" width="${sq.toFixed(2)}" height="${sq.toFixed(2)}" transform="rotate(45)" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.032).toFixed(2)}" stroke-opacity="0.5"/>
    `;
  } else if (opts.domain === "islamic_scholars") {
    motif = `
      <polygon points="${buildPolygon(r * 0.84, 4, rot % 45)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.03).toFixed(2)}" stroke-opacity="0.52"/>
      <polygon points="${buildPolygon(r * 0.84, 4, (rot % 45) + 45)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.024).toFixed(2)}" stroke-opacity="0.34"/>
    `;
  } else if (opts.domain === "scientists_inventors") {
    motif = `
      <polygon points="${buildPolygon(r * 0.84, 6, rot % 60)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.03).toFixed(2)}" stroke-opacity="0.55"/>
      <circle cx="0" cy="0" r="${(r * 0.66).toFixed(2)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.022).toFixed(2)}" stroke-dasharray="${(r * 0.14).toFixed(2)} ${(r * 0.08).toFixed(2)}" stroke-opacity="0.48"/>
    `;
  } else if (opts.domain === "philosophers_thinkers") {
    motif = `
      <ellipse cx="0" cy="0" rx="${(r * 0.82).toFixed(2)}" ry="${(r * 0.44).toFixed(2)}" transform="rotate(${rot % 180})" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.026).toFixed(2)}" stroke-opacity="0.5"/>
      <ellipse cx="0" cy="0" rx="${(r * 0.82).toFixed(2)}" ry="${(r * 0.44).toFixed(2)}" transform="rotate(${(rot + 60) % 180})" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.022).toFixed(2)}" stroke-opacity="0.35"/>
    `;
  } else {
    motif = `
      <polygon points="${buildPolygon(r * 0.84, 5, -90)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.032).toFixed(2)}" stroke-opacity="0.55"/>
      <polygon points="${buildPolygon(r * 0.66, 10, -90)}" fill="none" stroke="${accentColor}" stroke-width="${(r * 0.02).toFixed(2)}" stroke-opacity="0.32"/>
    `;
  }

  const ticks: string[] = [];
  for (let i = 0; i < rays; i += 1) {
    const a = (Math.PI * 2 * i) / rays + (rot * Math.PI) / 180;
    ticks.push(
      `<line x1="${(Math.cos(a) * r * 0.88).toFixed(2)}" y1="${(Math.sin(a) * r * 0.88).toFixed(2)}" x2="${(Math.cos(a) * r * 0.96).toFixed(2)}" y2="${(Math.sin(a) * r * 0.96).toFixed(2)}" stroke="${accentColor}" stroke-width="${(r * 0.024).toFixed(2)}" stroke-opacity="0.6"/>`
    );
  }

  return `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)})">
    <circle cx="0" cy="0" r="${r.toFixed(2)}" fill="${bgColor}" stroke="${accentColor}" stroke-width="${(r * 0.045).toFixed(2)}"/>
    <circle cx="0" cy="0" r="${(r * 0.6).toFixed(2)}" fill="${accentColor}" fill-opacity="0.1"/>
    ${motif}
    ${ticks.join("")}
    <text x="0" y="${(r * 0.14).toFixed(2)}" text-anchor="middle" fill="${inkColor}" font-family="'Newsreader', Georgia, serif" font-weight="600" font-size="${(r * 0.62).toFixed(2)}" letter-spacing="0.06em">${escapeXml(initials)}</text>
  </g>`;
}

export function FigureEmblem({
  slug,
  name,
  domain,
  eraId,
  size = 64,
  className = "",
}: {
  slug: string;
  name: string;
  domain: DomainId;
  eraId: string;
  size?: number;
  className?: string;
}) {
  const color = DOMAIN_META[domain].cssVar;
  const seed = hashSeed(`${slug}|${domain}|${eraId}`);
  const rot = seed % 360;
  const rays = 6 + (seed % 5) * 2;
  const initials = extractInitials(name);

  let motif = null;
  if (domain === "prophets_sahabah") {
    motif = createElement(
      "g",
      { stroke: color, strokeWidth: 1.4, fill: "none", strokeOpacity: 0.5 },
      createElement("rect", { x: -26.5, y: -26.5, width: 53, height: 53 }),
      createElement("rect", { x: -26.5, y: -26.5, width: 53, height: 53, transform: "rotate(45)" })
    );
  } else if (domain === "islamic_scholars") {
    motif = createElement(
      "g",
      { stroke: color, fill: "none" },
      createElement("polygon", { points: buildPolygon(38.5, 4, rot % 45), strokeWidth: 1.4, strokeOpacity: 0.54 }),
      createElement("polygon", { points: buildPolygon(38.5, 4, (rot % 45) + 45), strokeWidth: 1.1, strokeOpacity: 0.34 })
    );
  } else if (domain === "scientists_inventors") {
    motif = createElement(
      "g",
      { stroke: color, fill: "none" },
      createElement("polygon", { points: buildPolygon(38.5, 6, rot % 60), strokeWidth: 1.4, strokeOpacity: 0.55 }),
      createElement("circle", { cx: 0, cy: 0, r: 30.5, strokeWidth: 1, strokeDasharray: "6 4", strokeOpacity: 0.45 })
    );
  } else if (domain === "philosophers_thinkers") {
    motif = createElement(
      "g",
      { stroke: color, fill: "none" },
      createElement("ellipse", { cx: 0, cy: 0, rx: 38, ry: 20, transform: `rotate(${rot % 180})`, strokeWidth: 1.2, strokeOpacity: 0.52 }),
      createElement("ellipse", { cx: 0, cy: 0, rx: 38, ry: 20, transform: `rotate(${(rot + 60) % 180})`, strokeWidth: 1, strokeOpacity: 0.34 })
    );
  } else {
    motif = createElement(
      "g",
      { stroke: color, fill: "none" },
      createElement("polygon", { points: buildPolygon(38.5, 5, -90), strokeWidth: 1.5, strokeOpacity: 0.55 }),
      createElement("polygon", { points: buildPolygon(30, 10, -90), strokeWidth: 0.9, strokeOpacity: 0.3 })
    );
  }

  const tickNodes = Array.from({ length: rays }).map((_, idx) => {
    const a = (Math.PI * 2 * idx) / rays + (rot * Math.PI) / 180;
    return createElement("line", {
      key: idx,
      x1: Math.cos(a) * 40.5,
      y1: Math.sin(a) * 40.5,
      x2: Math.cos(a) * 44,
      y2: Math.sin(a) * 44,
      stroke: color,
      strokeWidth: 1.1,
      strokeOpacity: 0.6,
    });
  });

  return createElement(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "-50 -50 100 100",
      role: "img",
      "aria-label": `Geometric emblem for ${name}`,
      className,
      style: { flexShrink: 0 },
    },
    createElement("circle", { cx: 0, cy: 0, r: 46, fill: "var(--bg-elevated)", stroke: color, strokeWidth: 2 }),
    createElement("circle", { cx: 0, cy: 0, r: 28, fill: color, fillOpacity: 0.11 }),
    motif,
    ...tickNodes,
    createElement(
      "text",
      {
        x: 0,
        y: 9,
        textAnchor: "middle",
        fill: "var(--text-primary)",
        style: {
          fontFamily: "var(--font-display)",
          fontWeight: 600,
          fontSize: "26px",
          letterSpacing: "0.05em",
        },
      },
      initials
    )
  );
}
