import { useState, useEffect, useMemo, useRef } from "react";
import type { CompactFigureIndexEntry as Figure, EraDefinition } from "../../scripts/schema.ts";
import {
  continuousToHistorical,
  historicalToContinuous,
  formatDualYear,
  formatFigureLifespan,
} from "../engine/timeline-math.ts";
import { findFiguresAliveInYear } from "../engine/contemporaries.ts";
import { InfluenceTree } from "./InfluenceTree.tsx";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";
import { Icon } from "./AtlasArt.tsx";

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
          {f.arabicName && (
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
  const [pinned, pin] = useState<string | null>(null);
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
        <h1>Chronology</h1>
        <p>
          {figures.length} {figures.length === 1 ? "figure" : "figures"}
        </p>
        {chapters.map(({ era }) => (
          <button
            key={era.id}
            aria-current={active === era.id ? "location" : undefined}
            onClick={() => {
              pin(null);
              document.getElementById(era.id)?.scrollIntoView();
            }}
          >
            {era.isSequenceOnly ? "Prophetic Sequence" : era.shortLabel}
            <small>{era.isSequenceOnly ? "Undated" : era.subtitle}</small>
          </button>
        ))}
      </nav>
      <div className="chapters">
        <InfluenceTree {...collection} chapters={chapters} pinned={pinned} pin={pin} />
        <div className="tree-end">
          {chapters.at(-1)?.era.id === "modern-era" && <strong>2020 CE</strong>}
          <button
            onClick={() => {
              pin(null);
              window.scrollTo(0, 0);
            }}
          >
            Back to {chapters[0]?.entries[0]?.slug === "adam" ? "the root" : "top"}
          </button>
        </div>
      </div>
    </main>
  );
}
