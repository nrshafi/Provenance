import { DOMAIN_IDS, type DomainId } from "../../scripts/schema.ts";
import type { ZoomTier } from "./timeline-math.ts";

export type ViewMode = "timeline" | "lineage" | "map" | "grid";
export type LaneGroupBy = "domain" | "region" | "civilization";

export interface UrlState {
  view: ViewMode;
  compare: boolean;
  zoom: ZoomTier;
  year: number | null;
  groupBy: LaneGroupBy;
  domains: DomainId[];
  regions: string[];
  era: string | null;
  q: string;
  verifiedOnly: boolean;
  dualDate: boolean;
  bookmarkedOnly: boolean;
  figure: string | null;
  path: string | null;
  focus: string | null;
}

export const DEFAULT_URL_STATE: UrlState = {
  view: "timeline",
  compare: false,
  zoom: "meso",
  year: null,
  groupBy: "domain",
  domains: [],
  regions: [],
  era: null,
  q: "",
  verifiedOnly: false,
  dualDate: false,
  bookmarkedOnly: false,
  figure: null,
  path: null,
  focus: null,
};

const SLUG_PARAM_PATTERN = /^[a-z0-9-]+$/i;

function isViewMode(v: string | null): v is ViewMode {
  return v === "timeline" || v === "lineage" || v === "map" || v === "grid";
}

function isZoomTier(v: string | null): v is ZoomTier {
  return v === "macro" || v === "meso" || v === "micro";
}

function isGroupBy(v: string | null): v is LaneGroupBy {
  return v === "domain" || v === "region" || v === "civilization";
}

function parseList(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseSlugParam(raw: string | null): string | null {
  const clean = raw?.trim() ?? "";
  if (!clean || !SLUG_PARAM_PATTERN.test(clean)) return null;
  return clean.toLowerCase();
}

export function parseUrlState(search: string, pathname = "/"): UrlState {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const viewRaw = params.get("view");
  const zoomRaw = params.get("zoom");
  const groupRaw = params.get("group");
  const yearRaw = params.get("year");

  let year: number | null = null;
  if (yearRaw !== null && yearRaw.trim() !== "") {
    const parsed = Number.parseInt(yearRaw, 10);
    if (Number.isInteger(parsed) && parsed !== 0 && parsed >= -650 && parsed <= 2020) {
      year = parsed;
    }
  }

  const domains = parseList(params.get("domains")).filter((d): d is DomainId =>
    (DOMAIN_IDS as readonly string[]).includes(d)
  );
  const regions = parseList(params.get("regions"));
  const era = params.get("era")?.trim() || null;
  const q = params.get("q") ?? "";
  const verifiedOnly = params.get("verified") === "1" || params.get("verified") === "true";
  const dualDate = params.get("dual") === "1" || params.get("dual") === "true";
  const bookmarkedOnly = params.get("saved") === "1" || params.get("saved") === "true";

  // Support both ?figure=slug and /figure/slug deep links
  let figure = parseSlugParam(params.get("figure"));
  if (!figure) {
    const pathMatch = /^\/figure\/([a-z0-9-]+)\/?$/i.exec(pathname);
    if (pathMatch?.[1]) {
      figure = pathMatch[1].toLowerCase();
    }
  }

  const pathParam = parseSlugParam(params.get("path"));
  const focus = parseSlugParam(params.get("focus"));

  return {
    view: isViewMode(viewRaw) ? viewRaw : DEFAULT_URL_STATE.view,
    zoom: isZoomTier(zoomRaw) ? zoomRaw : DEFAULT_URL_STATE.zoom,
    year,
    compare: params.get("compare") === "1" || year !== null || isZoomTier(zoomRaw) || isGroupBy(groupRaw),
    groupBy: isGroupBy(groupRaw) ? groupRaw : DEFAULT_URL_STATE.groupBy,
    domains,
    regions,
    era,
    q,
    verifiedOnly,
    dualDate,
    bookmarkedOnly,
    figure,
    path: pathParam,
    focus,
  };
}

export function serializeUrlState(state: UrlState): string {
  const params = new URLSearchParams();
  if (state.view !== DEFAULT_URL_STATE.view) params.set("view", state.view);
  if (state.compare) params.set("compare", "1");
  if (state.zoom !== DEFAULT_URL_STATE.zoom) params.set("zoom", state.zoom);
  if (state.year !== null && state.year !== 0) params.set("year", String(state.year));
  if (state.groupBy !== DEFAULT_URL_STATE.groupBy) params.set("group", state.groupBy);
  if (state.domains.length > 0) params.set("domains", state.domains.join(","));
  if (state.regions.length > 0) params.set("regions", state.regions.join(","));
  if (state.era) params.set("era", state.era);
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.verifiedOnly) params.set("verified", "1");
  if (state.dualDate) params.set("dual", "1");
  if (state.bookmarkedOnly) params.set("saved", "1");
  if (state.figure) params.set("figure", state.figure);
  if (state.path) params.set("path", state.path);
  if (state.focus) params.set("focus", state.focus);

  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export function syncUrlState(state: UrlState, mode: "push" | "replace" = "replace"): void {
  if (typeof window === "undefined" || !window.history) return;
  const target = serializeUrlState(state);
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === target) return;
  if (mode === "push") {
    window.history.pushState(null, "", target);
  } else {
    window.history.replaceState(null, "", target);
  }
}
