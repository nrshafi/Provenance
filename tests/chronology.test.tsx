import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { compileDataset } from "../scripts/compile-data.ts";
import type { DataIndexPayload } from "../scripts/schema.ts";
import { buildDirectedEdges } from "../src/engine/lineage-graph.ts";
import { layoutBranches } from "../src/engine/influence-tree.ts";
import { Chronology } from "../src/components/Chronology.tsx";
import { parseUrlState, serializeUrlState } from "../src/engine/url-state.ts";

const { figures, eras } = JSON.parse(compileDataset(process.cwd()).indexJson) as DataIndexPayload;
const props = {
  eras,
  figures,
  dualDate: true,
  bookmarks: new Set<string>(),
  readSlugs: new Set<string>(),
  onSelectFigure() {},
  onToggleBookmark() {},
  onResetFilters() {},
  onYear() {},
};

test("the tree starts at Adam, keeps the sequence undated and reaches 2020", () => {
  const markup = renderToStaticMarkup(<Chronology {...props} year={null} compare={false} />);
  expect(markup.match(/<article/g)).toHaveLength(figures.length);
  expect(markup).toContain('id="node-adam"');
  expect(markup).toContain('data-link="adam:idris"');
  expect(markup).toContain('data-link="adam:nuh"');
  expect(markup).not.toContain('data-link="adam:hud"');
  expect(markup).toContain("Explore 3 connections for Adam");
  expect(markup).not.toContain('class="seal"');
  expect(markup).toContain('<div class="tree-end"><strong>2020 CE</strong>');
  const sequence = markup.split('<section id="prophetic-sequence">')[1]!.split("</section>")[0]!;
  expect(sequence.match(/lang="ar" dir="rtl"/g)).toHaveLength(24);
  expect(sequence.indexOf("Save Adam")).toBeLessThan(sequence.indexOf('Save Isa"'));
  expect(sequence).not.toContain('class="years"');
});

test("filtering Adam out never promotes another figure to root", () => {
  const filtered = figures.filter((figure) => figure.slug === "idris");
  const markup = renderToStaticMarkup(
    <Chronology {...props} figures={filtered} year={null} compare={false} />,
  );
  expect(markup).not.toContain('id="node-adam"');
  expect(markup).toContain('aria-label="Save Idris"');
  expect(markup).not.toContain("2020 CE");
});

test("comparison never includes the undated sequence and crosses the year boundary without 0", () => {
  for (const year of [-1, 1, 1000]) {
    const markup = renderToStaticMarkup(<Chronology {...props} year={year} compare />);
    expect(markup).not.toContain("Save Adam");
    expect(markup).toContain(`value="${year === -1 ? -1 : year - 1}"`);
    if (year === 1000) expect(markup).toContain("Save Ibn Sina");
  }
});

test("compare mode round trips and existing chart links open in compare", () => {
  expect(parseUrlState("").compare).toBe(false);
  for (const query of ["?compare=1", "?group=region", "?year=1000", "?zoom=macro"]) {
    const state = parseUrlState(query);
    expect(state.compare).toBe(true);
    expect(parseUrlState(serializeUrlState(state).slice(1))).toEqual(state);
  }
});

test("tree layouts draw exactly the recorded in-era links at both widths", () => {
  const edges = buildDirectedEdges(figures);
  for (const compact of [false, true]) {
    for (const era of eras) {
      const entries = figures.filter((f) => f.eraId === era.id);
      const { nodes, paths } = layoutBranches(entries, edges, compact);
      expect(paths.map(({ source, target }) => ({ source, target }))).toEqual(buildDirectedEdges(entries));
      expect(nodes.map((n) => n.figure.slug)).toEqual(entries.map((f) => f.slug));
      expect(paths.every((p) => !p.d.includes("NaN"))).toBe(true);
    }
  }
});

test("tree connectors meet measured labels, including wrapped names and forks", () => {
  const entries = figures.slice(0, 3);
  for (const width of [350, 960]) {
    const labels = new Map(entries.map((f, i) => [f.slug, { width: 100, height: 120 + i * 32 }]));
    const { nodes, paths } = layoutBranches(entries, buildDirectedEdges(entries), width < 740, {
      width,
      labels,
    });
    const [adam, idris, nuh] = nodes;
    const forks = paths.filter((p) => p.source === "adam");
    expect(new Set(forks.map((p) => p.d.split(" ")[0])).size).toBe(2);
    expect(forks[0]!.d).toStartWith(`M${adam!.x - 7.5} ${adam!.y + 66} `);
    expect(forks[0]!.d).toEndWith(`${idris!.x} ${idris!.y - 98} V${idris!.y - 82}`);
    expect(forks[1]!.d).toEndWith(`${nuh!.x} ${nuh!.y - 114} V${nuh!.y - 98}`);
    expect(paths[2]!.d).toBe(`M${idris!.x + 54} ${idris!.y} H${nuh!.x - 54}`);
  }
});

test("no horizontal connection passes through another label and overlapping long links use separate tracks", () => {
  const edges = buildDirectedEdges(figures);
  for (const compact of [false, true]) {
    for (const era of eras) {
      const { nodes, paths } = layoutBranches(
        figures.filter((f) => f.eraId === era.id),
        edges,
        compact,
      );
      const spans = paths.map((p) => {
        const a = nodes.find((n) => n.figure.slug === p.source)!;
        const b = nodes.find((n) => n.figure.slug === p.target)!;
        if (a.row === b.row) expect(Math.abs(nodes.indexOf(a) - nodes.indexOf(b))).toBe(1);
        else {
          const [landing, tip] = p.d.split(" ").slice(-2);
          expect((Number(tip!.slice(1)) - Number(landing)) * Math.sign(b.row - a.row)).toBeGreaterThanOrEqual(16);
        }
        return {
          first: Math.min(a.row, b.row),
          last: Math.max(a.row, b.row),
          track: p.d.match(/ L([\d.]+)/)?.[1],
        };
      });
      for (const { row } of nodes) {
        const tracks = spans.filter((s) => s.track && s.first <= row && s.last >= row).map((s) => s.track);
        expect(new Set(tracks).size).toBe(tracks.length);
      }
    }
  }
});
