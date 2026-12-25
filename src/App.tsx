import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  DataIndexPayload,
  DataManifest,
  FigureRecord,
} from "../scripts/schema.ts";
import { BiographyDrawer } from "./components/BiographyDrawer.tsx";
import { GridView } from "./components/GridView.tsx";
import { MobileTimeline } from "./components/MobileTimeline.tsx";
import { TimelineView } from "./components/TimelineView.tsx";
import { TopBar } from "./components/TopBar.tsx";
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
} from "./engine/url-state.ts";

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)").matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const listener = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);
  return isDesktop;
}

export function App() {
  const isDesktop = useIsDesktop();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const figureCacheRef = useRef<Map<string, FigureRecord>>(new Map());

  const [manifest, setManifest] = useState<DataManifest | null>(null);
  const [indexData, setIndexData] = useState<DataIndexPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [urlState, setUrlState] = useState<UrlState>(() =>
    parseUrlState(window.location.search, window.location.pathname)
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

  // Browser back/forward synchronization
  useEffect(() => {
    const onPopState = () => {
      setUrlState(parseUrlState(window.location.search, window.location.pathname));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const updateState = useCallback(
    (patch: Partial<UrlState>, mode: "push" | "replace" = "replace") => {
      setUrlState((prev) => {
        const next = { ...prev, ...patch };
        syncUrlState(next, mode);
        return next;
      });
    },
    []
  );

  // Global keyboard shortcuts: / (search), Esc (close drawer), +/- (zoom timeline)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape" && urlState.figure) {
        updateState({ figure: null }, "push");
        return;
      }
      if (inInput) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.key === "+" || e.key === "=") && urlState.view === "timeline") {
        const order: ZoomTier[] = ["macro", "meso", "micro"];
        const idx = order.indexOf(urlState.zoom);
        if (idx < order.length - 1) updateState({ zoom: order[idx + 1] }, "push");
      } else if (e.key === "-" && urlState.view === "timeline") {
        const order: ZoomTier[] = ["macro", "meso", "micro"];
        const idx = order.indexOf(urlState.zoom);
        if (idx > 0) updateState({ zoom: order[idx - 1] }, "push");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [urlState.figure, urlState.view, urlState.zoom, updateState]);

  const allFigures = indexData?.figures ?? [];
  const eras = indexData?.eras ?? [];
  const contextEvents = indexData?.contextEvents ?? [];

  const regions = useMemo(() => {
    const set = new Set<string>();
    for (const f of allFigures) set.add(f.region);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allFigures]);

  const filteredFigures = useMemo(() => {
    let list = urlState.q.trim() ? searchFigures(allFigures, urlState.q) : allFigures;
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
        dualDate: urlState.dualDate,
      },
      "push"
    );
  }, [updateState, urlState.view, urlState.dualDate]);

  const selectedCompact = useMemo(
    () => (urlState.figure ? allFigures.find((f) => f.slug === urlState.figure) : undefined),
    [allFigures, urlState.figure]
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
      <TopBar
        urlState={urlState}
        updateState={updateState}
        eras={eras}
        regions={regions}
        matchCount={filteredFigures.length}
        totalCount={allFigures.length}
        bookmarkCount={bookmarks.size}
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
              Reading hashed atlas index
            </div>
          </div>
        </div>
      ) : urlState.view === "grid" ? (
        <GridView
          figures={filteredFigures}
          dualDate={urlState.dualDate}
          bookmarks={bookmarks}
          readSlugs={readSlugs}
          selectedSlug={urlState.figure}
          onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
          onResetFilters={resetFilters}
        />
      ) : isDesktop ? (
        <TimelineView
          eras={eras}
          contextEvents={contextEvents}
          figures={filteredFigures}
          allFigures={allFigures}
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
        <MobileTimeline
          eras={eras}
          figures={filteredFigures}
          dualDate={urlState.dualDate}
          bookmarks={bookmarks}
          readSlugs={readSlugs}
          selectedSlug={urlState.figure}
          onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
          onResetFilters={resetFilters}
        />
      )}

      {urlState.figure && (
        <BiographyDrawer
          slug={urlState.figure}
          compact={selectedCompact}
          figurePath={manifest?.figures[urlState.figure]}
          allFigures={allFigures}
          figureCache={figureCacheRef.current}
          dualDate={urlState.dualDate}
          theme={theme}
          isBookmarked={bookmarks.has(urlState.figure)}
          isRead={readSlugs.has(urlState.figure)}
          onToggleBookmark={toggleBookmark}
          onToggleRead={toggleRead}
          onSelectFigure={(slug) => updateState({ figure: slug }, "push")}
          onClose={() => updateState({ figure: null }, "push")}
        />
      )}
    </div>
  );
}
