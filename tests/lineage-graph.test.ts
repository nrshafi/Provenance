import { describe, expect, test } from "bun:test";
import type { CompactFigureIndexEntry } from "../scripts/schema.ts";
import { lintDataset } from "../scripts/lint-data.ts";
import {
  buildDirectedEdges,
  buildEdgeBezierPath,
  collectAncestors,
  collectDescendants,
  computeLineageLayout,
  findShortestLineagePath,
  getTopLineageHubs,
} from "../src/engine/lineage-graph.ts";

function makeCompact(overrides: Partial<CompactFigureIndexEntry> & { slug: string; name: string }): CompactFigureIndexEntry {
  return {
    transliterations: [],
    domain: "scientists_inventors",
    eraId: "golden-age",
    region: "Iraq (Baghdad)",
    civilization: "Abbasid",
    dateKind: "dated",
    birthYear: 800,
    deathYear: 860,
    verificationStatus: "primary_verified",
    coreWorks: [],
    citationCount: 1,
    influencedBy: [],
    influenced: [],
    ...overrides,
  };
}

describe("lineage graph engine", () => {
  test("deduplicates union of influenced and influencedBy and removes self-loops", () => {
    const figs = [
      makeCompact({ slug: "a", name: "A", influenced: ["b", "a", "missing"], influencedBy: [] }),
      makeCompact({ slug: "b", name: "B", influencedBy: ["a"], influenced: ["c"] }),
      makeCompact({ slug: "c", name: "C", influencedBy: ["b"] }),
    ];
    const edges = buildDirectedEdges(figs);
    expect(edges).toEqual([
      { source: "a", target: "b" },
      { source: "b", target: "c" },
    ]);
  });

  test("collectAncestors and collectDescendants are cycle-safe", () => {
    const edges = [
      { source: "a", target: "b" },
      { source: "b", target: "c" },
      { source: "c", target: "a" },
    ];
    const anc = collectAncestors("b", edges, 4);
    expect(anc.get("a")).toBe(1);
    expect(anc.get("c")).toBe(2);
    expect(anc.has("b")).toBe(false);

    const desc = collectDescendants("b", edges, 4);
    expect(desc.get("c")).toBe(1);
    expect(desc.get("a")).toBe(2);
    expect(desc.has("b")).toBe(false);
  });

  test("finds shortest lineage chain across real dataset", () => {
    const lint = lintDataset({ rootDir: process.cwd() });
    expect(lint.ok).toBe(true);
    const compact: CompactFigureIndexEntry[] = lint.records.map((r) => ({
      slug: r.slug,
      name: r.name,
      domain: r.domain,
      eraId: r.eraId,
      region: r.region,
      civilization: r.civilization,
      transliterations: r.transliterations,
      dateKind: r.dateKind,
      sequenceOrder: r.sequenceOrder,
      birthYear: r.birthYear,
      deathYear: r.deathYear,
      verificationStatus: r.verificationStatus,
      coreWorks: r.coreWorks,
      citationCount: r.citations.length,
      influencedBy: r.influencedBy,
      influenced: r.influenced,
      coordinates: r.coordinates,
    }));
    const edges = buildDirectedEdges(compact);
    const chain = findShortestLineagePath("euclid", "newton", edges);
    expect(chain).not.toBeNull();
    expect(chain?.[0]).toBe("euclid");
    expect(chain?.[chain.length - 1]).toBe("newton");
    expect((chain?.length ?? 0)).toBeGreaterThanOrEqual(2);

    const multiHop = findShortestLineagePath("euclid", "einstein", edges);
    expect(multiHop).not.toBeNull();
    expect(multiHop?.[0]).toBe("euclid");
    expect(multiHop?.[multiHop.length - 1]).toBe("einstein");
    expect((multiHop?.length ?? 0)).toBeGreaterThanOrEqual(3);

    const hubs = getTopLineageHubs(compact, edges, 5);
    expect(hubs.length).toBe(5);
    expect(hubs[0]!.totalDegree).toBeGreaterThanOrEqual(hubs[4]!.totalDegree);

    const ego = computeLineageLayout(compact, compact, {
      scope: "ego",
      focusSlug: "al-khwarizmi",
      maxHops: 2,
      eras: lint.eras ?? [],
    });
    const focusNode = ego.nodes.find((n) => n.figure.slug === "al-khwarizmi");
    expect(focusNode?.depth).toBe(0);
    expect(ego.nodes.some((n) => n.depth < 0)).toBe(true);
    expect(ego.nodes.some((n) => n.depth > 0)).toBe(true);

    const allLayout = computeLineageLayout(compact, compact, {
      scope: "all",
      focusSlug: null,
      maxHops: 2,
      eras: lint.eras ?? [],
    });
    expect(allLayout.nodes.length).toBe(98);
    expect(allLayout.isolatedCount).toBe(14);
    expect(allLayout.edges.length).toBe(edges.length);

    const samplePath = buildEdgeBezierPath({ x: 40, y: 80 }, { x: 300, y: 120 });
    expect(samplePath.startsWith("M ")).toBe(true);
    expect(samplePath.includes(" C ")).toBe(true);
  });
});
