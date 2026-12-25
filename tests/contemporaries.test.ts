import { describe, expect, test } from "bun:test";
import type { CompactFigureIndexEntry } from "../scripts/schema.ts";
import {
  computeLifespanOverlap,
  findContemporaries,
  findFiguresAliveInYear,
} from "../src/engine/contemporaries.ts";

function makeEntry(
  overrides: Partial<CompactFigureIndexEntry> & Pick<CompactFigureIndexEntry, "slug" | "name">
): CompactFigureIndexEntry {
  return {
    transliterations: [],
    domain: "scientists_inventors",
    eraId: "golden-age",
    region: "Global",
    civilization: "Test",
    dateKind: "dated",
    birthYear: 1000,
    deathYear: 1050,
    verificationStatus: "primary_verified",
    coreWorks: [],
    citationCount: 1,
    influencedBy: [],
    influenced: [],
    ...overrides,
  };
}

describe("contemporaries overlap engine", () => {
  const ibnSina = makeEntry({ slug: "ibn-sina", name: "Ibn Sina", birthYear: 980, deathYear: 1037 });
  const ibnAlHaytham = makeEntry({ slug: "ibn-al-haytham", name: "Ibn al-Haytham", birthYear: 965, deathYear: 1040 });
  const newton = makeEntry({ slug: "newton", name: "Newton", birthYear: 1643, deathYear: 1727 });
  const augustus = makeEntry({ slug: "augustus", name: "Augustus", birthYear: -63, deathYear: 14, eraId: "classical-antiquity" });
  const crossingSpan = makeEntry({ slug: "cross", name: "Crossing", birthYear: -2, deathYear: 2, eraId: "classical-antiquity" });
  const deathAnchored = makeEntry({ slug: "euclid", name: "Euclid", birthYear: null, deathYear: -270, eraId: "classical-antiquity" });
  const prophetSeq = makeEntry({
    slug: "ibrahim",
    name: "Ibrahim",
    domain: "prophets_sahabah",
    eraId: "prophetic-sequence",
    dateKind: "sequence_only",
    sequenceOrder: 6,
    birthYear: null,
    deathYear: null,
  });

  test("computes exact overlap for concurrent figures", () => {
    const overlap = computeLifespanOverlap(ibnSina, ibnAlHaytham);
    expect(overlap).not.toBeNull();
    expect(overlap?.startYear).toBe(980);
    expect(overlap?.endYear).toBe(1037);
    expect(overlap?.overlapYears).toBe(58);
    expect(overlap?.approximate).toBe(false);
  });

  test("crosses BCE/CE boundary without a phantom year 0", () => {
    // Years -2, -1, 1, 2 => exactly 4 historical years
    const overlap = computeLifespanOverlap(augustus, crossingSpan);
    expect(overlap).not.toBeNull();
    expect(overlap?.overlapYears).toBe(4);
    expect(overlap?.startYear).toBe(-2);
    expect(overlap?.endYear).toBe(2);
  });

  test("returns null for disjoint spans and excludes sequence_only records", () => {
    expect(computeLifespanOverlap(ibnSina, newton)).toBeNull();
    expect(computeLifespanOverlap(prophetSeq, ibnSina)).toBeNull();
    expect(findContemporaries(prophetSeq, [ibnSina, augustus])).toEqual([]);

    const matches = findContemporaries(ibnSina, [ibnSina, ibnAlHaytham, newton, prophetSeq]);
    expect(matches.map((m) => m.figure.slug)).toEqual(["ibn-al-haytham"]);
  });

  test("marks death-year-anchored overlaps as approximate", () => {
    const ancientPeer = makeEntry({ slug: "arch", name: "Arch", birthYear: -287, deathYear: -212, eraId: "classical-antiquity" });
    const overlap = computeLifespanOverlap(deathAnchored, ancientPeer);
    expect(overlap).not.toBeNull();
    expect(overlap?.approximate).toBe(true);
    expect(overlap?.endYear).toBe(-270);
  });

  test("findFiguresAliveInYear excludes year 0 and sequence_only records", () => {
    expect(findFiguresAliveInYear(0, [augustus])).toEqual([]);
    const alive1000 = findFiguresAliveInYear(1000, [ibnSina, ibnAlHaytham, newton, prophetSeq]);
    expect(alive1000.map((f) => f.slug).sort()).toEqual(["ibn-al-haytham", "ibn-sina"]);
  });
});
