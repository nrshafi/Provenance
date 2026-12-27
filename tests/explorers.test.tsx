import { MapConnection, mappedPerson } from "../src/components/MapConnection.tsx";
import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { compileDataset } from "../scripts/compile-data.ts";
import type { DataIndexPayload } from "../scripts/schema.ts";
import { clusterMapFigures, MAP_WIDTH, MAP_HEIGHT } from "../src/engine/world-map.ts";
import { LineageView } from "../src/components/LineageView.tsx";
import { WorldMapView } from "../src/components/WorldMapView.tsx";

const { figures, eras } = JSON.parse(compileDataset(process.cwd()).indexJson) as DataIndexPayload;
const shared = {
  figures,
  eras,
  allFigures: figures,
  focusSlug: "ibn-sina",
  selectedSlug: null,
  dualDate: false,
  readSlugs: new Set<string>(),
  bookmarks: new Set<string>(),
  onChangeFocus() {},
  onSelectFigure() {},
  onResetFilters() {},
  onTraceLineage() {},
  onLocateOnMap() {},
};

test("desktop and phone pin spacing preserves every dated record without overlapping centers", () => {
  for (const width of [390, 980, 1440]) {
    const radius = (34 * MAP_WIDTH) / width;
    const { clusters, plottedCount } = clusterMapFigures(figures, 1, MAP_WIDTH, MAP_HEIGHT, radius);
    expect(new Set(clusters.flatMap((c) => c.figures.map((f) => f.slug))).size).toBe(plottedCount);
    expect(
      clusters.every((c, i) =>
        clusters.slice(i + 1).every((d) => Math.hypot(d.x - c.x, d.y - c.y) >= radius),
      ),
    ).toBe(true);
  }
});

test("direct lineage separates sources from later influences and represents unlinked figures", () => {
  const html = renderToStaticMarkup(<LineageView {...shared} />);
  const [before, after] = html.split('<article class="subject">');
  expect(before!.split('class="relations"').at(-1)).toContain("Aristotle");
  expect(after).toContain("Ibn Rushd");
  expect(after).toContain("Read biography");
  const isolated = renderToStaticMarkup(<LineageView {...shared} focusSlug="ramanujan" />);
  expect(isolated.match(/No direct influences recorded/g)).toHaveLength(2);
});

test("map focus opens the roster and an empty result offers recovery", () => {
  const html = renderToStaticMarkup(<WorldMapView {...shared} />);
  expect(html).toContain("current-place");
  expect(html).toContain("Ibn Sina");
  const empty = renderToStaticMarkup(<WorldMapView {...shared} figures={[]} />);
  expect(empty).toContain("Clear filters and reset map");
});

test("a connection names the source and target and avoids arrows at a shared point", () => {
  const source = mappedPerson(figures.find((f) => f.slug === "euclid")!)!;
  const target = mappedPerson(figures.find((f) => f.slug === "newton")!)!;
  const connection = { id: "example", source, target };
  const html = renderToStaticMarkup(
    <svg>
      <MapConnection connection={connection} scale={1} />
    </svg>,
  );
  expect(html).toContain("Euclid influenced Isaac Newton");
  expect(html).toContain("rotate(");
  const same = { ...connection, target: { ...target, x: source.x, y: source.y } };
  expect(
    renderToStaticMarkup(
      <svg>
        <MapConnection connection={same} scale={6} />
      </svg>,
    ),
  ).not.toContain("<path");
});
