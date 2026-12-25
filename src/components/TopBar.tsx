import { useState, type RefObject } from "react";
import { DOMAIN_IDS, type DomainId, type EraDefinition } from "../../scripts/schema.ts";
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
  urlState,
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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const toggleDomain = (domain: DomainId) => {
    const exists = urlState.domains.includes(domain);
    const next = exists
      ? urlState.domains.filter((d) => d !== domain)
      : [...urlState.domains, domain];
    updateState({ domains: next }, "push");
  };

  const activeFilterCount =
    urlState.domains.length +
    urlState.regions.length +
    (urlState.era ? 1 : 0) +
    (urlState.verifiedOnly ? 1 : 0) +
    (urlState.bookmarkedOnly ? 1 : 0) +
    (urlState.q.trim() ? 1 : 0);

  const setView = (view: ViewMode) => updateState({ view }, "push");

  return (
    <header
      className="no-print sticky top-0 z-40 w-full border-b"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Primary row */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 md:flex-nowrap md:gap-2.5 md:px-4">
        {/* Brand mark */}
        <button
          type="button"
          onClick={onResetFilters}
          className="flex shrink-0 items-center gap-2 rounded px-1 py-1 text-left transition-opacity hover:opacity-85"
          title="Reset filters and return to start"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 40 40"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="9"
              y="9"
              width="22"
              height="22"
              stroke="var(--accent-primary)"
              strokeWidth="1.8"
            />
            <rect
              x="9"
              y="9"
              width="22"
              height="22"
              transform="rotate(45 20 20)"
              stroke="var(--accent-primary)"
              strokeWidth="1.8"
            />
            <circle cx="20" cy="20" r="5" stroke="var(--text-primary)" strokeWidth="1.4" />
            <circle cx="20" cy="20" r="1.8" fill="var(--accent-primary)" />
          </svg>
          <div className="leading-none">
            <div
              className="font-display text-sm font-semibold tracking-[0.14em] uppercase"
              style={{ color: "var(--text-primary)" }}
            >
              Provenance
            </div>
            <div
              className="font-mono-tabular mt-0.5 text-[10px]"
              style={{ color: "var(--text-muted)" }}
            >
              Adam (AS) – 2020
            </div>
          </div>
        </button>

        {/* Mobile filter, paths & theme triggers */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={onTogglePaths}
            aria-pressed={pathsOpen}
            className="flex min-h-[36px] items-center rounded border px-2.5 text-[11px] font-medium"
            style={{
              backgroundColor: pathsOpen || activePathBadge ? "var(--accent-soft)" : "var(--bg-canvas)",
              borderColor: pathsOpen || activePathBadge ? "var(--accent-primary)" : "var(--border-subtle)",
              color: pathsOpen || activePathBadge ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            {activePathBadge ?? "Paths"}
          </button>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            className="flex min-h-[36px] items-center gap-1 rounded border px-2.5 text-[11px] font-medium"
            style={{
              backgroundColor: mobileFiltersOpen ? "var(--accent-soft)" : "var(--bg-canvas)",
              borderColor: mobileFiltersOpen ? "var(--accent-primary)" : "var(--border-subtle)",
              color: mobileFiltersOpen ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span
                className="font-mono-tabular rounded px-1 py-0.5 text-[9.5px] font-semibold"
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--bg-canvas)",
                }}
              >
                {activeFilterCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to Warm Parchment theme" : "Switch to Dark Slate theme"}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded border text-xs"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            {theme === "dark" ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
        </div>

        {/* View switcher (full-width row on mobile, inline on md+) */}
        <nav
          aria-label="Atlas views"
          className="order-2 flex w-full shrink-0 items-center rounded border p-0.5 md:order-none md:ml-1 md:w-auto"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {VIEW_ITEMS.map((item) => {
            const active = urlState.view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                aria-current={active ? "page" : undefined}
                className="relative min-h-[34px] flex-1 rounded px-2 text-xs font-medium transition-colors md:min-h-[30px] md:flex-none md:px-2.5"
                style={{
                  backgroundColor: active ? "var(--bg-elevated)" : "transparent",
                  color: active ? "var(--accent-primary)" : "var(--text-secondary)",
                  borderBottom: active ? "2px solid var(--accent-primary)" : "2px solid transparent",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Search input */}
        <div className="relative order-3 flex w-full min-w-0 items-center md:order-none md:max-w-[300px] md:flex-1 lg:max-w-sm">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5"
            style={{ color: "var(--text-muted)" }}
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={searchInputRef}
            id="atlas-search"
            name="q"
            type="search"
            value={urlState.q}
            onChange={(e) => updateState({ q: e.target.value }, "replace")}
            placeholder="Search name, Arabic, transliteration, or work…"
            aria-label="Search historical figures"
            className="min-h-[38px] w-full rounded border py-1.5 pl-8 pr-16 text-xs md:min-h-[32px]"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          <div className="absolute right-2 flex items-center gap-1">
            {urlState.q && (
              <button
                type="button"
                onClick={() => updateState({ q: "" }, "replace")}
                aria-label="Clear search"
                className="rounded px-1 text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                Clear
              </button>
            )}
            <span
              className="font-mono-tabular hidden rounded border px-1 py-0.5 text-[10px] md:inline-block"
              style={{
                borderColor: "var(--border-subtle)",
                color: "var(--text-muted)",
              }}
              aria-hidden="true"
            >
              /
            </span>
          </div>
        </div>

        {/* Count & desktop quick toggles */}
        <div className="hidden shrink-0 items-center gap-1.5 md:ml-auto md:flex">
          <span
            className="font-mono-tabular text-[11px]"
            style={{ color: "var(--text-muted)" }}
            aria-live="polite"
          >
            {matchCount}/{totalCount}
          </span>
          <button
            type="button"
            onClick={onTogglePaths}
            aria-pressed={pathsOpen}
            className="rounded border px-2 py-1 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: pathsOpen || activePathBadge ? "var(--accent-soft)" : "var(--bg-canvas)",
              borderColor: pathsOpen || activePathBadge ? "var(--accent-primary)" : "var(--border-subtle)",
              color: pathsOpen || activePathBadge ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            {activePathBadge ?? "Paths"}
          </button>
          <button
            type="button"
            onClick={() => updateState({ verifiedOnly: !urlState.verifiedOnly }, "push")}
            aria-pressed={urlState.verifiedOnly}
            className="rounded border px-2 py-1 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: urlState.verifiedOnly ? "var(--accent-soft)" : "var(--bg-canvas)",
              borderColor: urlState.verifiedOnly ? "var(--accent-primary)" : "var(--border-subtle)",
              color: urlState.verifiedOnly ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            Verified
          </button>
          <button
            type="button"
            onClick={() => updateState({ dualDate: !urlState.dualDate }, "push")}
            aria-pressed={urlState.dualDate}
            className="font-mono-tabular rounded border px-2 py-1 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: urlState.dualDate ? "var(--accent-soft)" : "var(--bg-canvas)",
              borderColor: urlState.dualDate ? "var(--accent-primary)" : "var(--border-subtle)",
              color: urlState.dualDate ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            {urlState.dualDate ? "CE / AH" : "CE"}
          </button>
          <button
            type="button"
            onClick={() => updateState({ bookmarkedOnly: !urlState.bookmarkedOnly }, "push")}
            aria-pressed={urlState.bookmarkedOnly}
            className="rounded border px-2 py-1 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: urlState.bookmarkedOnly ? "var(--accent-soft)" : "var(--bg-canvas)",
              borderColor: urlState.bookmarkedOnly ? "var(--accent-primary)" : "var(--border-subtle)",
              color: urlState.bookmarkedOnly ? "var(--accent-primary)" : "var(--text-secondary)",
            }}
          >
            Saved{bookmarkCount > 0 ? ` (${bookmarkCount})` : ""}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to Warm Parchment theme" : "Switch to Dark Slate theme"}
            className="flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] font-medium transition-colors"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <span>{theme === "dark" ? "Parchment" : "Slate"}</span>
          </button>
        </div>
      </div>

      {/* Filter rail (always visible on md+, collapsible drawer on mobile) */}
      <div
        className={`${
          mobileFiltersOpen ? "flex" : "hidden"
        } flex-col gap-2.5 border-t px-3 py-2.5 md:flex md:flex-row md:flex-wrap md:items-center md:gap-2 md:px-4 md:py-1.5`}
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {/* Domain shape chips */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by domain">
          {DOMAIN_IDS.map((domainId) => {
            const active = urlState.domains.includes(domainId);
            const meta = DOMAIN_META[domainId];
            return (
              <button
                key={domainId}
                type="button"
                onClick={() => toggleDomain(domainId)}
                aria-pressed={active}
                className="flex min-h-[34px] items-center gap-1.5 rounded border px-2.5 text-[11px] font-medium transition-colors md:min-h-[26px] md:px-2"
                style={{
                  backgroundColor: active ? "var(--bg-elevated)" : "transparent",
                  borderColor: active ? meta.cssVar : "var(--border-subtle)",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                }}
                title={`${meta.label} (${meta.shapeName})`}
              >
                <DomainMarker domain={domainId} size={11} />
                <span>{meta.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Selectors */}
        <div className="flex flex-wrap items-center gap-2 md:ml-auto">
          <select
            id="filter-era"
            name="era"
            aria-label="Filter by era"
            value={urlState.era ?? ""}
            onChange={(e) => updateState({ era: e.target.value || null }, "push")}
            className="min-h-[36px] rounded border px-2 text-[11px] md:min-h-[26px]"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="">All eras</option>
            {eras.map((era) => (
              <option key={era.id} value={era.id}>
                {era.shortLabel}
              </option>
            ))}
          </select>

          <select
            id="filter-region"
            name="region"
            aria-label="Filter by region"
            value={urlState.regions[0] ?? ""}
            onChange={(e) =>
              updateState({ regions: e.target.value ? [e.target.value] : [] }, "push")
            }
            className="min-h-[36px] max-w-[170px] rounded border px-2 text-[11px] md:min-h-[26px]"
            style={{
              backgroundColor: "var(--bg-canvas)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <option value="">All regions</option>
            {regions.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>

          {urlState.view === "timeline" && (
            <select
              id="filter-group"
              name="group"
              aria-label="Group swimlanes by"
              value={urlState.groupBy}
              onChange={(e) =>
                updateState({ groupBy: e.target.value as LaneGroupBy }, "push")
              }
              className="hidden min-h-[26px] rounded border px-2 text-[11px] md:inline-block"
              style={{
                backgroundColor: "var(--bg-canvas)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="domain">Group: Domain</option>
              <option value="region">Group: Region</option>
              <option value="civilization">Group: Civilization</option>
            </select>
          )}

          {/* Mobile-only state toggles */}
          <div className="flex w-full flex-wrap gap-1.5 md:hidden">
            <button
              type="button"
              onClick={() => updateState({ verifiedOnly: !urlState.verifiedOnly }, "push")}
              aria-pressed={urlState.verifiedOnly}
              className="min-h-[38px] flex-1 rounded border px-2 text-xs font-medium"
              style={{
                backgroundColor: urlState.verifiedOnly ? "var(--accent-soft)" : "var(--bg-canvas)",
                borderColor: urlState.verifiedOnly ? "var(--accent-primary)" : "var(--border-subtle)",
                color: urlState.verifiedOnly ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              Verified only
            </button>
            <button
              type="button"
              onClick={() => updateState({ dualDate: !urlState.dualDate }, "push")}
              aria-pressed={urlState.dualDate}
              className="font-mono-tabular min-h-[38px] rounded border px-3 text-xs font-medium"
              style={{
                backgroundColor: urlState.dualDate ? "var(--accent-soft)" : "var(--bg-canvas)",
                borderColor: urlState.dualDate ? "var(--accent-primary)" : "var(--border-subtle)",
                color: urlState.dualDate ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              {urlState.dualDate ? "CE / AH" : "CE"}
            </button>
            <button
              type="button"
              onClick={() => updateState({ bookmarkedOnly: !urlState.bookmarkedOnly }, "push")}
              aria-pressed={urlState.bookmarkedOnly}
              className="min-h-[38px] rounded border px-3 text-xs font-medium"
              style={{
                backgroundColor: urlState.bookmarkedOnly ? "var(--accent-soft)" : "var(--bg-canvas)",
                borderColor: urlState.bookmarkedOnly ? "var(--accent-primary)" : "var(--border-subtle)",
                color: urlState.bookmarkedOnly ? "var(--accent-primary)" : "var(--text-secondary)",
              }}
            >
              Saved ({bookmarkCount})
            </button>
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[34px] rounded border px-2 text-[11px] font-medium md:min-h-[26px]"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--accent-primary)",
              }}
            >
              Reset ({activeFilterCount})
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
