import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CompactFigureIndexEntry as Figure, EraDefinition } from "../../scripts/schema.ts";
import { buildDirectedEdges } from "../engine/lineage-graph.ts";
import { layoutBranches, type TreeMeasurements } from "../engine/influence-tree.ts";
import { formatFigureLifespan } from "../engine/timeline-math.ts";
import { DOMAIN_META } from "../svg/domain-markers.tsx";
import type { CollectionProps } from "./Chronology.tsx";
import { Icon } from "./AtlasArt.tsx";

interface TreeProps extends CollectionProps {
  chapters: { era: EraDefinition; entries: Figure[] }[];
  pinned: string | null;
  pin: (slug: string | null) => void;
}

export function InfluenceTree({
  figures,
  chapters,
  bookmarks,
  readSlugs,
  dualDate,
  onToggleBookmark,
  onSelectFigure,
  pinned,
  pin,
}: TreeProps) {
  const [hover, setHover] = useState<string | null>(null);
  const [compact, setCompact] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const edges = useMemo(() => buildDirectedEdges(figures), [figures]);
  const [measurements, setMeasurements] = useState<TreeMeasurements>();
  useLayoutEffect(() => {
    const field = canvas.current?.querySelector<HTMLElement>(".tree-field");
    if (!field) return;
    const labels = Array.from(canvas.current!.querySelectorAll<HTMLElement>(".tree-person"));
    const measure = () => {
      const width = field.clientWidth;
      if (!width) return;
      const boxes = new Map(
        labels.map((el) => [el.id.slice(5), { width: el.offsetWidth, height: el.offsetHeight }]),
      );
      setMeasurements((previous) => {
        if (
          previous?.width === width &&
          previous.labels.size === boxes.size &&
          [...boxes].every(([slug, box]) => {
            const before = previous.labels.get(slug);
            return before?.width === box.width && before.height === box.height;
          })
        )
          return previous;
        return { width, labels: boxes };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(field);
    labels.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [chapters]);
  const layouts = useMemo(
    () =>
      chapters.map(({ entries, era }) => ({ era, ...layoutBranches(entries, edges, compact, measurements) })),
    [chapters, edges, compact, measurements],
  );
  const bySlug = useMemo(() => new Map(figures.map((f) => [f.slug, f])), [figures]);
  const selected = pinned ? bySlug.get(pinned) : undefined;
  const active = selected?.slug ?? hover;
  useEffect(() => {
    if (!pinned) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector('[role="dialog"]')) pin(null);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [pin, pinned]);
  const links = useMemo(() => {
    const result = new Map(figures.map((f) => [f.slug, { from: [] as Figure[], to: [] as Figure[] }]));
    for (const { source, target } of edges) {
      result.get(source)!.to.push(bySlug.get(target)!);
      result.get(target)!.from.push(bySlug.get(source)!);
    }
    return result;
  }, [bySlug, edges, figures]);
  const related = active ? links.get(active) : undefined;
  const highlighting = related && (related.from.length > 0 || related.to.length > 0);
  const neighbors = new Set([
    active,
    ...(related ? [...related.from, ...related.to].map((f) => f.slug) : []),
  ]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 740px)");
    const resize = () => setCompact(mq.matches);
    resize();
    mq.addEventListener("change", resize);
    return () => mq.removeEventListener("change", resize);
  }, []);
  useEffect(() => {
    if (!window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.setAttribute("data-seen", "");
        observer.unobserve(target);
      }
    });
    canvas.current
      ?.querySelectorAll(".tree-person:not([data-seen]),.connection:not([data-seen])")
      .forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [layouts]);
  function jump(slug: string) {
    pin(slug);
    const node = document.getElementById(`node-${slug}`);
    node?.scrollIntoView({ block: "center" });
    node?.querySelector("button")?.focus({ preventScroll: true });
  }
  return (
    <div ref={canvas} className="forest">
      {layouts.map(({ era, nodes, paths, height, width }) => (
        <section id={era.id} key={era.id}>
          <header>
            <h2>{era.id === "modern-era" ? "Modern Era" : era.label}</h2>
            <p>{era.isSequenceOnly ? "Undated · Arrows show influence, not descent" : era.subtitle}</p>
          </header>
          <div className="tree-field" style={{ height }}>
            <svg
              aria-hidden="true"
              className="network"
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              fill="none"
            >
              <defs>
                <marker
                  id={`tip-${era.id}`}
                  markerUnits="userSpaceOnUse"
                  markerWidth="10"
                  markerHeight="10"
                  refX="9"
                  refY="5"
                  orient="auto"
                  viewBox="0 0 10 10"
                  preserveAspectRatio="none"
                >
                  <path d="M1 1L9 5L1 9" fill="none" stroke="var(--thread)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </marker>
              </defs>
              {paths.map(({ source, target, d, long }) => {
                const lit = source === active || target === active;
                return (
                  <g
                    key={`${source}:${target}`}
                    data-link={`${source}:${target}`}
                    className={`connection ${lit ? "lit" : highlighting ? "muted" : long ? "distant" : ""}`}
                  >
                    <path d={d} markerEnd={`url(#tip-${era.id})`} pathLength="1" />
                    {lit && <path className="pulse" d={d} pathLength="1" />}
                  </g>
                );
              })}
            </svg>
            {nodes.map(({ figure: f, x, y }) => {
              const { from, to } = links.get(f.slug)!;
              const count = from.length + to.length;
              const saved = bookmarks.has(f.slug);
              return (
                <article
                  id={`node-${f.slug}`}
                  className={`tree-person ${f.slug === "adam" ? "origin" : ""} ${highlighting && !neighbors.has(f.slug) ? "muted" : ""}`}
                  key={f.slug}
                  style={{ left: `${(x / width) * 100}%`, top: y, color: DOMAIN_META[f.domain].cssVar }}
                  onMouseEnter={() => setHover(f.slug)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(f.slug)}
                  onBlur={() => setHover(null)}
                >
                  <button className="tree-name" onClick={() => onSelectFigure(f.slug)}>
                    {f.arabicName ? (
                      <span lang="ar" dir="rtl" className="font-arabic">
                        {f.arabicName}
                      </span>
                    ) : (
                      <span className="tree-domain">{DOMAIN_META[f.domain].shortLabel}</span>
                    )}
                    <span>
                      {f.name} {f.honorific && <small>({f.honorific})</small>}
                    </span>
                    <span className="tree-meta">
                      {f.dateKind === "dated" ? formatFigureLifespan(f, dualDate) : f.region}
                    </span>
                  </button>
                  <div className="node-actions">
                    {count > 0 && (
                      <button
                        title="Explore connections"
                        aria-label={`Explore ${count} connections for ${f.name}`}
                        aria-pressed={pinned === f.slug}
                        onClick={() => pin(pinned === f.slug ? null : f.slug)}
                      >
                        <Icon name="tree" size={15} />
                        {count}
                      </button>
                    )}
                    <button
                      aria-label={`Save ${f.name}`}
                      aria-pressed={saved}
                      onClick={() => onToggleBookmark(f.slug)}
                    >
                      <Icon name="save" size={14} filled={saved} />
                    </button>
                    {readSlugs.has(f.slug) && <Icon name="check" size={14} />}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {selected && related && highlighting && (
        <aside className="link-tray" aria-label="Influence connections" key={selected.slug}>
          <div>
            <button onClick={() => onSelectFigure(selected.slug)}>{selected.name}</button>
            <button aria-label="Close connections" onClick={() => pin(null)}>
              <Icon name="close" />
            </button>
          </div>
          {(
            [
              ["Influenced by", related.from],
              ["Influenced", related.to],
            ] as const
          ).map(
            ([label, list]) =>
              list.length > 0 && (
                <div key={label}>
                  <strong>{label}</strong>
                  {list.map((f) => (
                    <button key={f.slug} onClick={() => jump(f.slug)}>
                      {f.name}
                    </button>
                  ))}
                </div>
              ),
          )}
        </aside>
      )}
    </div>
  );
}
