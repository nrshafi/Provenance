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

test("browse places every figure once, with undated Arabic seals before antiquity", () => {
  const markup = renderToStaticMarkup(<Chronology {...props} year={null} compare={false} />);
  expect(markup.match(/<article/g)).toHaveLength(figures.length);
  const sequence = markup.split('<section id="prophetic-sequence">')[1]!.split("</section>")[0]!;
  expect(sequence.match(/dir="rtl" lang="ar"/g)).toHaveLength(24);
  expect(sequence.indexOf("Save Adam")).toBeLessThan(sequence.indexOf('Save Isa"'));
  expect(sequence).not.toContain('class="years"');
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
