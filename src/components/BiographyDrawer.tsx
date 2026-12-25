import { useEffect, useMemo, useState } from "react";
import type { CompactFigureIndexEntry, FigureRecord, LearningPath } from "../../scripts/schema.ts";
import { findContemporaries } from "../engine/contemporaries.ts";
import { findPathsContainingFigure } from "../engine/learning-paths.ts";
import type { ThemeMode } from "../engine/storage.ts";
import { formatFigureLifespan } from "../engine/timeline-math.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";
import { FigureEmblem } from "../svg/emblem-generator.ts";
import { ProphetMedallion } from "../svg/prophets/index.tsx";
import { downloadStudyCardSvg } from "../svg/study-card-svg.ts";

const GITHUB_REPO = "https://github.com/nrshafi/Provenance";

interface BiographyDrawerProps {
  slug: string;
  compact: CompactFigureIndexEntry | undefined;
  figurePath: string | undefined;
  allFigures: CompactFigureIndexEntry[];
  learningPaths: LearningPath[];
  figureCache: Map<string, FigureRecord>;
  dualDate: boolean;
  theme: ThemeMode;
  isBookmarked: boolean;
  isRead: boolean;
  onToggleBookmark: (slug: string) => void;
  onToggleRead: (slug: string) => void;
  onSelectFigure: (slug: string) => void;
  onTraceLineage: (slug: string) => void;
  onLocateOnMap: (slug: string) => void;
  onOpenPath: (pathId: string) => void;
  onClose: () => void;
}

export function BiographyDrawer({
  slug,
  compact,
  figurePath,
  allFigures,
  learningPaths,
  figureCache,
  dualDate,
  theme,
  isBookmarked,
  isRead,
  onToggleBookmark,
  onToggleRead,
  onSelectFigure,
  onTraceLineage,
  onLocateOnMap,
  onOpenPath,
  onClose,
}: BiographyDrawerProps) {
  const [record, setRecord] = useState<FigureRecord | null>(() => figureCache.get(slug) ?? null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const cached = figureCache.get(slug);
    if (cached) {
      setRecord(cached);
      setError(null);
      return;
    }
    if (!figurePath) {
      setRecord(null);
      setError(`No figure data file found for "${slug}".`);
      return;
    }
    let cancelled = false;
    setRecord(null);
    setError(null);

    fetch(figurePath)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<FigureRecord>;
      })
      .then((data) => {
        if (cancelled) return;
        figureCache.set(slug, data);
        setRecord(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load figure record.");
      });

    return () => {
      cancelled = true;
    };
  }, [slug, figurePath, figureCache]);

  const bySlug = useMemo(
    () => new Map(allFigures.map((f) => [f.slug, f])),
    [allFigures]
  );

  const contemporaries = useMemo(() => {
    const base = record ?? compact;
    if (!base) return [];
    return findContemporaries(base, allFigures, 10);
  }, [record, compact, allFigures]);

  const display = record ?? compact;
  const domainMeta = display ? DOMAIN_META[display.domain] : null;
  const isStub = display?.verificationStatus === "seeded_pending";
  const memberPaths = useMemo(
    () => findPathsContainingFigure(slug, learningPaths),
    [slug, learningPaths]
  );

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const disputeUrl = `${GITHUB_REPO}/issues/new?template=source-dispute.yml&title=${encodeURIComponent(
    `[Source Dispute] ${display?.name ?? slug}`
  )}`;
  const submitBioUrl = `${GITHUB_REPO}/issues/new?template=submit-biography.yml&title=${encodeURIComponent(
    `[Biography] ${display?.name ?? slug}`
  )}`;

  return (
    <div
      className="print-drawer-backdrop fixed inset-0 z-50 flex items-end justify-center md:items-stretch md:justify-end"
      style={{ backgroundColor: "var(--bg-overlay)" }}
      role="dialog"
      aria-modal="true"
      aria-label={display ? `${display.name} biography` : "Biography drawer"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="print-drawer-panel animate-sheet-in md:animate-drawer-in z-[60] flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t md:h-full md:max-h-none md:max-w-[540px] md:rounded-none md:border-l md:border-t-0"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-strong)",
        }}
      >
        {/* Mobile drag handle indicator */}
        <div className="no-print flex justify-center pt-2 md:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full" style={{ backgroundColor: "var(--border-strong)" }} />
        </div>

        {/* Drawer Header */}
        <div
          className="shrink-0 border-b px-4 py-3.5 md:px-6 md:py-4"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              {display &&
                (display.medallionId ? (
                  <ProphetMedallion medallionId={display.medallionId} size={62} />
                ) : (
                  <FigureEmblem
                    slug={display.slug}
                    name={display.name}
                    domain={display.domain}
                    eraId={display.eraId}
                    size={62}
                  />
                ))}
              <div className="min-w-0">
                {domainMeta && display && (
                  <div
                    className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider"
                    style={{ color: domainMeta.cssVar }}
                  >
                    <DomainMarker domain={display.domain} size={11} />
                    <span>{domainMeta.label}</span>
                  </div>
                )}
                <h2
                  className="font-display mt-1 text-xl font-semibold leading-tight md:text-2xl"
                  style={{ color: "var(--text-primary)" }}
                >
                  {display ? display.name : slug}
                  {display?.honorific && (
                    <span className="ml-1.5 text-sm font-normal" style={{ color: "var(--accent-primary)" }}>
                      ({display.honorific})
                    </span>
                  )}
                </h2>
                {display?.arabicName && (
                  <div className="mt-0.5 text-left">
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic inline-block text-lg"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {display.arabicName}
                    </span>
                  </div>
                )}
                {display && (
                  <div className="font-mono-tabular mt-1.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                    {formatFigureLifespan(display, dualDate)}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close biography drawer"
              className="no-print flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded border text-sm"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              ✕
            </button>
          </div>

          {display && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className="font-mono-tabular rounded px-2 py-0.5 font-medium"
                style={{
                  backgroundColor: isStub ? "transparent" : "var(--accent-soft)",
                  border: isStub ? "1px solid var(--border-strong)" : "none",
                  color: isStub ? "var(--text-muted)" : "var(--accent-primary)",
                }}
              >
                {isStub ? "Seeded stub · Pending citations" : "Primary verified"}
              </span>
              <span className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>
                {display.region}
              </span>
              <span className="rounded border px-2 py-0.5" style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>
                {display.civilization}
              </span>
            </div>
          )}

          {/* Action bar */}
          <div className="no-print mt-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleBookmark(slug)}
              aria-pressed={isBookmarked}
              className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium"
              style={{
                backgroundColor: isBookmarked ? "var(--accent-soft)" : "var(--bg-canvas)",
                borderColor: isBookmarked ? "var(--accent-primary)" : "var(--border-subtle)",
                color: isBookmarked ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              {isBookmarked ? "★ Saved" : "☆ Save"}
            </button>
            <button
              type="button"
              onClick={() => onToggleRead(slug)}
              aria-pressed={isRead}
              className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium"
              style={{
                backgroundColor: isRead ? "var(--accent-soft)" : "var(--bg-canvas)",
                borderColor: isRead ? "var(--domain-scholars)" : "var(--border-subtle)",
                color: isRead ? "var(--domain-scholars)" : "var(--text-secondary)",
              }}
            >
              {isRead ? "✓ Read" : "Mark read"}
            </button>
            {record && (
              <button
                type="button"
                onClick={() => downloadStudyCardSvg(record, contemporaries, dualDate, theme)}
                className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Export SVG
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              Print
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              {copied ? "Copied link" : "Copy link"}
            </button>
            <button
              type="button"
              onClick={() => onTraceLineage(slug)}
              className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-strong)",
                color: "var(--accent-primary)",
              }}
            >
              Trace lineage
            </button>
            {display?.coordinates && (
              <button
                type="button"
                onClick={() => onLocateOnMap(slug)}
                className="min-h-[34px] rounded border px-2.5 text-[11px] font-medium"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  borderColor: "var(--border-strong)",
                  color: "var(--accent-primary)",
                }}
              >
                Locate on map
              </button>
            )}
          </div>

          {memberPaths.length > 0 && (
            <div className="no-print mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="font-mono-tabular text-[10px] uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Guided paths
              </span>
              {memberPaths.map((lp) => (
                <button
                  key={lp.id}
                  type="button"
                  onClick={() => onOpenPath(lp.id)}
                  className="rounded border px-2 py-0.5 text-[10.5px] font-medium"
                  style={{
                    backgroundColor: "var(--accent-soft)",
                    borderColor: "var(--accent-primary)",
                    color: "var(--accent-primary)",
                  }}
                >
                  {lp.title} →
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 md:px-6 md:py-5">
          {error && (
            <div
              className="rounded border p-4 text-xs"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--domain-rulers)",
                color: "var(--text-primary)",
              }}
            >
              Could not load biography details: {error}
            </div>
          )}

          {!record && !error && (
            <div className="space-y-3 py-4" aria-live="polite">
              <div className="h-4 w-1/3 rounded" style={{ backgroundColor: "var(--bg-elevated)" }} />
              <div className="h-16 w-full rounded" style={{ backgroundColor: "var(--bg-surface)" }} />
              <div className="h-16 w-full rounded" style={{ backgroundColor: "var(--bg-surface)" }} />
            </div>
          )}

          {record && record.verificationStatus === "primary_verified" && record.brief && (
            <section className="space-y-3.5">
              {[
                { label: "Who they were", text: record.brief.whoTheyWere },
                { label: "What they contributed", text: record.brief.whatTheyContributed },
                { label: "Why they are still known", text: record.brief.whyStillKnown },
                { label: "How they shaped later life", text: record.brief.shapedLaterLife },
              ].map((block) => (
                <div
                  key={block.label}
                  className="rounded-md border p-3.5"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    borderLeftWidth: "3px",
                    borderLeftColor: domainMeta?.cssVar ?? "var(--accent-primary)",
                  }}
                >
                  <h3
                    className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-wider"
                    style={{ color: domainMeta?.cssVar ?? "var(--accent-primary)" }}
                  >
                    {block.label}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed" style={{ color: "var(--text-primary)" }}>
                    {block.text}
                  </p>
                </div>
              ))}
            </section>
          )}

          {record && record.verificationStatus === "seeded_pending" && (
            <section
              className="rounded-md border border-dashed p-4"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent-primary)" }}>
                Metadata-only stub · zero generated prose
              </div>
              <p className="mt-2 text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Provenance never auto-writes or infers biographies for seeded records. Verified dates and catalog metadata are displayed here until a primary-cited entry is reviewed and merged via GitHub Issues.
              </p>
              {record.wikidataId && (
                <p className="font-mono-tabular mt-2 text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Catalog ID: {record.wikidataId}
                </p>
              )}
              <a
                href={submitBioUrl}
                target="_blank"
                rel="noreferrer"
                className="no-print mt-3 inline-flex min-h-[38px] items-center rounded border px-3 text-xs font-medium"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  borderColor: "var(--accent-primary)",
                  color: "var(--accent-primary)",
                }}
              >
                Submit primary-cited biography →
              </a>
            </section>
          )}

          {/* Core works */}
          {display && display.coreWorks.length > 0 && (
            <section>
              <h3 className="font-mono-tabular mb-2 text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Core works & milestones
              </h3>
              <ul className="space-y-1.5">
                {display.coreWorks.map((work) => (
                  <li
                    key={work}
                    className="rounded border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {work}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Lived Alongside / Contemporaries */}
          <section>
            <h3 className="font-mono-tabular mb-2 text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Lived alongside
            </h3>
            {display?.dateKind === "sequence_only" ? (
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Sequence-only Prophetic record. No overlapping calendar dates are calculated for undated Prophets.
              </p>
            ) : contemporaries.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                No overlapping dated figures recorded in this release.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {contemporaries.map(({ figure, overlap }) => (
                  <button
                    key={figure.slug}
                    type="button"
                    onClick={() => onSelectFigure(figure.slug)}
                    className="flex min-h-[34px] items-center gap-1.5 rounded border px-2.5 py-1 text-left text-[11px] transition-colors hover:border-[var(--accent-primary)]"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <DomainMarker domain={figure.domain} size={10} />
                    <span className="font-medium">{figure.name}</span>
                    <span className="font-mono-tabular text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {overlap.approximate ? "~" : ""}
                      {overlap.overlapYears}y
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Historical connections (data ready for Phase 2 Lineage Graph) */}
          {display && (display.influencedBy.length > 0 || display.influenced.length > 0) && (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {display.influencedBy.length > 0 && (
                <div>
                  <h3 className="font-mono-tabular mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    Preceded & influenced by
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {display.influencedBy.map((refSlug) => {
                      const target = bySlug.get(refSlug);
                      if (!target) return null;
                      return (
                        <button
                          key={refSlug}
                          type="button"
                          onClick={() => onSelectFigure(refSlug)}
                          className="rounded border px-2 py-1 text-[11px]"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          ← {target.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {display.influenced.length > 0 && (
                <div>
                  <h3 className="font-mono-tabular mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    Shaped & influenced
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {display.influenced.map((refSlug) => {
                      const target = bySlug.get(refSlug);
                      if (!target) return null;
                      return (
                        <button
                          key={refSlug}
                          type="button"
                          onClick={() => onSelectFigure(refSlug)}
                          className="rounded border px-2 py-1 text-[11px]"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {target.name} →
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Primary Sources & Citations */}
          {record && (
            <section className="border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-mono-tabular text-[10.5px] font-semibold uppercase tracking-wider" style={{ color: "var(--accent-primary)" }}>
                  Primary sources ({record.citations.length})
                </h3>
                <a
                  href={disputeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="no-print text-[11px] underline"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Report source dispute
                </a>
              </div>
              {record.citations.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  No primary citations attached yet.
                </p>
              ) : (
                <ol className="space-y-2">
                  {record.citations.map((cit, idx) => (
                    <li
                      key={`${cit.title}-${idx}`}
                      className="rounded border p-2.5 text-xs"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                          {cit.title}
                        </span>
                        <span className="font-mono-tabular rounded px-1.5 py-0.5 text-[9.5px] uppercase" style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-muted)" }}>
                          {cit.sourceType.replace(/_/g, " ")}
                        </span>
                      </div>
                      {cit.author && (
                        <div className="mt-0.5 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                          {cit.author}
                        </div>
                      )}
                      <div className="font-mono-tabular mt-1 text-[10.5px]" style={{ color: "var(--text-muted)" }}>
                        {cit.location}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
