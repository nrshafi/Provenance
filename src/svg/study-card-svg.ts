import type { FigureRecord } from "../../scripts/schema.ts";
import type { ContemporaryMatch } from "../engine/contemporaries.ts";
import type { ThemeMode } from "../engine/storage.ts";
import { formatFigureLifespan } from "../engine/timeline-math.ts";
import { DOMAIN_META, getDomainColor, renderDomainShapeSvgMarkup } from "./domain-markers.tsx";
import { renderEmblemMarkup } from "./emblem-generator.ts";
import { renderProphetMedallionMarkup } from "./prophets/index.tsx";

function escapeXml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrapText(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  const usedWords = lines.join(" ").split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(usedWords).join(" ");
  if (remaining) {
    lines.push(remaining.length > maxChars ? `${remaining.slice(0, maxChars - 1)}…` : remaining);
  } else if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function generateStudyCardSvg(
  figure: FigureRecord,
  contemporaries: ContemporaryMatch[],
  dualDate: boolean,
  theme: ThemeMode
): string {
  const palette =
    theme === "dark"
      ? {
          bg: "#0F141B",
          surface: "#161D27",
          elevated: "#1E2734",
          ink: "#EDF0F4",
          secondary: "#A6B1C2",
          muted: "#748299",
          border: "#2E3B4E",
          accent: "#D6A856",
        }
      : {
          bg: "#F5F0E6",
          surface: "#EFE8DA",
          elevated: "#FAF7F0",
          ink: "#1C222B",
          secondary: "#475262",
          muted: "#6B7584",
          border: "#CFC4AE",
          accent: "#8C5A1E",
        };

  const domainColor = getDomainColor(figure.domain, theme);
  const domainLabel = DOMAIN_META[figure.domain].label;
  const lifespan = formatFigureLifespan(figure, dualDate);

  const emblemMarkup = figure.medallionId
    ? renderProphetMedallionMarkup(
        figure.medallionId,
        106,
        108,
        52,
        domainColor,
        palette.elevated,
        palette.ink
      )
    : renderEmblemMarkup(
        { slug: figure.slug, name: figure.name, domain: figure.domain, eraId: figure.eraId },
        106,
        108,
        52,
        domainColor,
        palette.elevated,
        palette.ink
      );

  const title = figure.honorific ? `${figure.name} (${figure.honorific})` : figure.name;

  const briefBlocks = figure.brief
    ? [
        { heading: "WHO THEY WERE", text: figure.brief.whoTheyWere },
        { heading: "WHAT THEY CONTRIBUTED", text: figure.brief.whatTheyContributed },
        { heading: "WHY STILL KNOWN", text: figure.brief.whyStillKnown },
        { heading: "SHAPED LATER LIFE", text: figure.brief.shapedLaterLife },
      ]
    : [];

  let bodyMarkup = "";
  if (figure.brief) {
    bodyMarkup = briefBlocks
      .map((block, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = col === 0 ? 54 : 614;
        const y = 216 + row * 184;
        const lines = wrapText(block.text, 58, 5);
        const tspans = lines
          .map(
            (line, lIdx) =>
              `<tspan x="${x + 20}" dy="${lIdx === 0 ? 0 : 21}">${escapeXml(line)}</tspan>`
          )
          .join("");
        return `
          <rect x="${x}" y="${y}" width="532" height="164" rx="6" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
          <rect x="${x}" y="${y}" width="4" height="164" rx="2" fill="${domainColor}"/>
          <text x="${x + 20}" y="${y + 30}" fill="${domainColor}" font-family="'JetBrains Mono', monospace" font-size="11" font-weight="600" letter-spacing="0.1em">${escapeXml(block.heading)}</text>
          <text x="${x + 20}" y="${y + 58}" fill="${palette.ink}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="14.5">${tspans}</text>
        `;
      })
      .join("");
  } else {
    bodyMarkup = `
      <rect x="54" y="220" width="1092" height="210" rx="6" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1" stroke-dasharray="6 4"/>
      <text x="86" y="274" fill="${palette.accent}" font-family="'JetBrains Mono', monospace" font-size="13" font-weight="600" letter-spacing="0.1em">METADATA STUB · SEEDED PENDING</text>
      <text x="86" y="316" fill="${palette.ink}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="17">No biography prose is generated automatically for unverified stub records.</text>
      <text x="86" y="352" fill="${palette.secondary}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="15">Submit a primary-cited biography via GitHub Issues to complete this archival card.</text>
    `;
  }

  const contempText =
    figure.dateKind === "sequence_only"
      ? "Sequence-only Prophetic record (no overlapping dates assigned)."
      : contemporaries.length > 0
        ? contemporaries
            .slice(0, 5)
            .map((c) => `${c.figure.name} (${c.overlap.overlapYears} yrs)`)
            .join("  ·  ")
        : "No dated contemporaries recorded in this release.";

  const citationLines =
    figure.citations.length > 0
      ? figure.citations
          .slice(0, 3)
          .map((c, idx) => {
            const authorPart = c.author ? `${c.author}. ` : "";
            const line = `${idx + 1}. ${authorPart}${c.title} — ${c.location}`;
            return `<text x="74" y="${690 + idx * 24}" fill="${palette.secondary}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="12.5">${escapeXml(line.length > 125 ? `${line.slice(0, 124)}…` : line)}</text>`;
          })
          .join("")
      : `<text x="74" y="694" fill="${palette.muted}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="13">Pending primary source verification.</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="820" viewBox="0 0 1200 820">
  <rect width="1200" height="820" fill="${palette.bg}"/>
  <rect x="24" y="24" width="1152" height="772" rx="10" fill="none" stroke="${palette.border}" stroke-width="1.5"/>
  <rect x="32" y="32" width="1136" height="756" rx="6" fill="none" stroke="${palette.border}" stroke-width="0.7" stroke-opacity="0.6"/>

  <!-- Header -->
  ${emblemMarkup}
  <g transform="translate(184, 62)">
    ${renderDomainShapeSvgMarkup(figure.domain, 7, domainColor)}
  </g>
  <text x="198" y="66" fill="${domainColor}" font-family="'JetBrains Mono', monospace" font-size="12" font-weight="600" letter-spacing="0.08em">${escapeXml(domainLabel.toUpperCase())}</text>
  <text x="178" y="114" fill="${palette.ink}" font-family="'Newsreader', Georgia, serif" font-size="40" font-weight="600">${escapeXml(title)}</text>
  ${
    figure.arabicName
      ? `<text x="1142" y="112" text-anchor="end" direction="rtl" xml:lang="ar" fill="${palette.ink}" font-family="'Amiri', 'Traditional Arabic', serif" font-size="38" font-weight="700">${escapeXml(figure.arabicName)}</text>`
      : ""
  }
  <text x="178" y="148" fill="${palette.secondary}" font-family="'JetBrains Mono', monospace" font-size="14">${escapeXml(lifespan)}  ·  ${escapeXml(figure.region)}  ·  ${escapeXml(figure.civilization)}</text>
  <line x1="54" y1="186" x2="1146" y2="186" stroke="${palette.border}" stroke-width="1"/>

  <!-- 4-part brief or stub notice -->
  ${bodyMarkup}

  <!-- Contemporaries strip -->
  <rect x="54" y="592" width="1092" height="54" rx="6" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1"/>
  <text x="74" y="615" fill="${palette.muted}" font-family="'JetBrains Mono', monospace" font-size="10.5" letter-spacing="0.09em">LIVED ALONGSIDE</text>
  <text x="74" y="635" fill="${palette.ink}" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="13">${escapeXml(contempText.length > 130 ? `${contempText.slice(0, 129)}…` : contempText)}</text>

  <!-- Primary sources -->
  <text x="74" y="669" fill="${palette.accent}" font-family="'JetBrains Mono', monospace" font-size="11" font-weight="600" letter-spacing="0.09em">PRIMARY SOURCES</text>
  ${citationLines}

  <!-- Footer -->
  <line x1="54" y1="762" x2="1146" y2="762" stroke="${palette.border}" stroke-width="1"/>
  <text x="54" y="782" fill="${palette.muted}" font-family="'JetBrains Mono', monospace" font-size="11">PROVENANCE · STATIC HISTORICAL ATLAS (ADAM AS TO 2020 CE) · TEXT &amp; SVG ONLY</text>
  <text x="1146" y="782" text-anchor="end" fill="${palette.muted}" font-family="'JetBrains Mono', monospace" font-size="11">${escapeXml(figure.verificationStatus === "primary_verified" ? "PRIMARY VERIFIED" : "SEEDED PENDING")}</text>
</svg>`;
}

export function downloadStudyCardSvg(
  figure: FigureRecord,
  contemporaries: ContemporaryMatch[],
  dualDate: boolean,
  theme: ThemeMode
): void {
  const svg = generateStudyCardSvg(figure, contemporaries, dualDate, theme);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${figure.slug}-study-card.svg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
