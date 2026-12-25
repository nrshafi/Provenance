import { describe, expect, test } from "bun:test";
import type { CompactFigureIndexEntry, LearningPath } from "../scripts/schema.ts";
import {
  computePathProgress,
  findPathsContainingFigure,
  resolveLearningPathSteps,
} from "../src/engine/learning-paths.ts";
import { DEFAULT_URL_STATE, parseUrlState, serializeUrlState } from "../src/engine/url-state.ts";

const samplePath: LearningPath = {
  id: "sample-path",
  title: "Sample Journey",
  subtitle: "Three key scholars.",
  themeTag: "Science",
  recommendedView: "lineage",
  estimatedMinutes: 6,
  steps: [
    { slug: "euclid", focusNote: "Geometry" },
    { slug: "al-khwarizmi", focusNote: "Algebra" },
    { slug: "newton", focusNote: "Mechanics" },
  ],
};

const sampleFigs: CompactFigureIndexEntry[] = [
  {
    slug: "euclid",
    name: "Euclid",
    transliterations: [],
    domain: "scientists_inventors",
    eraId: "classical-antiquity",
    region: "Egypt (Alexandria)",
    civilization: "Hellenistic",
    dateKind: "dated",
    birthYear: null,
    deathYear: -270,
    verificationStatus: "primary_verified",
    coreWorks: ["Elements"],
    citationCount: 1,
    influencedBy: [],
    influenced: ["al-khwarizmi"],
  },
  {
    slug: "al-khwarizmi",
    name: "Al-Khwarizmi",
    transliterations: [],
    domain: "scientists_inventors",
    eraId: "golden-age",
    region: "Iraq (Baghdad)",
    civilization: "Abbasid",
    dateKind: "dated",
    birthYear: 780,
    deathYear: 850,
    verificationStatus: "primary_verified",
    coreWorks: ["Al-Jabr"],
    citationCount: 1,
    influencedBy: ["euclid"],
    influenced: ["newton"],
  },
];

describe("learning paths engine & url-state phase 2", () => {
  test("resolves steps and computes completion progress and next unread index", () => {
    const read = new Set(["euclid"]);
    const resolved = resolveLearningPathSteps(samplePath, sampleFigs, read);
    expect(resolved.length).toBe(3);
    expect(resolved[0]!.isRead).toBe(true);
    expect(resolved[0]!.figure?.name).toBe("Euclid");
    expect(resolved[2]!.figure).toBeUndefined();

    const progress = computePathProgress(samplePath, read);
    expect(progress.completedCount).toBe(1);
    expect(progress.totalCount).toBe(3);
    expect(progress.percent).toBe(33);
    expect(progress.isComplete).toBe(false);
    expect(progress.nextUnreadIndex).toBe(1);

    const allRead = computePathProgress(samplePath, new Set(["euclid", "al-khwarizmi", "newton"]));
    expect(allRead.isComplete).toBe(true);
    expect(allRead.nextUnreadIndex).toBeNull();
    expect(allRead.percent).toBe(100);

    expect(findPathsContainingFigure("al-khwarizmi", [samplePath]).length).toBe(1);
    expect(findPathsContainingFigure("unknown", [samplePath]).length).toBe(0);
  });

  test("round-trips lineage, map, path, and focus URL state", () => {
    const parsedLineage = parseUrlState("?view=lineage&focus=al-khwarizmi&path=optics-algebra-physics&dual=1");
    expect(parsedLineage.view).toBe("lineage");
    expect(parsedLineage.focus).toBe("al-khwarizmi");
    expect(parsedLineage.path).toBe("optics-algebra-physics");
    expect(parsedLineage.dualDate).toBe(true);

    const serialized = serializeUrlState(parsedLineage);
    expect(serialized).toBe("/?view=lineage&dual=1&path=optics-algebra-physics&focus=al-khwarizmi");

    const parsedMap = parseUrlState("?view=map&focus=ibn-sina");
    expect(parsedMap.view).toBe("map");
    expect(parsedMap.focus).toBe("ibn-sina");

    const deepLink = parseUrlState("?dual=1", "/figure/ibn-sina");
    expect(deepLink.figure).toBe("ibn-sina");
    expect(deepLink.view).toBe(DEFAULT_URL_STATE.view);

    const badParams = parseUrlState("?view=invalid&path=../bad&focus=not%20valid");
    expect(badParams.view).toBe("timeline");
    expect(badParams.path).toBeNull();
    expect(badParams.focus).toBeNull();
  });
});
