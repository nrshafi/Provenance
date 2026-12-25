import type { CompactFigureIndexEntry } from "../../scripts/schema.ts";

/** Removes Arabic harakat/tashkil and tatweel, and normalizes alif, hamza, taa marbuta, and yaa variants. */
export function normalizeArabic(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "") // diacritics / harakat
    .replace(/\u0640/g, "") // tatweel
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627") // آ أ إ ٱ -> ا
    .replace(/\u0624/g, "\u0648") // ؤ -> و
    .replace(/\u0626/g, "\u064A") // ئ -> ي
    .replace(/\u0649/g, "\u064A") // ى -> ي
    .replace(/\u0629/g, "\u0647") // ة -> ه
    .replace(/\s+/g, " ")
    .trim();
}

/** Strips Latin combining accents, apostrophes/ayn/hamza marks, and punctuation for consistent matching. */
export function normalizeLatin(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['‘’`ʿʾ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeSearchText(input: string): string {
  return normalizeArabic(normalizeLatin(input));
}

function isSubsequence(needle: string, haystack: string): boolean {
  if (needle.length < 3) return false;
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j += 1) {
    if (haystack[j] === needle[i]) i += 1;
  }
  return i === needle.length;
}

export interface SearchHit {
  figure: CompactFigureIndexEntry;
  score: number;
}

export function scoreFigureMatch(
  figure: CompactFigureIndexEntry,
  rawQuery: string
): number {
  const query = normalizeSearchText(rawQuery);
  if (!query) return 1;

  const tokens = query.split(" ").filter(Boolean);
  const nameNorm = normalizeSearchText(figure.name);
  const arabicNorm = figure.arabicName ? normalizeSearchText(figure.arabicName) : "";
  const translitNorms = figure.transliterations.map(normalizeSearchText);
  const worksNorms = figure.coreWorks.map(normalizeSearchText);
  const metaNorm = normalizeSearchText(
    `${figure.region} ${figure.civilization} ${figure.domain.replace(/_/g, " ")}`
  );

  let score = 0;

  // Exact / prefix boosts
  if (nameNorm === query || arabicNorm === query || translitNorms.includes(query)) {
    score += 120;
  } else if (
    nameNorm.startsWith(query) ||
    (arabicNorm && arabicNorm.startsWith(query)) ||
    translitNorms.some((t) => t.startsWith(query))
  ) {
    score += 80;
  } else if (nameNorm.includes(query)) {
    score += 60;
  } else if (arabicNorm && arabicNorm.includes(query)) {
    score += 65;
  } else if (translitNorms.some((t) => t.includes(query))) {
    score += 55;
  } else if (worksNorms.some((w) => w.includes(query))) {
    score += 48;
  } else if (metaNorm.includes(query)) {
    score += 24;
  }

  // Token-level scoring (supports multi-word partial queries)
  let matchedTokens = 0;
  const fullCorpus = [nameNorm, arabicNorm, ...translitNorms, ...worksNorms, metaNorm]
    .filter(Boolean)
    .join(" ");

  for (const token of tokens) {
    if (nameNorm.includes(token) || (arabicNorm && arabicNorm.includes(token))) {
      matchedTokens += 1;
      score += 16;
    } else if (translitNorms.some((t) => t.includes(token))) {
      matchedTokens += 1;
      score += 14;
    } else if (worksNorms.some((w) => w.includes(token))) {
      matchedTokens += 1;
      score += 12;
    } else if (metaNorm.includes(token)) {
      matchedTokens += 1;
      score += 6;
    } else if (
      token.length >= 4 &&
      (isSubsequence(token, nameNorm) ||
        translitNorms.some((t) => isSubsequence(token, t)) ||
        worksNorms.some((w) => isSubsequence(token, w)))
    ) {
      matchedTokens += 1;
      score += 4;
    }
  }

  if (matchedTokens === tokens.length && tokens.length > 0) {
    return score + 10;
  }

  // Allow fuzzy fallback only if the whole compact query is a tight subsequence of name/translit/work
  const compactQuery = query.replace(/\s+/g, "");
  if (
    score === 0 &&
    compactQuery.length >= 4 &&
    (isSubsequence(compactQuery, nameNorm.replace(/\s+/g, "")) ||
      translitNorms.some((t) => isSubsequence(compactQuery, t.replace(/\s+/g, ""))) ||
      (arabicNorm && arabicNorm.replace(/\s+/g, "").includes(compactQuery)))
  ) {
    return 12;
  }

  return matchedTokens === tokens.length && fullCorpus.length > 0 ? score : 0;
}

export function searchFigures(
  figures: CompactFigureIndexEntry[],
  rawQuery: string
): CompactFigureIndexEntry[] {
  const query = rawQuery.trim();
  if (!query) return figures;
  const hits: SearchHit[] = [];
  for (const figure of figures) {
    const score = scoreFigureMatch(figure, query);
    if (score > 0) hits.push({ figure, score });
  }
  hits.sort((a, b) => b.score - a.score || a.figure.name.localeCompare(b.figure.name));
  return hits.map((h) => h.figure);
}
