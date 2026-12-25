import { useMemo, useRef } from "react";
import type { CompactFigureIndexEntry, EraDefinition } from "../../scripts/schema.ts";
import { formatFigureLifespan } from "../engine/timeline-math.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";
import { ProphetMedallion } from "../svg/prophets/index.tsx";

interface MobileTimelineProps {
  eras: EraDefinition[];
  figures: CompactFigureIndexEntry[];
  dualDate: boolean;
  bookmarks: Set<string>;
  readSlugs: Set<string>;
  selectedSlug: string | null;
  onSelectFigure: (slug: string) => void;
  onResetFilters: () => void;
}

export function MobileTimeline({
  eras,
  figures,
  dualDate,
  bookmarks,
  readSlugs,
  selectedSlug,
  onSelectFigure,
  onResetFilters,
}: MobileTimelineProps) {
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const grouped = useMemo(() => {
    const map = new Map<string, CompactFigureIndexEntry[]>();
    for (const era of eras) map.set(era.id, []);
    for (const fig of figures) {
      const bucket = map.get(fig.eraId);
      if (bucket) bucket.push(fig);
    }
    return map;
  }, [eras, figures]);

  const jumpToEra = (eraId: string) => {
    const el = sectionRefs.current[eraId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <main className="w-full overflow-x-hidden pb-12">
      {/* Era jump pills (normal flow so header height changes never cause overlap) */}
      <nav
        aria-label="Jump to era"
        className="no-scrollbar flex gap-1.5 overflow-x-auto border-b px-3 py-2"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {eras.map((era) => {
          const count = grouped.get(era.id)?.length ?? 0;
          return (
            <button
              key={era.id}
              type="button"
              onClick={() => jumpToEra(era.id)}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: era.isSequenceOnly ? "var(--domain-prophets)" : "var(--border-subtle)",
                color: count > 0 ? "var(--text-primary)" : "var(--text-muted)",
              }}
            >
              <span>{era.shortLabel}</span>
              <span className="font-mono-tabular text-[10px]" style={{ color: "var(--text-muted)" }}>
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      {figures.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <p className="font-display text-lg" style={{ color: "var(--text-primary)" }}>
            No figures match the current filters.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 min-h-[44px] rounded border px-5 text-xs font-medium"
            style={{
              borderColor: "var(--accent-primary)",
              backgroundColor: "var(--accent-soft)",
              color: "var(--accent-primary)",
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-6 px-3 pt-4">
          {eras.map((era) => {
            const items = grouped.get(era.id) ?? [];
            if (items.length === 0) return null;

            return (
              <section
                key={era.id}
                ref={(el) => {
                  sectionRefs.current[era.id] = el;
                }}
                className="scroll-mt-[140px]"
              >
                <div className="mb-3 border-b pb-2" style={{ borderColor: era.isSequenceOnly ? "var(--domain-prophets)" : "var(--border-strong)" }}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
                      {era.label}
                    </h2>
                    <span className="font-mono-tabular text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {items.length}
                    </span>
                  </div>
                  <p className="font-mono-tabular text-[11px]" style={{ color: "var(--text-secondary)" }}>
                    {era.subtitle}
                  </p>
                </div>

                {era.isSequenceOnly ? (
                  <div className="grid grid-cols-3 gap-2">
                    {items.map((fig) => {
                      const active = selectedSlug === fig.slug;
                      return (
                        <button
                          key={fig.slug}
                          type="button"
                          onClick={() => onSelectFigure(fig.slug)}
                          className="flex min-h-[108px] flex-col items-center justify-center rounded-md border p-2 text-center"
                          style={{
                            backgroundColor: active ? "var(--bg-elevated)" : "var(--bg-surface)",
                            borderColor: active ? "var(--domain-prophets)" : "var(--border-subtle)",
                          }}
                        >
                          <span className="font-mono-tabular mb-1 text-[9px]" style={{ color: "var(--domain-prophets)" }}>
                            #{fig.sequenceOrder}
                          </span>
                          {fig.medallionId && (
                            <ProphetMedallion medallionId={fig.medallionId} size={50} />
                          )}
                          <span
                            className="mt-1.5 w-full truncate text-[11px] font-medium"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {fig.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="relative space-y-2.5 pl-4">
                    <div
                      aria-hidden="true"
                      className="absolute bottom-2 left-[5px] top-2 w-[2px]"
                      style={{ backgroundColor: "var(--border-strong)" }}
                    />
                    {items.map((fig) => {
                      const domain = DOMAIN_META[fig.domain];
                      const active = selectedSlug === fig.slug;
                      const isStub = fig.verificationStatus === "seeded_pending";
                      return (
                        <button
                          key={fig.slug}
                          type="button"
                          onClick={() => onSelectFigure(fig.slug)}
                          className="relative flex w-full min-w-0 flex-col rounded-md border p-3 text-left"
                          style={{
                            backgroundColor: active ? "var(--bg-elevated)" : "var(--bg-surface)",
                            borderColor: active ? domain.cssVar : "var(--border-subtle)",
                            borderStyle: isStub ? "dashed" : "solid",
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="absolute -left-[15px] top-4 h-2.5 w-2.5 rounded-full border-2"
                            style={{
                              backgroundColor: isStub ? "var(--bg-canvas)" : domain.cssVar,
                              borderColor: domain.cssVar,
                            }}
                          />
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: domain.cssVar }}>
                                <DomainMarker domain={fig.domain} size={10} />
                                <span className="truncate">{domain.shortLabel}</span>
                              </div>
                              <div className="font-display mt-0.5 text-base font-semibold leading-snug" style={{ color: "var(--text-primary)" }}>
                                {fig.name}
                                {fig.honorific && (
                                  <span className="ml-1 text-xs font-normal" style={{ color: "var(--accent-primary)" }}>
                                    ({fig.honorific})
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-0.5">
                              {fig.arabicName && (
                                <span dir="rtl" lang="ar" className="font-arabic text-sm" style={{ color: "var(--text-secondary)" }}>
                                  {fig.arabicName}
                                </span>
                              )}
                              <div className="flex items-center gap-1 text-[10px]">
                                {bookmarks.has(fig.slug) && (
                                  <span style={{ color: "var(--accent-primary)" }} aria-label="Bookmarked">
                                    ★
                                  </span>
                                )}
                                {readSlugs.has(fig.slug) && (
                                  <span style={{ color: "var(--domain-scholars)" }} aria-label="Read">
                                    ✓
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="font-mono-tabular mt-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                            {formatFigureLifespan(fig, dualDate)}
                          </div>
                          <div className="mt-0.5 truncate text-[11px]" style={{ color: "var(--text-muted)" }}>
                            {fig.region} · {fig.civilization}
                          </div>
                          {fig.coreWorks.length > 0 && (
                            <div className="mt-1.5 truncate text-[11px]" style={{ color: "var(--text-secondary)" }}>
                              {fig.coreWorks[0]}
                            </div>
                          )}
                          <div className="mt-2 flex items-center justify-between text-[10px]">
                            <span
                              className="font-mono-tabular rounded px-1.5 py-0.5"
                              style={{
                                backgroundColor: isStub ? "transparent" : "var(--accent-soft)",
                                border: isStub ? "1px solid var(--border-subtle)" : "none",
                                color: isStub ? "var(--text-muted)" : "var(--accent-primary)",
                              }}
                            >
                              {isStub ? "Metadata stub" : `${fig.citationCount} primary source${fig.citationCount === 1 ? "" : "s"}`}
                            </span>
                            <span style={{ color: "var(--text-muted)" }}>Tap to read →</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
