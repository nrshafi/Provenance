import { useState, useEffect, useMemo, useRef } from "react";
import type { CompactFigureIndexEntry as Figure, EraDefinition } from "../../scripts/schema.ts";
import {
  continuousToHistorical,
  historicalToContinuous,
  formatDualYear,
  formatFigureLifespan,
} from "../engine/timeline-math.ts";
import { findFiguresAliveInYear } from "../engine/contemporaries.ts";
import { FigureEmblem } from "../svg/emblem-generator.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";
import { Icon, Seal } from "./AtlasArt.tsx";

export interface CollectionProps {
  figures: Figure[];
  dualDate: boolean;
  bookmarks: Set<string>;
  readSlugs: Set<string>;
  onSelectFigure: (slug: string) => void;
  onToggleBookmark: (slug: string) => void;
  onResetFilters: () => void;
}

interface CardProps extends Omit<CollectionProps, "figures" | "onResetFilters"> {
  figure: Figure;
  directory?: boolean;
}

function FigureCard({
  figure: f,
  bookmarks,
  readSlugs,
  onSelectFigure,
  onToggleBookmark,
  directory,
  dualDate,
}: CardProps) {
  const saved = bookmarks.has(f.slug);
  const domain = DOMAIN_META[f.domain];
  return (
    <article key={f.slug} className="person" style={{ color: domain.cssVar }}>
      <button className="inspect" onClick={() => onSelectFigure(f.slug)}>
        {f.medallionId ? (
          <Seal id={f.medallionId} />
        ) : (
          <FigureEmblem slug={f.slug} name={f.name} domain={f.domain} eraId={f.eraId} size={64} />
        )}
        <span className="details">
          {(directory || f.dateKind === "dated") && (
            <span className="category">
              <DomainMarker domain={f.domain} size={12} />
              {domain.shortLabel}
            </span>
          )}
          <span className="person-name">
            {f.name} {f.honorific && <small>({f.honorific})</small>}
          </span>
          {directory && f.arabicName && (
            <span className="font-arabic" lang="ar" dir="rtl">
              {f.arabicName}
            </span>
          )}
          {f.dateKind === "dated" && <span className="years">{formatFigureLifespan(f, dualDate)}</span>}
          <span className="place">
            <Icon name="pin" size={14} />
            {f.region}
          </span>
        </span>
        {directory && (
          <span className="sources">
            {f.verificationStatus === "seeded_pending"
              ? "Archival stub"
              : `Verified · ${f.citationCount} source${f.citationCount === 1 ? "" : "s"}`}
          </span>
        )}
      </button>
      <button
        className="save"
        aria-label={`Save ${f.name}`}
        aria-pressed={saved}
        onClick={() => onToggleBookmark(f.slug)}
      >
        <Icon name="save" size={16} filled={saved} />
      </button>
      {readSlugs.has(f.slug) && (
        <span className="read-mark" aria-label="Read">
          <Icon name="check" size={16} />
        </span>
      )}
    </article>
  );
}

export function Cards({ figures, ...props }: CollectionProps & { directory?: boolean }) {
  return (
    <div className="cards">
      {figures.map((figure) => (
        <FigureCard key={figure.slug} figure={figure} {...props} />
      ))}
    </div>
  );
}

// Each twig joins the time axis, never another figure. These are not ancestry edges.
function Twig() {
  return (
    <svg
      aria-hidden="true"
      className="twig"
      viewBox="0 0 100 92"
      preserveAspectRatio="none"
      fill="currentColor"
    >
      <path d="M0 0C7 59 59 58 100 70C54 61 10 65 0 28Z" />
      <g stroke="currentColor" strokeWidth="1.1" fill="none">
        <path d="M19 43Q27 51 59 32M46 58Q55 73 73 79M5 20Q16 35 34 23" />
      </g>
      <path
        d="M37 44Q43 19 76 24Q62 46 37 44M24 28Q28 10 48 12Q41 26 24 28M52 67Q77 65 85 84Q62 85 52 67M19 44Q36 57 30 72Q16 64 19 44"
        opacity=".78"
      />
      <path d="M35 45L66 28M54 68L78 80M23 29L43 15" stroke="var(--bg-canvas)" strokeWidth=".9" />
      <circle cx="43" cy="15" r="1.4" />
      <circle cx="86" cy="41" r="2" />
    </svg>
  );
}

function RootSprig({ side }: { side: "left" | "right" }) {
  return (
    <svg aria-hidden="true" className={`sprig ${side}`} viewBox="0 0 240 110" fill="currentColor">
      <path d="M0 63C65 90 147 53 230 46C128 51 78 86 0 55Z" />
      <g fill="none" stroke="currentColor" strokeWidth="1.4">
        <path d="M18 66Q50 64 88 20M71 70Q121 81 153 96M129 62Q139 54 157 26M170 55Q189 56 208 69" />
      </g>
      {[
        [47, 56, -69],
        [69, 39, -39],
        [41, 60, -12],
        [84, 72, 35],
        [110, 80, 6],
        [130, 87, 25],
        [133, 57, -60],
        [154, 51, -34],
        [184, 57, 24],
        [198, 48, -11],
      ].map(([x, y, a], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          <path d="M0 0Q10-14 34-3Q13 10 0 0" opacity={i % 2 ? 0.65 : 0.93} />
          <path d="M0 0L27-3" stroke="var(--bg-canvas)" />
        </g>
      ))}
      <circle cx="101" cy="38" r="3" />
      <circle cx="177" cy="84" r="2.5" />
      <circle cx="234" cy="45" r="2" />
    </svg>
  );
}

function Tree({ figures, ...props }: CollectionProps) {
  const origin = figures[0]?.slug === "adam" ? figures[0] : undefined;
  const branches = origin ? figures.slice(1) : figures;
  const tree = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute("data-grown", "");
        observer.unobserve(target);
      }
    });
    tree.current?.querySelectorAll(".branch:not([data-grown])").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [figures]);
  return (
    <div className="time-tree" ref={tree}>
      {origin && (
        <div className="tree-root">
          <RootSprig side="left" />
          <FigureCard figure={origin} {...props} />
          <RootSprig side="right" />
          <svg className="root-bend" viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">
            <path
              d="M100 0 C100 26 0 14 0 44"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
      )}
      {branches.length > 0 && (
        <div className="branches">
          {branches.map((figure, i) => (
            <div className={`branch ${i % 2 ? "east" : "west"}`} key={figure.slug}>
              <Twig />
              <FigureCard figure={figure} {...props} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Empty({ reset }: { reset: () => void }) {
  return (
    <div className="empty">
      <h2>No matching figures</h2>
      <button onClick={reset}>Clear filters</button>
    </div>
  );
}

interface Props extends CollectionProps {
  eras: EraDefinition[];
  compare: boolean;
  year: number | null;
  onYear: (year: number) => void;
}

export function Chronology({ eras, compare, year, onYear, ...collection }: Props) {
  const { figures, dualDate } = collection;
  const chapters = useMemo(
    () =>
      eras
        .map((era) => ({ era, entries: figures.filter((f) => f.eraId === era.id) }))
        .filter((c) => c.entries.length),
    [eras, figures],
  );
  const [active, setActive] = useState("");
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    if (compare) return;
    const track = () => {
      const edge = (rail.current?.getBoundingClientRect().top ?? 0) + 90;
      const current = chapters.filter(
        ({ era }) => (document.getElementById(era.id)?.getBoundingClientRect().top ?? Infinity) <= edge,
      );
      setActive((current.at(-1) ?? chapters[0])?.era.id ?? "");
    };
    track();
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, [chapters, compare]);
  useEffect(() => {
    const el = rail.current;
    const selected = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && selected && el.scrollWidth > el.clientWidth)
      el.scrollTo({ left: selected.offsetLeft - el.clientWidth / 2 + selected.offsetWidth / 2 });
  }, [active]);
  if (!figures.length) return <Empty reset={collection.onResetFilters} />;
  if (compare) {
    const y = year ?? 1000;
    const matches = findFiguresAliveInYear(y, figures);
    return (
      <main className="wrap slice">
        <h2>Alive in {formatDualYear(y, dualDate)}</h2>
        <input
          type="range"
          aria-label="Comparison year"
          aria-valuetext={formatDualYear(y, dualDate)}
          min={-650}
          max={2019}
          value={historicalToContinuous(y)}
          onChange={(e) => onYear(continuousToHistorical(Number(e.target.value)))}
        />
        <div>
          650 BCE <span>2020 CE</span>
        </div>
        {matches.length ? (
          <Cards {...collection} figures={matches} />
        ) : (
          <p>No dated figures match this year. Try another year or clear filters.</p>
        )}
      </main>
    );
  }
  return (
    <main className="wrap chronology">
      <nav ref={rail} className="rail no-scrollbar" aria-label="Jump to era">
        <h2>Historical eras</h2>
        {chapters.map(({ era }) => (
          <button
            key={era.id}
            aria-current={active === era.id ? "location" : undefined}
            onClick={() => document.getElementById(era.id)?.scrollIntoView()}
          >
            {era.isSequenceOnly ? "Prophetic Sequence" : era.shortLabel}
            <small>{era.isSequenceOnly ? "Undated" : era.subtitle}</small>
          </button>
        ))}
      </nav>
      <div className="chapters">
        {chapters.map(({ era, entries }) => (
          <section id={era.id} key={era.id}>
            <div className="chapter-heading">
              <h2>{era.id === "modern-era" ? "Modern Era" : era.label}</h2>
              <span>
                {entries.length} {entries.length === 1 ? "figure" : "figures"}
              </span>
            </div>
            <p>{era.isSequenceOnly ? "In sequence, without assigned dates" : era.subtitle}</p>
            <Tree {...collection} figures={entries} />
          </section>
        ))}
        <div className="tree-end">
          {chapters.at(-1)?.era.id === "modern-era" && <strong>2020 CE</strong>}
          <button onClick={() => window.scrollTo(0, 0)}>
            Back to {chapters[0]?.entries[0]?.slug === "adam" ? "the root" : "top"}
          </button>
        </div>
      </div>
    </main>
  );
}
