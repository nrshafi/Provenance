import { useMemo, useState } from "react";
import { Cards, Empty, type CollectionProps } from "./Chronology.tsx";

type SortMode = "chronological" | "name" | "citations";
const PAGE_SIZE = 24;

export function GridView(props: CollectionProps) {
  const { figures } = props;
  const [sortMode, setSortMode] = useState<SortMode>("chronological");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const sorted = useMemo(() => {
    const list = [...figures];
    if (sortMode === "name") {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortMode === "citations") {
      list.sort(
        (a, b) =>
          b.citationCount - a.citationCount ||
          Number(b.verificationStatus === "primary_verified") -
            Number(a.verificationStatus === "primary_verified") ||
          a.name.localeCompare(b.name),
      );
    } else {
      list.sort((a, b) => {
        if (a.dateKind === "sequence_only" && b.dateKind === "sequence_only") {
          return (a.sequenceOrder ?? 0) - (b.sequenceOrder ?? 0);
        }
        if (a.dateKind === "sequence_only") return -1;
        if (b.dateKind === "sequence_only") return 1;
        const ay = a.birthYear ?? (a.deathYear ?? 0) - 55;
        const by = b.birthYear ?? (b.deathYear ?? 0) - 55;
        return ay - by || a.name.localeCompare(b.name);
      });
    }
    return list;
  }, [figures, sortMode]);

  const pageItems = sorted.slice(0, visibleCount);

  return (
    <main className="wrap directory">
      <div className="chapter-heading">
        <h2>Figure directory</h2>
        <span>{figures.length} figures</span>
        <i />
        <select
          aria-label="Sort figures"
          value={sortMode}
          onChange={(e) => {
            setSortMode(e.target.value as SortMode);
            setVisibleCount(PAGE_SIZE);
          }}
        >
          <option value="chronological">Chronological</option>
          <option value="name">Alphabetical</option>
          <option value="citations">Most cited</option>
        </select>
      </div>
      {figures.length ? (
        <Cards {...props} directory figures={pageItems} />
      ) : (
        <Empty reset={props.onResetFilters} />
      )}
      {visibleCount < sorted.length && (
        <button className="more" onClick={() => setVisibleCount(visibleCount + PAGE_SIZE)}>
          Show more ({sorted.length - visibleCount} remaining)
        </button>
      )}
    </main>
  );
}
