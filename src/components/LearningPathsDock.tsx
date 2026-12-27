import { useMemo, useState } from "react";
import type { CompactFigureIndexEntry, LearningPath } from "../../scripts/schema.ts";
import { computePathProgress, resolveLearningPathSteps } from "../engine/learning-paths.ts";
import { formatFigureLifespan } from "../engine/timeline-math.ts";
import type { ViewMode } from "../engine/url-state.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";

interface LearningPathsDockProps {
  paths: LearningPath[];
  activePathId: string | null;
  allFigures: CompactFigureIndexEntry[];
  readSlugs: Set<string>;
  dualDate: boolean;
  isOpen: boolean;
  onSelectPath: (id: string | null) => void;
  onOpenStep: (slug: string, figure: CompactFigureIndexEntry | undefined, recommendedView: ViewMode) => void;
  onOpenRecommendedView: (view: ViewMode, focusSlug: string | null) => void;
  onToggleRead: (slug: string) => void;
  onClose: () => void;
}

const VIEW_LABELS: Record<ViewMode, string> = {
  timeline: "Timeline",
  lineage: "Lineage",
  map: "Map",
  grid: "Grid",
};

export function LearningPathsDock({
  paths,
  activePathId,
  allFigures,
  readSlugs,
  dualDate,
  isOpen,
  onSelectPath,
  onOpenStep,
  onOpenRecommendedView,
  onToggleRead,
  onClose,
}: LearningPathsDockProps) {
  const [stepCursor, setStepCursor] = useState(0);

  const activePath = useMemo(
    () => (activePathId ? paths.find((p) => p.id === activePathId) : undefined),
    [activePathId, paths]
  );

  const resolvedSteps = useMemo(
    () => (activePath ? resolveLearningPathSteps(activePath, allFigures, readSlugs) : []),
    [activePath, allFigures, readSlugs]
  );

  const progress = useMemo(
    () => (activePath ? computePathProgress(activePath, readSlugs) : null),
    [activePath, readSlugs]
  );

  if (!isOpen) return null;

  const clampedCursor = resolvedSteps.length > 0 ? Math.min(stepCursor, resolvedSteps.length - 1) : 0;
  const currentStep = resolvedSteps[clampedCursor];

  return (
    <div
      className="paths no-print pointer-events-none fixed inset-0 z-40 flex items-end justify-center md:justify-end md:p-4"
      aria-live="polite"
    >
      {/* Mobile backdrop */}
      <div
        className="pointer-events-auto fixed inset-0 md:hidden"
        style={{ backgroundColor: "var(--bg-overlay)" }}
        onClick={onClose}
        aria-hidden="true"
      />

      <section
        role="region"
        aria-label="Guided Learning Paths"
        className="pointer-events-auto animate-sheet-in md:animate-drawer-in relative z-10 flex max-h-[72dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t shadow-xl md:max-h-[79dvh] md:w-[450px] md:rounded-lg md:border"
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-strong)",
        }}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {activePath && (
              <button
                type="button"
                onClick={() => {
                  onSelectPath(null);
                  setStepCursor(0);
                }}
                aria-label="Back to all learning paths"
                className="min-h-[30px] rounded border px-2 text-[11px]"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
              >
                ← Tracks
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-display truncate text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                {activePath ? activePath.title : "Guided Learning Paths"}
              </h2>
              <div className="font-mono-tabular text-[10px]" style={{ color: "var(--text-muted)" }}>
                {activePath && progress
                  ? `${progress.completedCount}/${progress.totalCount} read · ${activePath.estimatedMinutes} min`
                  : `${paths.length} curated primary-verified tracks`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close learning paths dock"
            className="flex min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded border text-xs"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {!activePath ? (
            <ul className="space-y-2.5">
              {paths.map((lp) => {
                const p = computePathProgress(lp, readSlugs);
                return (
                  <li key={lp.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPath(lp.id);
                        setStepCursor(p.nextUnreadIndex ?? 0);
                      }}
                      className="flex w-full flex-col rounded-md border p-3 text-left transition-colors hover:border-[var(--accent-primary)]"
                      style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span className="font-mono-tabular font-semibold uppercase tracking-wider" style={{ color: "var(--accent-primary)" }}>
                          {lp.themeTag}
                        </span>
                        <span className="font-mono-tabular rounded border px-1.5 py-0.5" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
                          {VIEW_LABELS[lp.recommendedView]} · {lp.estimatedMinutes}m
                        </span>
                      </div>
                      <div className="font-display mt-1 text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                        {lp.title}
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-snug" style={{ color: "var(--text-secondary)" }}>
                        {lp.subtitle}
                      </p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: "var(--bg-elevated)" }}>
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${p.percent}%`,
                              backgroundColor: p.isComplete ? "var(--domain-scholars)" : "var(--accent-primary)",
                            }}
                          />
                        </div>
                        <span className="font-mono-tabular shrink-0 text-[10px]" style={{ color: "var(--text-muted)" }}>
                          {p.completedCount}/{p.totalCount}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-[11.5px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {activePath.subtitle}
                </p>
                {progress && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: "var(--bg-elevated)" }}>
                      <div
                        className="h-full transition-all"
                        style={{
                          width: `${progress.percent}%`,
                          backgroundColor: progress.isComplete ? "var(--domain-scholars)" : "var(--accent-primary)",
                        }}
                      />
                    </div>
                    <span className="font-mono-tabular text-[10px]" style={{ color: "var(--accent-primary)" }}>
                      {progress.percent}%
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onOpenRecommendedView(activePath.recommendedView, currentStep?.step.slug ?? null)
                  }
                  className="mt-2.5 min-h-[32px] w-full rounded border px-3 text-[11px] font-medium"
                  style={{
                    borderColor: "var(--accent-primary)",
                    backgroundColor: "var(--accent-soft)",
                    color: "var(--accent-primary)",
                  }}
                >
                  Open in {VIEW_LABELS[activePath.recommendedView]} view →
                </button>
              </div>

              <ol className="space-y-2">
                {resolvedSteps.map((item) => {
                  const isCurrent = item.index === clampedCursor;
                  const fig = item.figure;
                  const meta = fig ? DOMAIN_META[fig.domain] : null;
                  return (
                    <li key={item.step.slug}>
                      <button
                        type="button"
                        onClick={() => {
                          setStepCursor(item.index);
                          onOpenStep(item.step.slug, fig, activePath.recommendedView);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-md border p-2.5 text-left transition-colors"
                        style={{
                          backgroundColor: isCurrent ? "var(--bg-elevated)" : "var(--bg-surface)",
                          borderColor: isCurrent ? "var(--accent-primary)" : "var(--border-subtle)",
                        }}
                      >
                        <span
                          className="font-mono-tabular mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold"
                          style={{
                            borderColor: item.isRead ? "var(--domain-scholars)" : "var(--border-strong)",
                            backgroundColor: item.isRead ? "var(--accent-soft)" : "var(--bg-canvas)",
                            color: item.isRead ? "var(--domain-scholars)" : "var(--text-secondary)",
                          }}
                        >
                          {item.isRead ? "✓" : item.index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {fig && <DomainMarker domain={fig.domain} size={10} />}
                            <span className="truncate font-display text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
                              {fig?.name ?? item.step.slug}
                            </span>
                            {meta && (
                              <span className="font-mono-tabular ml-auto shrink-0 text-[9.5px]" style={{ color: "var(--text-muted)" }}>
                                {fig ? formatFigureLifespan(fig, dualDate) : ""}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug" style={{ color: "var(--text-secondary)" }}>
                            {item.step.focusNote}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>

        {/* Stepper footer when a path is active */}
        {activePath && currentStep && (
          <div
            className="flex shrink-0 items-center justify-between gap-2 border-t px-3.5 py-2.5"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <button
              type="button"
              disabled={clampedCursor === 0}
              onClick={() => {
                const prevIdx = Math.max(0, clampedCursor - 1);
                setStepCursor(prevIdx);
                const prev = resolvedSteps[prevIdx];
                if (prev) onOpenStep(prev.step.slug, prev.figure, activePath.recommendedView);
              }}
              className="min-h-[34px] rounded border px-3 text-[11px] font-medium disabled:opacity-40"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => {
                if (!readSlugs.has(currentStep.step.slug)) {
                  onToggleRead(currentStep.step.slug);
                }
                if (clampedCursor < resolvedSteps.length - 1) {
                  const nextIdx = clampedCursor + 1;
                  setStepCursor(nextIdx);
                  const next = resolvedSteps[nextIdx];
                  if (next) onOpenStep(next.step.slug, next.figure, activePath.recommendedView);
                }
              }}
              className="min-h-[34px] rounded border px-3 text-[11px] font-medium"
              style={{
                borderColor: "var(--accent-primary)",
                backgroundColor: "var(--accent-soft)",
                color: "var(--accent-primary)",
              }}
            >
              {clampedCursor < resolvedSteps.length - 1
                ? currentStep.isRead
                  ? "Next step →"
                  : "Mark read & Next →"
                : currentStep.isRead
                  ? "Track completed"
                  : "Mark read & Finish"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
