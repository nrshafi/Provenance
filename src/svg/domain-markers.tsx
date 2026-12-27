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
    darkColor: "#EDCC91",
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

// The contour carries the category at chart sizes. Larger icons add a second stroke.
const shapes: Record<DomainId, { outline: string; detail: string }> = {
  prophets_sahabah: {
    outline: 'M12 1.5 15.1 4.6H19.4V8.9L22.5 12 19.4 15.1V19.4H15.1L12 22.5 8.9 19.4H4.6V15.1L1.5 12 4.6 8.9V4.6H8.9Z',
    detail: 'M12 8.5 13.1 10.9 15.5 12 13.1 13.1 12 15.5 10.9 13.1 8.5 12 10.9 10.9Z',
  },
  islamic_scholars: {
    outline: 'M12 2 22 12 12 22 2 12Z',
    detail: 'M7 12 12 17 17 12M12 8v9',
  },
  scientists_inventors: {
    outline: 'M12 2 21 7V17L12 22 3 17V7Z',
    detail: 'M3 7 12 12 21 7M12 12v10',
  },
  philosophers_thinkers: {
    outline: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
    detail: 'M4 20 20 4M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  },
  rulers_builders: {
    outline: 'M12 2 21 5V11Q21 18 12 22 3 18 3 11V5Z',
    detail: 'M8 10 12 8 16 10M12 8v8',
  },
};

/** Standalone study cards use the same compact contours as chart labels. */
export function renderDomainShapeSvgMarkup(domain: DomainId, r: number, color: string): string {
  return `<path transform="scale(${r / 12}) translate(-12 -12)" d="${shapes[domain].outline}" stroke="${color}" stroke-width="3" stroke-linejoin="round" fill="${color}" fill-opacity="0.24"/>`;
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
  const { outline, detail } = shapes[domain];
  const compact = size < 18;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0, color: DOMAIN_META[domain].cssVar }}
      stroke="currentColor"
      strokeWidth={compact ? 3 : 1.9}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={outline} fill="currentColor" fillOpacity={compact ? 0.24 : 0.12} />
      {!compact && <path d={detail} fill="none" />}
    </svg>
  );
}
