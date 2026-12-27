import { Horizon, Icon, Seal } from "./AtlasArt.tsx";
import { useState, useRef, useEffect, type RefObject } from "react";
import { DOMAIN_IDS, type EraDefinition } from "../../scripts/schema.ts";
import type { ThemeMode } from "../engine/storage.ts";
import type { LaneGroupBy, UrlState, ViewMode } from "../engine/url-state.ts";
import { DOMAIN_META, DomainMarker } from "../svg/domain-markers.tsx";

interface TopBarProps {
  urlState: UrlState;
  updateState: (patch: Partial<UrlState>, historyMode?: "push" | "replace") => void;
  eras: EraDefinition[];
  regions: string[];
  matchCount: number;
  totalCount: number;
  bookmarkCount: number;
  activePathBadge: string | null;
  pathsOpen: boolean;
  onTogglePaths: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onResetFilters: () => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
}

const VIEW_ITEMS: { id: ViewMode; label: string }[] = [
  { id: "timeline", label: "Timeline" },
  { id: "lineage", label: "Lineage" },
  { id: "map", label: "Map" },
  { id: "grid", label: "Grid" },
];

export function TopBar({
  urlState: s,
  updateState,
  eras,
  regions,
  matchCount,
  totalCount,
  bookmarkCount,
  activePathBadge,
  pathsOpen,
  onTogglePaths,
  theme,
  onToggleTheme,
  onResetFilters,
  searchInputRef,
}: TopBarProps) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const timeline = s.view === "timeline";
  const count =
    s.domains.length + s.regions.length + Number(!!s.era) + Number(s.verifiedOnly) + Number(s.bookmarkedOnly);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const change = (patch: Partial<UrlState>) => {
    updateState(patch, "push");
    window.scrollTo(0, 0);
  };
  const reset = () => {
    onResetFilters();
    setOpen(false);
    window.scrollTo(0, 0);
  };
  return (
    <>
      <header className="mast no-print">
        <div className="wrap">
          <a href="/" className="wordmark">
            <Seal />
            Provenance
          </a>
          <nav aria-label="Atlas views">
            {VIEW_ITEMS.map(({ id, label }) => (
              <button
                key={id}
                aria-current={id === s.view ? "page" : undefined}
                onClick={() => change({ view: id })}
              >
                <Icon name={id} />
                {label}
              </button>
            ))}
            <button aria-expanded={pathsOpen} onClick={onTogglePaths}>
              <Icon name="paths" />
              <span className="hidden md:inline">{activePathBadge || "Paths"}</span>
              <span className="md:hidden">Paths</span>
            </button>
          </nav>
          <div className="utilities">
            <button
              aria-pressed={s.bookmarkedOnly}
              aria-label={`Saved figures (${bookmarkCount})`}
              title="Saved figures"
              onClick={() => change({ bookmarkedOnly: !s.bookmarkedOnly })}
            >
              <Icon name="save" filled={s.bookmarkedOnly} size={20} />
              {bookmarkCount || null}
            </button>
            <button title="Switch theme" aria-label="Switch theme" onClick={onToggleTheme}>
              <Icon name={theme === "dark" ? "sun" : "moon"} size={22} />
            </button>
          </div>
        </div>
      </header>
      {timeline && !s.compare && (
        <div className="panorama no-print">
          <Horizon />
          <div className="wrap">
            <h1>
              Historical <em>Timeline</em>
            </h1>
            <div>
              {totalCount} figures <i /> {eras.length} eras <i /> Adam (AS) to 2020 CE
            </div>
          </div>
        </div>
      )}
      <div className="tools no-print">
        <div className="wrap">
          <label className="lookup">
            <Icon name="search" size={20} />
            <input
              ref={searchInputRef}
              id="search"
              name="search"
              aria-label="Search figures"
              dir="auto"
              placeholder="Search figures…"
              value={s.q}
              onChange={(e) => {
                updateState({ q: e.target.value });
                window.scrollTo(0, 0);
              }}
            />
            {s.q ? (
              <button aria-label="Clear search" onClick={() => updateState({ q: "" })}>
                <Icon name="close" />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </label>
          <div ref={panel} className="filter-anchor">
            <button className="filter-button" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name="filters" />
              Filters {count || null}
              <Icon name="down" size={14} />
            </button>
            {open && (
              <div className="filter-sheet">
                <div>
                  <strong>Filters</strong>
                  <button onClick={reset}>Reset all</button>
                </div>
                {DOMAIN_IDS.map((id) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      checked={s.domains.includes(id)}
                      onChange={(e) =>
                        change({
                          domains: e.target.checked ? [...s.domains, id] : s.domains.filter((v) => v !== id),
                        })
                      }
                    />
                    <DomainMarker domain={id} size={15} />
                    {DOMAIN_META[id].label}
                  </label>
                ))}
                <select
                  aria-label="Region"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) change({ regions: [...s.regions, e.target.value] });
                  }}
                >
                  <option value="">{s.regions.length ? "Add region" : "All regions"}</option>
                  {regions
                    .filter((r) => !s.regions.includes(r))
                    .map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                </select>
                {s.regions.map((r) => (
                  <button key={r} onClick={() => change({ regions: s.regions.filter((v) => v !== r) })}>
                    {r} ×
                  </button>
                ))}
                <select
                  aria-label="Era"
                  value={s.era ?? ""}
                  onChange={(e) => change({ era: e.target.value || null })}
                >
                  <option value="">All eras</option>
                  {eras.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.label}
                    </option>
                  ))}
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={s.verifiedOnly}
                    onChange={() => change({ verifiedOnly: !s.verifiedOnly })}
                  />
                  Primary verified only
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={s.bookmarkedOnly}
                    onChange={() => change({ bookmarkedOnly: !s.bookmarkedOnly })}
                  />
                  Saved only
                </label>
                <button className="apply" onClick={() => setOpen(false)}>
                  Show {matchCount} figures
                </button>
              </div>
            )}
          </div>
          {(count > 0 || s.q) && (
            <button className="reset" onClick={reset}>
              {matchCount} results · Clear
            </button>
          )}
          <div className="modes">
            {timeline && s.compare && (
              <select
                className="hidden md:block"
                aria-label="Group lanes by"
                value={s.groupBy}
                onChange={(e) => change({ groupBy: e.target.value as LaneGroupBy })}
              >
                <option value="domain">Domain</option>
                <option value="region">Region</option>
                <option value="civilization">Civilization</option>
              </select>
            )}
            <button
              className="dates"
              aria-pressed={s.dualDate}
              onClick={() => updateState({ dualDate: !s.dualDate }, "push")}
            >
              CE / AH <i />
            </button>
            {timeline && (
              <div className="segment">
                <button
                  aria-pressed={!s.compare}
                  onClick={() => change({ compare: false, year: null, groupBy: "domain", zoom: "meso" })}
                >
                  <Icon name="list" />
                  Browse
                </button>
                <button
                  aria-pressed={s.compare}
                  onClick={() => change({ compare: true, year: matchCount === totalCount ? 1000 : null })}
                >
                  <Icon name="compare" />
                  Compare
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
