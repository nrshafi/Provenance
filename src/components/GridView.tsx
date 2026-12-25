import { useMemo, useState } from "react";
import type { CompactFigureIndexEntry } from "../../scripts/schema.ts";
import { formatFigureLifespan } from "../engine/timeline-math.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";
import { FigureEmblem } from "../svg/emblem-generator.ts";
import { ProphetMedallion } from "../svg/prophets/index.tsx";

type SortMode = "chronological" | "name" | "citations";

interface GridViewProps {
  figures: CompactFigureIndexEntry[];
  dualDate: boolean;
  bookmarks: Set<string>;
  readSlugs: Set<string>;
  selectedSlug: string | null;
  onSelectFigure: (slug: string) => void;
  onResetFilters: () => void;
}

const PAGE_SIZE = 24;

export function GridView({
  figures,
  dualDate,
  bookmarks,
  readSlugs,
  selectedSlug,
  onSelectFigure,
  onResetFilters,
}: GridViewProps) {
  const [sortMode, setSortMode] = useState<SortMode>("chronological");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const sorted = useMemo(() => {
    const list = [...figures];
    if (sortMode === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortMode === "citations") {
      list.sort(
        (a, b) =>
          b.citationCount - a.citationCount ||
          Number(b.verificationStatus === "primary_verified") -
            Number(a.verificationStatus === "primary_verified") ||
          a.name.localeCompare(b.name)
      );
    } else {
      list.sort((a, b) => {
        if (a.dateKind === "sequence_only" && b.dateKind === "sequence_only") {
          return (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0);
        }
        if (a.dateKind === "sequence_only") return -1;
        if (b.dateKind === "sequence_only") return 1;
        const ay = a.birthYear ?? (a.deathYear ?? 0) - 55;
        const by = b.birthYear ?? (b.deathYear ?? 0) - 55;
        return ay - by || a.name.localeCompare(b.name);
      });
    }
    return list;
  }, [figures, sortMode]);

  const pageItems = sorted.slice(0, visibleCount);

  return (
    <main className="mx-auto w-full max-w-[1440px] px-3 py-5 md:px-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
        <div>
          <h1 className="font-display text-2xl font-semibold" style={{ color: "var(--text-primary)" }}>
            Historical Directory
          </h1>
          <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>
            {figures.length} matching record{figures.length === 1 ? "" : "s"} · sorted by{" "}
            {sortMode === "chronological" ? "chronology" : sortMode === "name" ? "name" : "primary citations"}
          </p>
        </div>

        <label htmlFor="grid-sort" className="flex items-center gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
          <span>Sort</span>
          <select
            id="grid-sort"
            name="sort"
            value={sortMode}
            onChange={(e) => {
              setSortMode(e.target.value as SortMode);
              setVisibleCount(PAGE_SIZE);
            }}
            className="min-h-[36px] rounded border px-2.5 text-xs md:min-h-[30px]"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="chronological">Chronological</option>
            <option value="name">Alphabetical (A–Z)</option>
            <option value="citations">Most cited</option>
          </select>
        </label>
      </div>

      {figures.length === 0 ? (
        <div
          className="rounded-lg border px-6 py-14 text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <p className="font-display text-lg" style={{ color: "var(--text-primary)" }}>
            No matching historical figures found.
          </p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            Adjust the search query or clear active domain, region, or era filters.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 min-h-[40px] rounded border px-4 text-xs font-medium"
            style={{
              borderColor: "var(--accent-primary)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-primary)",
            }}
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pageItems.map((fig) => {
              const domain = DOMAIN_META[fig.domain];
              const isSelected = selectedSlug === fig.slug;
              const isSaved = bookmarks.has(fig.slug);
              const isRead = readSlugs.has(fig.slug);
              const isStub = fig.verificationStatus === "seeded_pending";
              return (
                <button
                  key={fig.slug}
                  type="button"
                  onClick={() => onSelectFigure(fig.slug)}
                  className="group flex flex-col rounded-md border p-3.5 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected ? "var(--bg-elevated)" : "var(--bg-surface)",
                    borderColor: isSelected ? domain.cssVar : "var(--border-subtle)",
                    borderStyle: isStub ? "dashed" : "solid",
                  }}
                >
                  <div className="flex items-start gap-3">
                    {fig.medallionId ? (
                      <ProphetMedallion medallionId={fig.medallionId} size={50} />
                    ) : (
                      <FigureEmblem
                        slug={fig.slug}
                        name={fig.name}
                        domain={fig.domain}
                        eraId={fig.eraId}
                        size={50}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase"
                          style={{ color: domain.cssVar }}
                        >
                          <DomainMarker domain={fig.domain} size={10} />
                          <span className="truncate">{domain.shortLabel}</span>
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          {isSaved && (
                            <span
                              className="text-[11px]"
                              style={{ color: "var(--accent-primary)" }}
                              title="Bookmarked"
                              aria-label="Bookmarked"
                            >
                              ★
                            </span>
                          )}
                          {isRead && (
                            <span
                              className="text-[10px]"
                              style={{ color: "var(--domain-scholars)" }}
                              title="Read"
                              aria-label="Read"
                            >
                              ✓
                            </span>
                          )}
                        </div>
                      </div>
                      <h2
                        className="font-display mt-1 truncate text-base font-semibold leading-tight"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {fig.name}
                        {fig.honorific && (
                          <span className="ml-1 text-xs font-normal" style={{ color: "var(--accent-primary)" }}>
                            ({fig.honorific})
                          </span>
                        )}
                      </h2>
                      {fig.arabicName && (
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic truncate text-sm"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {fig.arabicName}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className="font-mono-tabular mt-3 text-[11px]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {formatFigureLifespan(fig, dualDate)}
                  </div>

                  <div
                    className="mt-1 truncate text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {fig.region} · {fig.civilization}
                  </div>

                  {fig.coreWorks.length > 0 && (
                    <div
                      className="mt-2 truncate border-t pt-2 text-[11px]"
                      style={{
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {fig.coreWorks[0]}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between pt-2.5 text-[10px]">
                    <span
                      className="font-mono-tabular rounded px-1.5 py-0.5 font-medium"
                      style={{
                        backgroundColor: isStub ? "transparent" : "var(--accent-soft)",
                        border: isStub ? "1px solid var(--border-subtle)" : "none",
                        color: isStub ? "var(--text-muted)" : "var(--accent-primary)",
                      }}
                    >
                      {isStub ? "Seeded stub" : `Verified · ${fig.citationCount} source${fig.citationCount === 1 ? "" : "s"}`}
                    </span>
                    <span style={{ color: "var(--text-muted)" }}>Inspect →</span>
                  </div>
                </button>
              );
            })}
          </div>

          {visibleCount < sorted.length && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="min-h-[42px] rounded border px-6 text-xs font-medium"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                Show more ({sorted.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
