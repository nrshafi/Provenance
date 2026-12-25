import type { CompactFigureIndexEntry, LearningPath, LearningPathStep } from "../../scripts/schema.ts";

export interface ResolvedPathStep {
  index: number;
  step: LearningPathStep;
  figure: CompactFigureIndexEntry | undefined;
  isRead: boolean;
}

export interface LearningPathProgress {
  completedCount: number;
  totalCount: number;
  percent: number;
  isComplete: boolean;
  nextUnreadIndex: number | null;
}

export function resolveLearningPathSteps(
  path: LearningPath,
  allFigures: CompactFigureIndexEntry[],
  readSlugs: Set<string> = new Set()
): ResolvedPathStep[] {
  const bySlug = new Map(allFigures.map((f) => [f.slug, f]));
  return path.steps.map((step, index) => ({
    index,
    step,
    figure: bySlug.get(step.slug),
    isRead: readSlugs.has(step.slug),
  }));
}

export function computePathProgress(
  path: LearningPath,
  readSlugs: Set<string>
): LearningPathProgress {
  const totalCount = path.steps.length;
  let completedCount = 0;
  let nextUnreadIndex: number | null = null;

  path.steps.forEach((step, idx) => {
    if (readSlugs.has(step.slug)) {
      completedCount += 1;
    } else if (nextUnreadIndex === null) {
      nextUnreadIndex = idx;
    }
  });

  const percent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  return {
    completedCount,
    totalCount,
    percent,
    isComplete: totalCount > 0 && completedCount === totalCount,
    nextUnreadIndex,
  };
}

export function findPathsContainingFigure(
  slug: string,
  paths: LearningPath[]
): LearningPath[] {
  return paths.filter((p) => p.steps.some((step) => step.slug === slug));
}
