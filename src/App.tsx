import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CompactFigureIndexEntry,
  DataIndexPayload,
  DataManifest,
  FigureRecord,
} from "../scripts/schema.ts";
import { BiographyDrawer } from "./components/BiographyDrawer.tsx";
import { GridView } from "./components/GridView.tsx";
import { LearningPathsDock } from "./components/LearningPathsDock.tsx";
import { LineageView } from "./components/LineageView.tsx";
import { Chronology } from "./components/Chronology.tsx";
import { TimelineView } from "./components/TimelineView.tsx";
import { TopBar } from "./components/TopBar.tsx";
import { WorldMapView } from "./components/WorldMapView.tsx";
import { computePathProgress } from "./engine/learning-paths.ts";
import { searchFigures } from "./engine/search.ts";
import {
  loadBookmarks,
  loadReadSlugs,
  loadTheme,
  saveBookmarks,
  saveReadSlugs,
  saveTheme,
  type ThemeMode,
} from "./engine/storage.ts";
import type { ZoomTier } from "./engine/timeline-math.ts";
import {
  DEFAULT_URL_STATE,
  parseUrlState,
  syncUrlState,
  type UrlState,
  type ViewMode,
} from "./engine/url-state.ts";

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)").matches : true,
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const listener = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);
  return isDesktop;
}

const VIEW_TITLES: Record<ViewMode, string> = {
  timeline: "Timeline",
  lineage: "Lineage Graph",
  map: "World Map",
  grid: "Historical Directory",
};

export function App() {
  const isDesktop = useIsDesktop();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const figureCacheRef = useRef<Map<string, FigureRecord>>(new Map());

  const [manifest, setManifest] = useState<DataManifest | null>(null);
  const [indexData, setIndexData] = useState<DataIndexPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [urlState, setUrlState] = useState<UrlState>(() =>
    parseUrlState(window.location.search, window.location.pathname),
  );
  const [pathsOpen, setPathsOpen] = useState<boolean>(() =>
    Boolean(parseUrlState(window.location.search, window.location.pathname).path),
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [bookmarks, setBookmarks] = useState<Set<string>>(() => loadBookmarks());
  const [readSlugs, setReadSlugs] = useState<Set<string>>(() => loadReadSlugs());

  // Sync theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    saveTheme(theme);
  }, [theme]);

  // Fetch manifest -> hashed compact index
  useEffect(() => {
    let cancelled = false;
    fetch("/data/manifest.json")
      .then((res) => {
        if (!res.ok) throw new Error(`Manifest request failed (${res.status}).`);
        return res.json() as Promise<DataManifest>;
      })
      .then(async (m) => {
        const idxRes = await fetch(m.indexPath);
        if (!idxRes.ok) throw new Error(`Index request failed (${idxRes.status}).`);
        const idx = (await idxRes.json()) as DataIndexPayload;
        if (!cancelled) {
          setManifest(m);
          setIndexData(idx);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Failed to load atlas data.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Return keyboard focus to the card after its reader closes.
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (urlState.figure) return;
    opener.current?.focus({ preventScroll: true });
    opener.current = null;
  }, [urlState.figure]);

  // Browser back/forward synchronization
  useEffect(() => {
    const onPopState = () => {
      const next = parseUrlState(window.location.search, window.location.pathname);
      setUrlState(next);
      setPathsOpen(Boolean(next.path));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const updateState = useCallback((patch: Partial<UrlState>, mode: "push" | "replace" = "replace") => {
    if (patch.figure && !opener.current && document.activeElement instanceof HTMLElement) {
      opener.current = document.activeElement;
    }
    setUrlState((prev) => {
      const next = { ...prev, ...patch };
      syncUrlState(next, mode);
      return next;
    });
  }, []);

  // Global keyboard shortcuts: / (search), Esc (close drawer then dock), +/- (zoom timeline)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        if (urlState.figure) {
          updateState({ figure: null }, "push");
          return;
        }
        if (pathsOpen) {
          setPathsOpen(false);
          return;
        }
      }
      if (inInput || urlState.figure) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.key === "+" || e.key === "=") && urlState.view === "timeline") {
        const order: ZoomTier[] = ["macro", "meso", "micro"];
        const idx = order.indexOf(urlState.zoom);
        if (idx < order.length - 1) updateState({ compare: true, zoom: order[idx + 1] }, "push");
      } else if (e.key === "-" && urlState.view === "timeline") {
        const order: ZoomTier[] = ["macro", "meso", "micro"];
        const idx = order.indexOf(urlState.zoom);
        if (idx > 0) updateState({ compare: true, zoom: order[idx - 1] }, "push");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [urlState.figure, urlState.view, urlState.zoom, pathsOpen, updateState]);

  const allFigures = indexData?.figures ?? [];
  const eras = indexData?.eras ?? [];
  const contextEvents = indexData?.contextEvents ?? [];
  const learningPaths = indexData?.learningPaths ?? [];

  const selectedCompact = useMemo(
    () => (urlState.figure ? allFigures.find((f) => f.slug === urlState.figure) : undefined),
    [allFigures, urlState.figure],
  );

  // Update document title dynamically per open figure and view
  useEffect(() => {
    const viewLabel = VIEW_TITLES[urlState.view];
    if (selectedCompact) {
      document.title = `${selectedCompact.name} | Provenance`;
    } else {
      document.title = `${viewLabel} | Provenance`;
    }
  }, [selectedCompact, urlState.view]);

  const regions = useMemo(() => {
    const set = new Set<string>();
    for (const f of allFigures) set.add(f.region);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allFigures]);

  const filteredFigures = useMemo(() => {
    let list = allFigures;
    if (urlState.q.trim()) {
      const matches = searchFigures(allFigures, urlState.q);
      if (urlState.view === "timeline" && !urlState.compare) {
        // Search ranks hits by relevance, but the tree must retain compiled chronological order.
        const included = new Set(matches.map((figure) => figure.slug));
        list = allFigures.filter((figure) => included.has(figure.slug));
      } else {
        list = matches;
      }
    }
    if (urlState.domains.length > 0) {
      const allowed = new Set(urlState.domains);
      list = list.filter((f) => allowed.has(f.domain));
    }
    if (urlState.regions.length > 0) {
      const allowed = new Set(urlState.regions);
      list = list.filter((f) => allowed.has(f.region));
    }
    if (urlState.era) {
      list = list.filter((f) => f.eraId === urlState.era);
    }
    if (urlState.verifiedOnly) {
      list = list.filter((f) => f.verificationStatus === "primary_verified");
    }
    if (urlState.bookmarkedOnly) {
      list = list.filter((f) => bookmarks.has(f.slug));
    }
    return list;
  }, [allFigures, urlState, bookmarks]);

  const activePathBadge = useMemo(() => {
    if (!urlState.path) return null;
    const lp = learningPaths.find((p) => p.id === urlState.path);
    if (!lp) return null;
    const prog = computePathProgress(lp, readSlugs);
    return `Paths · ${prog.completedCount}/${prog.totalCount}`;
  }, [urlState.path, learningPaths, readSlugs]);

  const toggleBookmark = useCallback((slug: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      saveBookmarks(next);
      return next;
    });
  }, []);

  const toggleRead = useCallback((slug: string) => {
    setReadSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      saveReadSlugs(next);
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => {
    updateState(
      {
        ...DEFAULT_URL_STATE,
        view: urlState.view,
        compare: urlState.compare,
        dualDate: urlState.dualDate,
        path: urlState.path,
      },
      "push",
    );
  }, [updateState, urlState.view, urlState.compare, urlState.dualDate, urlState.path]);

  const handleTraceLineage = useCallback(
    (slug: string) => {
      updateState({ view: "lineage", focus: slug, figure: null }, "push");
    },
    [updateState],
  );

  const handleLocateOnMap = useCallback(
    (slug: string) => {
      updateState({ view: "map", focus: slug, figure: null }, "push");
    },
    [updateState],
  );

  const handleOpenPath = useCallback(
    (pathId: string) => {
      updateState({ path: pathId, figure: null }, "push");
      setPathsOpen(true);
    },
    [updateState],
  );

  const handleOpenPathStep = useCallback(
    (slug: string, figure: CompactFigureIndexEntry | undefined, recommendedView: ViewMode) => {
      const nextPatch: Partial<UrlState> = { figure: slug, focus: slug };
      if (recommendedView === "timeline" && figure?.dateKind === "dated" && figure.deathYear !== null) {
        const mid =
          figure.birthYear !== null
            ? Math.round((figure.birthYear + figure.deathYear) / 2)
            : figure.deathYear;
        nextPatch.compare = true;
        nextPatch.year = mid === 0 ? 1 : mid;
      }
      updateState(nextPatch, "push");
    },
    [updateState],
  );

  if (loadError) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div
          className="max-w-md rounded-lg border p-6"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--domain-rulers)",
          }}
        >
          <h1 className="font-display text-xl font-semibold" style={{ color: "var(--text-primary)" }}>
            Atlas failed to load
          </h1>
          <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded border px-4 py-2 text-xs font-medium"
            style={{
              borderColor: "var(--accent-primary)",
              color: "var(--accent-primary)",
            }}
          >
            Reload page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full" style={{ backgroundColor: "var(--bg-canvas)" }}>
      <div inert={Boolean(urlState.figure && manifest)}>
        <TopBar
          urlState={urlState}
          updateState={updateState}
          eras={eras}
          regions={regions}
          matchCount={filteredFigures.length}
          totalCount={allFigures.length}
          bookmarkCount={bookmarks.size}
          activePathBadge={activePathBadge}
          pathsOpen={pathsOpen}
          onTogglePaths={() => setPathsOpen((v) => !v)}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === "dark" ? "parchment" : "dark"))}
          onResetFilters={resetFilters}
          searchInputRef={searchInputRef}
        />

        {!indexData ? (
          <div className="flex min-h-[60vh] items-center justify-center px-6">
            <div className="text-center">
              <div className="font-display text-lg" style={{ color: "var(--text-primary)" }}>
                Loading Provenance…
              </div>
              <div className="font-mono-tabular mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
                Opening the atlas
              </div>
            </div>
          </div>
        ) : urlState.view === "grid" ? (
          <GridView
            onToggleBookmark={toggleBookmark}
            figures={filteredFigures}
            dualDate={urlState.dualDate}
            bookmarks={bookmarks}
            readSlugs={readSlugs}
            onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
            onResetFilters={resetFilters}
          />
        ) : urlState.view === "lineage" ? (
          <LineageView
            eras={eras}
            figures={filteredFigures}
            allFigures={allFigures}
            focusSlug={urlState.focus}
            dualDate={urlState.dualDate}
            bookmarks={bookmarks}
            readSlugs={readSlugs}
            selectedSlug={urlState.figure}
            onChangeFocus={(slug) => updateState({ focus: slug }, "replace")}
            onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
            onLocateOnMap={handleLocateOnMap}
            onResetFilters={resetFilters}
          />
        ) : urlState.view === "map" ? (
          <WorldMapView
            figures={filteredFigures}
            allFigures={allFigures}
            focusSlug={urlState.focus}
            dualDate={urlState.dualDate}
            bookmarks={bookmarks}
            readSlugs={readSlugs}
            onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
            onTraceLineage={handleTraceLineage}
            onChangeFocus={(slug) => updateState({ focus: slug }, "replace")}
            onResetFilters={resetFilters}
          />
        ) : isDesktop && urlState.compare ? (
          <TimelineView
            eras={eras}
            contextEvents={contextEvents}
            figures={filteredFigures}
            zoom={urlState.zoom}
            focalYear={urlState.year}
            groupBy={urlState.groupBy}
            dualDate={urlState.dualDate}
            bookmarks={bookmarks}
            readSlugs={readSlugs}
            selectedSlug={urlState.figure}
            onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
            onChangeZoom={(zoom) => updateState({ zoom }, "push")}
            onPinYear={(year) => updateState({ year }, "push")}
            onResetFilters={resetFilters}
          />
        ) : (
          <Chronology
            eras={eras}
            figures={filteredFigures}
            dualDate={urlState.dualDate}
            bookmarks={bookmarks}
            readSlugs={readSlugs}
            compare={urlState.compare}
            year={urlState.year}
            onYear={(year) => updateState({ year })}
            onToggleBookmark={toggleBookmark}
            onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
            onResetFilters={resetFilters}
          />
        )}

        {indexData && learningPaths.length > 0 && (
          <LearningPathsDock
            paths={learningPaths}
            activePathId={urlState.path}
            allFigures={allFigures}
            readSlugs={readSlugs}
            dualDate={urlState.dualDate}
            isOpen={pathsOpen}
            onSelectPath={(pathId) => updateState({ path: pathId }, "push")}
            onOpenStep={handleOpenPathStep}
            onOpenRecommendedView={(view, focusSlug) => {
              updateState({ view, focus: focusSlug }, "push");
              setPathsOpen(false);
              window.scrollTo(0, 0);
            }}
            onToggleRead={toggleRead}
            onClose={() => setPathsOpen(false)}
          />
        )}
      </div>
      {urlState.figure && manifest && (
        <BiographyDrawer
          key={urlState.figure}
          slug={urlState.figure}
          compact={selectedCompact}
          figurePath={manifest?.figures[urlState.figure]}
          allFigures={allFigures}
          learningPaths={learningPaths}
          figureCache={figureCacheRef.current}
          dualDate={urlState.dualDate}
          theme={theme}
          isBookmarked={bookmarks.has(urlState.figure)}
          isRead={readSlugs.has(urlState.figure)}
          onToggleBookmark={toggleBookmark}
          onToggleRead={toggleRead}
          onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
          onTraceLineage={handleTraceLineage}
          onLocateOnMap={handleLocateOnMap}
          onOpenPath={handleOpenPath}
          onClose={() => updateState({ figure: null }, "push")}
        />
      )}
    </div>
  );
}
