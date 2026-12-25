import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  isForbiddenMediaUrl,
  isRecord,
  validateBlocklist,
  validateContextEvents,
  validateEras,
  validateFigureRecord,
  validateLearningPaths,
  type BlocklistConfig,
  type ContextEvent,
  type EraDefinition,
  type FigureRecord,
  type LearningPath,
} from "./schema.ts";

export type DataDirectoryKind = "prophets-and-sahabah" | "curated" | "stubs";

export interface LintError {
  file: string;
  slug?: string;
  rule: string;
  message: string;
}

export interface LintStats {
  total: number;
  verified: number;
  pending: number;
  prophetsAndSahabah: number;
  sequenceOnly: number;
}

export interface LintResult {
  ok: boolean;
  errors: LintError[];
  warnings: string[];
  stats: LintStats;
  blocklist?: BlocklistConfig;
  eras?: EraDefinition[];
  contextEvents?: ContextEvent[];
  learningPaths?: LearningPath[];
  records: FigureRecord[];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesBlockedSourceTerm(text: string, term: string): boolean {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized.includes(" ") || normalized.includes("'")) {
    return text.toLowerCase().includes(normalized);
  }
  return new RegExp(`\\b${escapeRegExp(normalized)}\\b`, "i").test(text);
}

function extractDomainHost(urlStr: string): string | null {
  try {
    const parsed = new URL(urlStr);
    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function isBlockedDomain(value: string, blockedDomains: string[]): string | null {
  const host = extractDomainHost(value);
  const candidate = host ?? value.toLowerCase();
  for (const domain of blockedDomains) {
    const clean = domain.toLowerCase().replace(/^www\./, "");
    if (host) {
      if (host === clean || host.endsWith(`.${clean}`)) return clean;
    } else if (new RegExp(`\\b${escapeRegExp(clean)}\\b`, "i").test(candidate)) {
      return clean;
    }
  }
  return null;
}

function scanValueForMediaUrls(
  value: unknown,
  mediaExtensions: string[],
  file: string,
  slug: string | undefined,
  fieldPath: string,
  errors: LintError[]
): void {
  if (typeof value === "string") {
    if (isForbiddenMediaUrl(value, mediaExtensions)) {
      errors.push({
        file,
        slug,
        rule: "forbidden-media",
        message: `Forbidden external media URL or extension found in ${fieldPath}: "${value}".`,
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) =>
      scanValueForMediaUrls(item, mediaExtensions, file, slug, `${fieldPath}[${idx}]`, errors)
    );
    return;
  }
  if (isRecord(value)) {
    for (const [key, val] of Object.entries(value)) {
      scanValueForMediaUrls(val, mediaExtensions, file, slug, `${fieldPath}.${key}`, errors);
    }
  }
}

function readJsonFile(filePath: string): { ok: true; data: unknown } | { ok: false; error: string } {
  try {
    const raw = readFileSync(filePath, "utf8");
    return { ok: true, data: JSON.parse(raw) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

function collectJsonFiles(dirPath: string): string[] {
  if (!existsSync(dirPath)) return [];
  return readdirSync(dirPath)
    .filter((entry) => entry.endsWith(".json"))
    .sort()
    .map((entry) => path.join(dirPath, entry));
}

export function lintDataset(options?: { rootDir?: string }): LintResult {
  const rootDir = options?.rootDir ?? process.cwd();
  const dataDir = path.join(rootDir, "data");
  const errors: LintError[] = [];
  const warnings: string[] = [];
  const records: FigureRecord[] = [];

  const stats: LintStats = {
    total: 0,
    verified: 0,
    pending: 0,
    prophetsAndSahabah: 0,
    sequenceOnly: 0,
  };

  // 1. Validate blocklist.json
  const blocklistPath = path.join(dataDir, "blocklist.json");
  let blocklist: BlocklistConfig | undefined;
  const blocklistRead = readJsonFile(blocklistPath);
  if (!blocklistRead.ok) {
    errors.push({ file: blocklistPath, rule: "parse", message: blocklistRead.error });
  } else {
    const valid = validateBlocklist(blocklistRead.data);
    if (!valid.ok) {
      valid.errors.forEach((message) =>
        errors.push({ file: blocklistPath, rule: "schema", message })
      );
    } else {
      blocklist = valid.value;
    }
  }

  // 2. Validate eras.json
  const erasPath = path.join(dataDir, "eras.json");
  let eras: EraDefinition[] | undefined;
  const erasRead = readJsonFile(erasPath);
  if (!erasRead.ok) {
    errors.push({ file: erasPath, rule: "parse", message: erasRead.error });
  } else {
    const valid = validateEras(erasRead.data);
    if (!valid.ok) {
      valid.errors.forEach((message) =>
        errors.push({ file: erasPath, rule: "schema", message })
      );
    } else {
      eras = valid.value;
    }
  }

  // 3. Validate context-events.json
  const contextPath = path.join(dataDir, "context-events.json");
  let contextEvents: ContextEvent[] | undefined;
  const contextRead = readJsonFile(contextPath);
  if (!contextRead.ok) {
    errors.push({ file: contextPath, rule: "parse", message: contextRead.error });
  } else {
    const valid = validateContextEvents(contextRead.data);
    if (!valid.ok) {
      valid.errors.forEach((message) =>
        errors.push({ file: contextPath, rule: "schema", message })
      );
    } else {
      contextEvents = valid.value;
    }
  }

  const eraIds = new Set((eras ?? []).map((e) => e.id));
  const seenSlugs = new Map<string, string>();
  const recordFiles = new Map<string, string>();

  const folders: DataDirectoryKind[] = ["prophets-and-sahabah", "curated", "stubs"];
  for (const folder of folders) {
    const folderPath = path.join(dataDir, folder);
    const files = collectJsonFiles(folderPath);
    for (const filePath of files) {
      const relFile = path.relative(rootDir, filePath).replace(/\\/g, "/");
      const parsed = readJsonFile(filePath);
      if (!parsed.ok) {
        errors.push({ file: relFile, rule: "parse", message: parsed.error });
        continue;
      }

      const items = Array.isArray(parsed.data) ? parsed.data : [parsed.data];
      items.forEach((rawItem, idx) => {
        const itemLabel = Array.isArray(parsed.data) ? `${relFile}[${idx}]` : relFile;
        const validated = validateFigureRecord(rawItem, itemLabel);
        if (!validated.ok) {
          const slugHint = isRecord(rawItem) && typeof rawItem.slug === "string" ? rawItem.slug : undefined;
          validated.errors.forEach((message) =>
            errors.push({ file: relFile, slug: slugHint, rule: "schema", message })
          );
          return;
        }

        const record = validated.value;

        // Duplicate slug check
        const existingFile = seenSlugs.get(record.slug);
        if (existingFile) {
          errors.push({
            file: relFile,
            slug: record.slug,
            rule: "duplicate-slug",
            message: `Duplicate slug "${record.slug}" already defined in ${existingFile}.`,
          });
        } else {
          seenSlugs.set(record.slug, relFile);
          recordFiles.set(record.slug, relFile);
        }

        // Protected directory checks
        if (folder === "prophets-and-sahabah") {
          if (record.domain !== "prophets_sahabah") {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "protected-folder",
              message: `Records in data/prophets-and-sahabah/ must have domain "prophets_sahabah".`,
            });
          }
          if (record.verificationStatus !== "primary_verified") {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "protected-folder",
              message: `Records in data/prophets-and-sahabah/ must be primary_verified.`,
            });
          }
          if (record.protectedManualOnly !== true) {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "protected-folder",
              message: `Records in data/prophets-and-sahabah/ must set protectedManualOnly: true.`,
            });
          }
          if (record.seededByScript === true || record.importedAt !== undefined) {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "protected-folder",
              message: `Script-imported records are forbidden inside data/prophets-and-sahabah/.`,
            });
          }
        } else if (folder === "curated") {
          if (record.verificationStatus !== "primary_verified") {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "folder-status",
              message: `Records in data/curated/ must have verificationStatus "primary_verified".`,
            });
          }
          if (record.domain === "prophets_sahabah") {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "protected-folder",
              message: `Prophets and Sahabah records belong strictly in data/prophets-and-sahabah/.`,
            });
          }
        } else if (folder === "stubs") {
          if (record.domain === "prophets_sahabah") {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "protected-folder",
              message: `Auto-seeded stubs may never target domain "prophets_sahabah".`,
            });
          }
          if (record.verificationStatus !== "seeded_pending") {
            errors.push({
              file: relFile,
              slug: record.slug,
              rule: "folder-status",
              message: `Records in data/stubs/ must have verificationStatus "seeded_pending".`,
            });
          }
        }

        // Era existence and sequence-only alignment
        if (eraIds.size > 0 && !eraIds.has(record.eraId)) {
          errors.push({
            file: relFile,
            slug: record.slug,
            rule: "invalid-era",
            message: `Unknown eraId "${record.eraId}".`,
          });
        }
        if (record.dateKind === "sequence_only" && record.eraId !== "prophetic-sequence") {
          errors.push({
            file: relFile,
            slug: record.slug,
            rule: "sequence-era",
            message: `sequence_only record must belong to eraId "prophetic-sequence".`,
          });
        }

        // Blocklist & media checks
        if (blocklist) {
          scanValueForMediaUrls(
            rawItem,
            blocklist.blockedMediaExtensions,
            relFile,
            record.slug,
            record.slug,
            errors
          );

          record.citations.forEach((cit, cIdx) => {
            const citBlob = [cit.title, cit.author ?? "", cit.location, cit.note ?? "", cit.url ?? ""].join(" ");
            for (const term of blocklist.blockedSources) {
              if (matchesBlockedSourceTerm(citBlob, term)) {
                errors.push({
                  file: relFile,
                  slug: record.slug,
                  rule: "blocked-source",
                  message: `citations[${cIdx}] references blocked source term "${term}".`,
                });
              }
            }
            if (cit.url) {
              const matchedDomain = isBlockedDomain(cit.url, blocklist.blockedDomains);
              if (matchedDomain) {
                errors.push({
                  file: relFile,
                  slug: record.slug,
                  rule: "blocked-domain",
                  message: `citations[${cIdx}].url uses blocked domain "${matchedDomain}".`,
                });
              }
            }
            const inlineDomain = isBlockedDomain(`${cit.title} ${cit.location}`, blocklist.blockedDomains);
            if (inlineDomain) {
              errors.push({
                file: relFile,
                slug: record.slug,
                rule: "blocked-domain",
                message: `citations[${cIdx}] references blocked domain "${inlineDomain}".`,
              });
            }
          });

          if (record.brief) {
            const prose = [
              record.brief.whoTheyWere,
              record.brief.whatTheyContributed,
              record.brief.whyStillKnown,
              record.brief.shapedLaterLife,
            ].join(" ");
            for (const term of blocklist.blockedSources) {
              if (matchesBlockedSourceTerm(prose, term)) {
                errors.push({
                  file: relFile,
                  slug: record.slug,
                  rule: "blocked-source",
                  message: `Biography brief contains blocked source term "${term}".`,
                });
              }
            }
            const proseDomain = isBlockedDomain(prose, blocklist.blockedDomains);
            if (proseDomain) {
              errors.push({
                file: relFile,
                slug: record.slug,
                rule: "blocked-domain",
                message: `Biography brief references blocked domain "${proseDomain}".`,
              });
            }
          }
        }

        records.push(record);
        stats.total += 1;
        if (record.verificationStatus === "primary_verified") stats.verified += 1;
        if (record.verificationStatus === "seeded_pending") stats.pending += 1;
        if (record.domain === "prophets_sahabah") stats.prophetsAndSahabah += 1;
        if (record.dateKind === "sequence_only") stats.sequenceOnly += 1;
      });
    }
  }

  // 4. Cross-record checks (self-links and dangling slugs)
  for (const record of records) {
    const file = recordFiles.get(record.slug) ?? "data/";
    for (const ref of record.influencedBy) {
      if (ref === record.slug) {
        errors.push({
          file,
          slug: record.slug,
          rule: "self-reference",
          message: `Record "${record.slug}" cannot list itself in influencedBy.`,
        });
      } else if (!seenSlugs.has(ref)) {
        warnings.push(`${file} (${record.slug}): influencedBy references unknown slug "${ref}".`);
      }
    }
    for (const ref of record.influenced) {
      if (ref === record.slug) {
        errors.push({
          file,
          slug: record.slug,
          rule: "self-reference",
          message: `Record "${record.slug}" cannot list itself in influenced.`,
        });
      } else if (!seenSlugs.has(ref)) {
        warnings.push(`${file} (${record.slug}): influenced references unknown slug "${ref}".`);
      }
    }
  }

  // 5. Validate learning-paths.json (optional only in legacy fixtures without it)
  const pathsPath = path.join(dataDir, "learning-paths.json");
  const relPathsFile = path.relative(rootDir, pathsPath).replace(/\\/g, "/");
  let learningPaths: LearningPath[] | undefined;
  if (existsSync(pathsPath)) {
    const pathsRead = readJsonFile(pathsPath);
    if (!pathsRead.ok) {
      errors.push({ file: relPathsFile, rule: "parse", message: pathsRead.error });
    } else {
      const validPaths = validateLearningPaths(pathsRead.data);
      if (!validPaths.ok) {
        validPaths.errors.forEach((message) =>
          errors.push({ file: relPathsFile, rule: "schema", message })
        );
      } else {
        learningPaths = validPaths.value;
        const recordsBySlug = new Map(records.map((rec) => [rec.slug, rec]));
        for (const lp of learningPaths) {
          const pathText = [lp.title, lp.subtitle, lp.themeTag].join(" ");
          if (blocklist) {
            scanValueForMediaUrls(lp, blocklist.blockedMediaExtensions, relPathsFile, lp.id, lp.id, errors);
            for (const term of blocklist.blockedSources) {
              if (matchesBlockedSourceTerm(pathText, term)) {
                errors.push({
                  file: relPathsFile,
                  slug: lp.id,
                  rule: "blocked-source",
                  message: `Learning path "${lp.id}" references blocked source term "${term}".`,
                });
              }
            }
            const matchedDomain = isBlockedDomain(pathText, blocklist.blockedDomains);
            if (matchedDomain) {
              errors.push({
                file: relPathsFile,
                slug: lp.id,
                rule: "blocked-domain",
                message: `Learning path "${lp.id}" references blocked domain "${matchedDomain}".`,
              });
            }
          }
          lp.steps.forEach((step, sIdx) => {
            const target = recordsBySlug.get(step.slug);
            if (!target) {
              errors.push({
                file: relPathsFile,
                slug: lp.id,
                rule: "learning-path-slug",
                message: `Learning path "${lp.id}" step[${sIdx}] references unknown slug "${step.slug}".`,
              });
            } else if (target.verificationStatus !== "primary_verified") {
              errors.push({
                file: relPathsFile,
                slug: lp.id,
                rule: "learning-path-unverified",
                message: `Learning path "${lp.id}" step[${sIdx}] ("${step.slug}") must be primary_verified.`,
              });
            }
            if (blocklist) {
              for (const term of blocklist.blockedSources) {
                if (matchesBlockedSourceTerm(step.focusNote, term)) {
                  errors.push({
                    file: relPathsFile,
                    slug: lp.id,
                    rule: "blocked-source",
                    message: `Learning path "${lp.id}" step[${sIdx}] references blocked source term "${term}".`,
                  });
                }
              }
              const stepDomain = isBlockedDomain(step.focusNote, blocklist.blockedDomains);
              if (stepDomain) {
                errors.push({
                  file: relPathsFile,
                  slug: lp.id,
                  rule: "blocked-domain",
                  message: `Learning path "${lp.id}" step[${sIdx}] references blocked domain "${stepDomain}".`,
                });
              }
            }
          });
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats,
    blocklist,
    eras,
    contextEvents,
    learningPaths,
    records,
  };
}

if (import.meta.main) {
  const result = lintDataset();
  for (const warn of result.warnings) {
    console.warn(`[WARN] ${warn}`);
  }
  if (!result.ok) {
    console.error(`[FAIL] Data lint failed with ${result.errors.length} error(s):`);
    for (const err of result.errors) {
      const slugPart = err.slug ? ` (${err.slug})` : "";
      console.error(`  - [${err.rule}] ${err.file}${slugPart}: ${err.message}`);
    }
    process.exit(1);
  }
  console.log(
    `[OK] Data lint passed: ${result.stats.total} records (${result.stats.verified} primary_verified, ${result.stats.pending} seeded_pending, ${result.stats.prophetsAndSahabah} prophets_sahabah, ${result.stats.sequenceOnly} sequence_only).`
  );
}
