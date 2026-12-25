import type { DomainId } from "../../scripts/schema.ts";

export interface DomainVisualMeta {
  id: DomainId;
  label: string;
  shortLabel: string;
  shapeName: string;
  cssVar: string;
  darkColor: string;
  parchmentColor: string;
}

export const DOMAIN_META: Record<DomainId, DomainVisualMeta> = {
  prophets_sahabah: {
    id: "prophets_sahabah",
    label: "Prophets & Companions",
    shortLabel: "Prophets & Sahabah",
    shapeName: "8-point star",
    cssVar: "var(--domain-prophets)",
    darkColor: "#E6B84C",
    parchmentColor: "#8F6200",
  },
  islamic_scholars: {
    id: "islamic_scholars",
    label: "Islamic Scholars",
    shortLabel: "Scholars",
    shapeName: "diamond",
    cssVar: "var(--domain-scholars)",
    darkColor: "#38BDA2",
    parchmentColor: "#0F705D",
  },
  scientists_inventors: {
    id: "scientists_inventors",
    label: "Scientists & Inventors",
    shortLabel: "Scientists",
    shapeName: "hexagon",
    cssVar: "var(--domain-scientists)",
    darkColor: "#5BA8F7",
    parchmentColor: "#165BA8",
  },
  philosophers_thinkers: {
    id: "philosophers_thinkers",
    label: "Philosophers & Thinkers",
    shortLabel: "Thinkers",
    shapeName: "astrolabe ring",
    cssVar: "var(--domain-philosophers)",
    darkColor: "#D48CE6",
    parchmentColor: "#7C328F",
  },
  rulers_builders: {
    id: "rulers_builders",
    label: "Rulers & Builders",
    shortLabel: "Rulers",
    shapeName: "shield pentagon",
    cssVar: "var(--domain-rulers)",
    darkColor: "#EE8561",
    parchmentColor: "#A83B1B",
  },
};

export function getDomainColor(domain: DomainId, theme: "dark" | "parchment"): string {
  return theme === "dark" ? DOMAIN_META[domain].darkColor : DOMAIN_META[domain].parchmentColor;
}

/** Pure SVG primitive markup for standalone study card export (centered at 0,0 with radius r). */
export function renderDomainShapeSvgMarkup(domain: DomainId, r: number, color: string): string {
  switch (domain) {
    case "prophets_sahabah": {
      const s = r * 1.18;
      return `<g fill="none" stroke="${color}" stroke-width="${Math.max(1.2, r * 0.22)}">
        <rect x="${(-s / 2).toFixed(2)}" y="${(-s / 2).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="${color}" fill-opacity="0.18"/>
        <rect x="${(-s / 2).toFixed(2)}" y="${(-s / 2).toFixed(2)}" width="${s.toFixed(2)}" height="${s.toFixed(2)}" transform="rotate(45)" fill="${color}" fill-opacity="0.18"/>
      </g>`;
    }
    case "islamic_scholars":
      return `<polygon points="0,${-r} ${r},0 0,${r} ${-r},0" fill="${color}"/>`;
    case "scientists_inventors": {
      const pts: string[] = [];
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
      }
      return `<polygon points="${pts.join(" ")}" fill="${color}"/>`;
    }
    case "philosophers_thinkers":
      return `<g>
        <circle cx="0" cy="0" r="${(r * 0.92).toFixed(2)}" fill="none" stroke="${color}" stroke-width="${Math.max(1.6, r * 0.28)}"/>
        <circle cx="0" cy="0" r="${(r * 0.34).toFixed(2)}" fill="${color}"/>
      </g>`;
    case "rulers_builders":
      return `<path d="M 0 ${(-r).toFixed(2)} L ${(r * 0.92).toFixed(2)} ${(-r * 0.32).toFixed(2)} L ${(r * 0.65).toFixed(2)} ${(r * 0.92).toFixed(2)} L ${(-r * 0.65).toFixed(2)} ${(r * 0.92).toFixed(2)} L ${(-r * 0.92).toFixed(2)} ${(-r * 0.32).toFixed(2)} Z" fill="${color}"/>`;
  }
}

export function DomainMarker({
  domain,
  size = 14,
  className = "",
}: {
  domain: DomainId;
  size?: number;
  className?: string;
}) {
  const color = DOMAIN_META[domain].cssVar;
  return (
    <svg
      width={size}
      height={size}
      viewBox="-10 -10 20 20"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0 }}
    >
      {domain === "prophets_sahabah" && (
        <g>
          <rect
            x="-5.6"
            y="-5.6"
            width="11.2"
            height="11.2"
            fill={color}
            fillOpacity="0.24"
            stroke={color}
            strokeWidth="1.6"
          />
          <rect
            x="-5.6"
            y="-5.6"
            width="11.2"
            height="11.2"
            transform="rotate(45)"
            fill={color}
            fillOpacity="0.24"
            stroke={color}
            strokeWidth="1.6"
          />
        </g>
      )}
      {domain === "islamic_scholars" && (
        <polygon points="0,-8 8,0 0,8 -8,0" fill={color} />
      )}
      {domain === "scientists_inventors" && (
        <polygon
          points="0,-8.2 7.1,-4.1 7.1,4.1 0,8.2 -7.1,4.1 -7.1,-4.1"
          fill={color}
        />
      )}
      {domain === "philosophers_thinkers" && (
        <g>
          <circle
            cx="0"
            cy="0"
            r="7.2"
            fill="none"
            stroke={color}
            strokeWidth="2.3"
          />
          <circle cx="0" cy="0" r="2.7" fill={color} />
        </g>
      )}
      {domain === "rulers_builders" && (
        <path
          d="M 0 -8 L 7.6 -2.6 L 5.2 7.4 L -5.2 7.4 L -7.6 -2.6 Z"
          fill={color}
        />
      )}
    </svg>
  );
}
