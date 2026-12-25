export type ThemeMode = "dark" | "parchment";

const THEME_KEY = "provenance:theme";
const BOOKMARKS_KEY = "provenance:bookmarks";
const READ_KEY = "provenance:read";

function safeGet(key: string): string | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or restricted-mode errors.
  }
}

export function loadTheme(): ThemeMode {
  const stored = safeGet(THEME_KEY);
  return stored === "parchment" ? "parchment" : "dark";
}

export function saveTheme(theme: ThemeMode): void {
  safeSet(THEME_KEY, theme);
}

function loadStringArray(key: string): string[] {
  const raw = safeGet(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function loadBookmarks(): Set<string> {
  return new Set(loadStringArray(BOOKMARKS_KEY));
}

export function saveBookmarks(bookmarks: Set<string>): void {
  safeSet(BOOKMARKS_KEY, JSON.stringify(Array.from(bookmarks).sort()));
}

export function loadReadSlugs(): Set<string> {
  return new Set(loadStringArray(READ_KEY));
}

export function saveReadSlugs(readSlugs: Set<string>): void {
  safeSet(READ_KEY, JSON.stringify(Array.from(readSlugs).sort()));
}
