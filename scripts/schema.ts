export const MAX_ALLOWED_YEAR = 2020;

export const DOMAIN_IDS = [
  "prophets_sahabah",
  "islamic_scholars",
  "scientists_inventors",
  "philosophers_thinkers",
  "rulers_builders",
] as const;

export type DomainId = (typeof DOMAIN_IDS)[number];

export const VERIFICATION_STATUSES = [
  "primary_verified",
  "seeded_pending",
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const DATE_KINDS = ["sequence_only", "dated"] as const;

export type DateKind = (typeof DATE_KINDS)[number];

export const CITATION_SOURCE_TYPES = [
  "quran",
  "hadith_sahih",
  "primary_treatise",
  "primary_chronicle",
  "academic_edition",
  "archive",
] as const;

export type CitationSourceType = (typeof CITATION_SOURCE_TYPES)[number];

export const PROPHET_MEDALLION_IDS = [
  "adam",
  "idris",
  "nuh",
  "hud",
  "salih",
  "ibrahim",
  "lut",
  "ismail",
  "ishaq",
  "yaqub",
  "yusuf",
  "ayyub",
  "shuayb",
  "musa",
  "harun",
  "dhul-kifl",
  "dawud",
  "sulayman",
  "ilyas",
  "al-yasa",
  "yunus",
  "zakariyya",
  "yahya",
  "isa",
  "muhammad",
] as const;

export type ProphetMedallionId = (typeof PROPHET_MEDALLION_IDS)[number];

export interface Citation {
  title: string;
  author?: string;
  sourceType: CitationSourceType;
  location: string;
  url?: string;
  note?: string;
}

export interface BiographyBrief {
  whoTheyWere: string;
  whatTheyContributed: string;
  whyStillKnown: string;
  shapedLaterLife: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface FigureRecord {
  slug: string;
  name: string;
  arabicName?: string;
  honorific?: string;
  transliterations: string[];
  domain: DomainId;
  eraId: string;
  region: string;
  civilization: string;
  dateKind: DateKind;
  sequenceOrder?: number;
  birthYear: number | null;
  deathYear: number | null;
  birthHijri?: string | null;
  deathHijri?: string | null;
  birthApprox?: boolean;
  deathApprox?: boolean;
  verificationStatus: VerificationStatus;
  protectedManualOnly?: boolean;
  medallionId?: ProphetMedallionId;
  wikidataId?: string;
  coreWorks: string[];
  brief: BiographyBrief | null;
  citations: Citation[];
  influencedBy: string[];
  influenced: string[];
  coordinates?: Coordinates;
  importedAt?: string;
  seededByScript?: boolean;
}

export interface CompactFigureIndexEntry {
  slug: string;
  name: string;
  arabicName?: string;
  honorific?: string;
  transliterations: string[];
  domain: DomainId;
  eraId: string;
  region: string;
  civilization: string;
  dateKind: DateKind;
  sequenceOrder?: number;
  birthYear: number | null;
  deathYear: number | null;
  birthHijri?: string | null;
  deathHijri?: string | null;
  birthApprox?: boolean;
  deathApprox?: boolean;
  verificationStatus: VerificationStatus;
  medallionId?: ProphetMedallionId;
  coreWorks: string[];
  citationCount: number;
  influencedBy: string[];
  influenced: string[];
  coordinates?: Coordinates;
}

export const LEARNING_PATH_VIEWS = [
  "timeline",
  "lineage",
  "map",
  "grid",
] as const;

export type LearningPathRecommendedView = (typeof LEARNING_PATH_VIEWS)[number];

export interface LearningPathStep {
  slug: string;
  focusNote: string;
}

export interface LearningPath {
  id: string;
  title: string;
  subtitle: string;
  themeTag: string;
  recommendedView: LearningPathRecommendedView;
  estimatedMinutes: number;
  steps: LearningPathStep[];
}

export interface EraDefinition {
  id: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  isSequenceOnly: boolean;
  startYear: number | null;
  endYear: number | null;
  pixelsPerYearBase: number;
}

export interface ContextEvent {
  id: string;
  label: string;
  startYear: number;
  endYear: number;
  region: string;
  kind: "empire" | "institution" | "event";
  note: string;
}

export interface BlocklistConfig {
  blockedDomains: string[];
  blockedSources: string[];
  blockedMediaExtensions: string[];
}

export interface DataIndexPayload {
  generatedAt: string;
  eras: EraDefinition[];
  contextEvents: ContextEvent[];
  learningPaths: LearningPath[];
  figures: CompactFigureIndexEntry[];
}

export interface DataManifest {
  version: string;
  indexPath: string;
  totalFigures: number;
  verifiedCount: number;
  pendingCount: number;
  figures: Record<string, string>;
}

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MEDIA_URL_PATTERN =
  /\.(jpg|jpeg|png|webp|gif|bmp|avif|mp3|wav|ogg|m4a|flac|mp4|webm|mov|avi)(\?.*|#.*)?$/i;
const FORBIDDEN_IMAGE_HOSTS = [
  "wikimedia.org/wikipedia/commons",
  "upload.wikimedia.org",
  "images.unsplash.com",
  "i.imgur.com",
  "youtube.com/watch",
  "youtu.be/",
];
const FORBIDDEN_PROSE_KEYS = ["summary", "bio", "biography", "description", "prose", "body"];

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDomainId(value: unknown): value is DomainId {
  return typeof value === "string" && (DOMAIN_IDS as readonly string[]).includes(value);
}

export function isProphetMedallionId(value: unknown): value is ProphetMedallionId {
  return (
    typeof value === "string" &&
    (PROPHET_MEDALLION_IDS as readonly string[]).includes(value)
  );
}

export function isForbiddenMediaUrl(value: string, extraExtensions: string[] = []): boolean {
  const lower = value.trim().toLowerCase();
  if (!lower) return false;
  if (lower.startsWith("data:image/") || lower.startsWith("data:audio/") || lower.startsWith("data:video/")) {
    return true;
  }
  if (MEDIA_URL_PATTERN.test(lower)) {
    return true;
  }
  for (const host of FORBIDDEN_IMAGE_HOSTS) {
    if (lower.includes(host)) return true;
  }
  for (const ext of extraExtensions) {
    const clean = ext.toLowerCase();
    if (clean && new RegExp(`\\${clean}(\\?.*|#.*)?$`, "i").test(lower)) {
      return true;
    }
  }
  return false;
}

export function validateBlocklist(input: unknown): ValidationResult<BlocklistConfig> {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, errors: ["blocklist.json must be a JSON object."] };
  }
  const fields: (keyof BlocklistConfig)[] = [
    "blockedDomains",
    "blockedSources",
    "blockedMediaExtensions",
  ];
  for (const field of fields) {
    const value = input[field];
    if (!Array.isArray(value) || !value.every(isNonEmptyString)) {
      errors.push(`blocklist.${field} must be a non-empty array of strings.`);
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: input as unknown as BlocklistConfig };
}

export function validateEras(input: unknown): ValidationResult<EraDefinition[]> {
  const errors: string[] = [];
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, errors: ["eras.json must be a non-empty array."] };
  }
  const ids = new Set<string>();
  input.forEach((raw, idx) => {
    const prefix = `eras[${idx}]`;
    if (!isRecord(raw)) {
      errors.push(`${prefix} must be an object.`);
      return;
    }
    if (!isNonEmptyString(raw.id) || !SLUG_PATTERN.test(raw.id)) {
      errors.push(`${prefix}.id must be a kebab-case string.`);
    } else if (ids.has(raw.id)) {
      errors.push(`${prefix}.id duplicates "${raw.id}".`);
    } else {
      ids.add(raw.id);
    }
    if (!isNonEmptyString(raw.label)) errors.push(`${prefix}.label is required.`);
    if (!isNonEmptyString(raw.shortLabel)) errors.push(`${prefix}.shortLabel is required.`);
    if (!isNonEmptyString(raw.subtitle)) errors.push(`${prefix}.subtitle is required.`);
    if (typeof raw.isSequenceOnly !== "boolean") {
      errors.push(`${prefix}.isSequenceOnly must be a boolean.`);
    } else if (raw.isSequenceOnly) {
      if (raw.startYear !== null || raw.endYear !== null) {
        errors.push(`${prefix} sequence-only era must have null startYear and endYear.`);
      }
    } else {
      if (typeof raw.startYear !== "number" || !Number.isInteger(raw.startYear)) {
        errors.push(`${prefix}.startYear must be an integer.`);
      }
      if (typeof raw.endYear !== "number" || !Number.isInteger(raw.endYear)) {
        errors.push(`${prefix}.endYear must be an integer.`);
      } else if (raw.endYear > MAX_ALLOWED_YEAR) {
        errors.push(`${prefix}.endYear cannot exceed ${MAX_ALLOWED_YEAR}.`);
      }
      if (
        typeof raw.startYear === "number" &&
        typeof raw.endYear === "number" &&
        raw.startYear >= raw.endYear
      ) {
        errors.push(`${prefix}.startYear must be less than endYear.`);
      }
      if (typeof raw.pixelsPerYearBase !== "number" || raw.pixelsPerYearBase <= 0) {
        errors.push(`${prefix}.pixelsPerYearBase must be positive for dated eras.`);
      }
    }
  });
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: input as EraDefinition[] };
}

export function validateContextEvents(input: unknown): ValidationResult<ContextEvent[]> {
  const errors: string[] = [];
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, errors: ["context-events.json must be a non-empty array."] };
  }
  const ids = new Set<string>();
  input.forEach((raw, idx) => {
    const prefix = `contextEvents[${idx}]`;
    if (!isRecord(raw)) {
      errors.push(`${prefix} must be an object.`);
      return;
    }
    if (!isNonEmptyString(raw.id) || !SLUG_PATTERN.test(raw.id)) {
      errors.push(`${prefix}.id must be a kebab-case string.`);
    } else if (ids.has(raw.id)) {
      errors.push(`${prefix}.id duplicates "${raw.id}".`);
    } else {
      ids.add(raw.id);
    }
    if (!isNonEmptyString(raw.label)) errors.push(`${prefix}.label is required.`);
    if (!isNonEmptyString(raw.region)) errors.push(`${prefix}.region is required.`);
    if (!isNonEmptyString(raw.note)) errors.push(`${prefix}.note is required.`);
    if (raw.kind !== "empire" && raw.kind !== "institution" && raw.kind !== "event") {
      errors.push(`${prefix}.kind must be empire, institution, or event.`);
    }
    if (typeof raw.startYear !== "number" || !Number.isInteger(raw.startYear) || raw.startYear === 0) {
      errors.push(`${prefix}.startYear must be a non-zero integer.`);
    }
    if (typeof raw.endYear !== "number" || !Number.isInteger(raw.endYear) || raw.endYear === 0) {
      errors.push(`${prefix}.endYear must be a non-zero integer.`);
    } else if (raw.endYear > MAX_ALLOWED_YEAR) {
      errors.push(`${prefix}.endYear cannot exceed ${MAX_ALLOWED_YEAR}.`);
    }
    if (
      typeof raw.startYear === "number" &&
      typeof raw.endYear === "number" &&
      raw.startYear > raw.endYear
    ) {
      errors.push(`${prefix}.startYear must be <= endYear.`);
    }
  });
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: input as ContextEvent[] };
}

export function validateFigureRecord(
  input: unknown,
  label = "figure"
): ValidationResult<FigureRecord> {
  const errors: string[] = [];
  if (!isRecord(input)) {
    return { ok: false, errors: [`${label}: record must be a JSON object.`] };
  }

  if (!isNonEmptyString(input.slug) || !SLUG_PATTERN.test(input.slug)) {
    errors.push(`${label}: slug must be a non-empty kebab-case string.`);
  }
  if (!isNonEmptyString(input.name)) {
    errors.push(`${label}: name is required.`);
  }
  if (input.arabicName !== undefined && !isNonEmptyString(input.arabicName)) {
    errors.push(`${label}: arabicName must be a non-empty string if provided.`);
  }
  if (input.honorific !== undefined && !isNonEmptyString(input.honorific)) {
    errors.push(`${label}: honorific must be a non-empty string if provided.`);
  }
  if (!Array.isArray(input.transliterations) || !input.transliterations.every((s) => typeof s === "string")) {
    errors.push(`${label}: transliterations must be an array of strings.`);
  }
  if (!isDomainId(input.domain)) {
    errors.push(`${label}: invalid domain "${String(input.domain)}".`);
  }
  if (!isNonEmptyString(input.eraId)) {
    errors.push(`${label}: eraId is required.`);
  }
  if (!isNonEmptyString(input.region)) {
    errors.push(`${label}: region is required.`);
  }
  if (!isNonEmptyString(input.civilization)) {
    errors.push(`${label}: civilization is required.`);
  }

  if (input.dateKind !== "sequence_only" && input.dateKind !== "dated") {
    errors.push(`${label}: dateKind must be "sequence_only" or "dated".`);
  } else if (input.dateKind === "sequence_only") {
    if (input.domain !== "prophets_sahabah") {
      errors.push(`${label}: sequence_only records are only permitted in prophets_sahabah.`);
    }
    if (
      typeof input.sequenceOrder !== "number" ||
      !Number.isInteger(input.sequenceOrder) ||
      input.sequenceOrder < 1
    ) {
      errors.push(`${label}: sequence_only record requires positive integer sequenceOrder.`);
    }
    if (input.birthYear !== null || input.deathYear !== null) {
      errors.push(`${label}: sequence_only record must have null birthYear and deathYear.`);
    }
  } else {
    if (typeof input.deathYear !== "number" || !Number.isInteger(input.deathYear)) {
      errors.push(`${label}: dated record must include integer deathYear (no living figures).`);
    } else {
      if (input.deathYear === 0) {
        errors.push(`${label}: historical year 0 does not exist.`);
      }
      if (input.deathYear > MAX_ALLOWED_YEAR) {
        errors.push(`${label}: deathYear ${input.deathYear} exceeds hard cap ${MAX_ALLOWED_YEAR}.`);
      }
    }
    if (input.birthYear !== null) {
      if (typeof input.birthYear !== "number" || !Number.isInteger(input.birthYear)) {
        errors.push(`${label}: birthYear must be an integer or null.`);
      } else {
        if (input.birthYear === 0) {
          errors.push(`${label}: historical year 0 does not exist.`);
        }
        if (input.birthYear > MAX_ALLOWED_YEAR) {
          errors.push(`${label}: birthYear ${input.birthYear} exceeds hard cap ${MAX_ALLOWED_YEAR}.`);
        }
        if (typeof input.deathYear === "number" && input.birthYear > input.deathYear) {
          errors.push(`${label}: birthYear (${input.birthYear}) cannot exceed deathYear (${input.deathYear}).`);
        }
      }
    }
  }

  if (
    input.verificationStatus !== "primary_verified" &&
    input.verificationStatus !== "seeded_pending"
  ) {
    errors.push(`${label}: invalid verificationStatus "${String(input.verificationStatus)}".`);
  }

  if (input.medallionId !== undefined && !isProphetMedallionId(input.medallionId)) {
    errors.push(`${label}: invalid medallionId "${String(input.medallionId)}".`);
  }

  if (!Array.isArray(input.coreWorks) || !input.coreWorks.every(isNonEmptyString)) {
    errors.push(`${label}: coreWorks must be an array of non-empty strings.`);
  }
  if (!Array.isArray(input.influencedBy) || !input.influencedBy.every(isNonEmptyString)) {
    errors.push(`${label}: influencedBy must be an array of strings.`);
  }
  if (!Array.isArray(input.influenced) || !input.influenced.every(isNonEmptyString)) {
    errors.push(`${label}: influenced must be an array of strings.`);
  }

  if (input.coordinates !== undefined) {
    if (
      !isRecord(input.coordinates) ||
      typeof input.coordinates.lat !== "number" ||
      typeof input.coordinates.lng !== "number" ||
      !Number.isFinite(input.coordinates.lat) ||
      !Number.isFinite(input.coordinates.lng) ||
      input.coordinates.lat < -90 ||
      input.coordinates.lat > 90 ||
      input.coordinates.lng < -180 ||
      input.coordinates.lng > 180
    ) {
      errors.push(`${label}: coordinates must have finite lat [-90, 90] and lng [-180, 180].`);
    }
  }

  if (!Array.isArray(input.citations)) {
    errors.push(`${label}: citations must be an array.`);
  } else {
    input.citations.forEach((cit, idx) => {
      if (!isRecord(cit)) {
        errors.push(`${label}: citations[${idx}] must be an object.`);
        return;
      }
      if (!isNonEmptyString(cit.title)) {
        errors.push(`${label}: citations[${idx}].title is required.`);
      }
      if (!isNonEmptyString(cit.location)) {
        errors.push(`${label}: citations[${idx}].location is required.`);
      }
      if (
        typeof cit.sourceType !== "string" ||
        !(CITATION_SOURCE_TYPES as readonly string[]).includes(cit.sourceType)
      ) {
        errors.push(`${label}: citations[${idx}].sourceType is invalid.`);
      }
      if (cit.url !== undefined && !isNonEmptyString(cit.url)) {
        errors.push(`${label}: citations[${idx}].url must be a non-empty string if present.`);
      }
    });
  }

  if (input.verificationStatus === "primary_verified") {
    if (!Array.isArray(input.citations) || input.citations.length === 0) {
      errors.push(`${label}: primary_verified record must include at least one citation.`);
    }
    if (!isRecord(input.brief)) {
      errors.push(`${label}: primary_verified record must include a 4-part brief object.`);
    } else {
      const briefKeys: (keyof BiographyBrief)[] = [
        "whoTheyWere",
        "whatTheyContributed",
        "whyStillKnown",
        "shapedLaterLife",
      ];
      for (const key of briefKeys) {
        if (!isNonEmptyString(input.brief[key])) {
          errors.push(`${label}: brief.${key} must be a non-empty string.`);
        }
      }
    }
  } else if (input.verificationStatus === "seeded_pending") {
    if (input.brief !== null) {
      errors.push(`${label}: seeded_pending stub must have brief set to null (zero auto-written prose).`);
    }
    for (const key of FORBIDDEN_PROSE_KEYS) {
      if (key in input && input[key] !== undefined && input[key] !== null) {
        errors.push(`${label}: seeded_pending stub must not contain prose field "${key}".`);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: input as unknown as FigureRecord };
}

export function validateLearningPaths(input: unknown): ValidationResult<LearningPath[]> {
  const errors: string[] = [];
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, errors: ["learning-paths.json must be a non-empty array."] };
  }
  const ids = new Set<string>();
  input.forEach((raw, idx) => {
    const prefix = `learningPaths[${idx}]`;
    if (!isRecord(raw)) {
      errors.push(`${prefix} must be an object.`);
      return;
    }
    if (!isNonEmptyString(raw.id) || !SLUG_PATTERN.test(raw.id)) {
      errors.push(`${prefix}.id must be a kebab-case string.`);
    } else if (ids.has(raw.id)) {
      errors.push(`${prefix}.id duplicates "${raw.id}".`);
    } else {
      ids.add(raw.id);
    }
    if (!isNonEmptyString(raw.title)) errors.push(`${prefix}.title is required.`);
    if (!isNonEmptyString(raw.subtitle)) errors.push(`${prefix}.subtitle is required.`);
    if (!isNonEmptyString(raw.themeTag)) errors.push(`${prefix}.themeTag is required.`);
    if (
      typeof raw.recommendedView !== "string" ||
      !(LEARNING_PATH_VIEWS as readonly string[]).includes(raw.recommendedView)
    ) {
      errors.push(`${prefix}.recommendedView must be one of ${LEARNING_PATH_VIEWS.join(", ")}.`);
    }
    if (
      typeof raw.estimatedMinutes !== "number" ||
      !Number.isInteger(raw.estimatedMinutes) ||
      raw.estimatedMinutes < 1
    ) {
      errors.push(`${prefix}.estimatedMinutes must be a positive integer.`);
    }
    if (!Array.isArray(raw.steps) || raw.steps.length < 2) {
      errors.push(`${prefix}.steps must contain at least 2 steps.`);
      return;
    }
    const stepSlugs = new Set<string>();
    raw.steps.forEach((step, sIdx) => {
      const sPrefix = `${prefix}.steps[${sIdx}]`;
      if (!isRecord(step)) {
        errors.push(`${sPrefix} must be an object.`);
        return;
      }
      if (!isNonEmptyString(step.slug) || !SLUG_PATTERN.test(step.slug)) {
        errors.push(`${sPrefix}.slug must be a kebab-case string.`);
      } else if (stepSlugs.has(step.slug)) {
        errors.push(`${sPrefix}.slug duplicates "${step.slug}" within path.`);
      } else {
        stepSlugs.add(step.slug);
      }
      if (!isNonEmptyString(step.focusNote)) {
        errors.push(`${sPrefix}.focusNote is required.`);
      }
    });
  });
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: input as LearningPath[] };
}
