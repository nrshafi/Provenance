import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { compileDataset } from "../scripts/compile-data.ts";
import type { DataIndexPayload } from "../scripts/schema.ts";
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
  expect(markup.match(/class="tree-root"/g)).toHaveLength(1);
  expect(markup.match(/class="twig"/g)).toHaveLength(figures.length - 1);
  expect(markup.split('class="branches"')[0]).toContain('aria-label="Save Adam"');
  expect(markup).toContain('<div class="tree-end"><strong>2020 CE</strong>');
  const sequence = markup.split('<section id="prophetic-sequence">')[1]!.split("</section>")[0]!;
  expect(sequence.match(/dir="rtl" lang="ar"/g)).toHaveLength(24);
  expect(sequence.indexOf("Save Adam")).toBeLessThan(sequence.indexOf('Save Isa"'));
  expect(sequence).not.toContain('class="years"');
});

test("filtering Adam out never promotes another figure to root", () => {
  const filtered = figures.filter((figure) => figure.slug === "idris");
  const markup = renderToStaticMarkup(<Chronology {...props} figures={filtered} year={null} compare={false} />);
  expect(markup).not.toContain('class="tree-root"');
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
