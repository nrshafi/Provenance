import { describe, expect, test } from "bun:test";
import type { CompactFigureIndexEntry } from "../scripts/schema.ts";
import { normalizeArabic, searchFigures } from "../src/engine/search.ts";

const sampleFigures: CompactFigureIndexEntry[] = [
  {
    slug: "muhammad",
    name: "Muhammad",
    arabicName: "محمد",
    transliterations: ["Ahmad"],
    domain: "prophets_sahabah",
    eraId: "early-islam",
    region: "Arabia",
    civilization: "Early Islam",
    dateKind: "dated",
    birthYear: 570,
    deathYear: 632,
    verificationStatus: "primary_verified",
    coreWorks: ["The Quran"],
    citationCount: 3,
    influencedBy: [],
    influenced: [],
  },
  {
    slug: "ibrahim",
    name: "Ibrahim",
    arabicName: "إبراهيم",
    transliterations: ["Abraham"],
    domain: "prophets_sahabah",
    eraId: "prophetic-sequence",
    region: "Near East",
    civilization: "Prophetic",
    dateKind: "sequence_only",
    sequenceOrder: 6,
    birthYear: null,
    deathYear: null,
    verificationStatus: "primary_verified",
    coreWorks: [],
    citationCount: 2,
    influencedBy: [],
    influenced: [],
  },
  {
    slug: "abu-hanifa",
    name: "Abu Hanifa al-Nu'man",
    arabicName: "أبو حنيفة النعمان",
    transliterations: ["Imam Azam"],
    domain: "islamic_scholars",
    eraId: "early-islam",
    region: "Iraq",
    civilization: "Abbasid",
    dateKind: "dated",
    birthYear: 699,
    deathYear: 767,
    verificationStatus: "primary_verified",
    coreWorks: ["al-Fiqh al-Akbar"],
    citationCount: 2,
    influencedBy: [],
    influenced: [],
  },
  {
    slug: "musa",
    name: "Musa",
    arabicName: "موسى",
    transliterations: ["Moses"],
    domain: "prophets_sahabah",
    eraId: "prophetic-sequence",
    region: "Egypt",
    civilization: "Prophetic",
    dateKind: "sequence_only",
    sequenceOrder: 14,
    birthYear: null,
    deathYear: null,
    verificationStatus: "primary_verified",
    coreWorks: [],
    citationCount: 2,
    influencedBy: [],
    influenced: [],
  },
  {
    slug: "ibn-sina",
    name: "Ibn Sina",
    arabicName: "ابن سينا",
    transliterations: ["Avicenna"],
    domain: "scientists_inventors",
    eraId: "golden-age",
    region: "Persia",
    civilization: "Samanid",
    dateKind: "dated",
    birthYear: 980,
    deathYear: 1037,
    verificationStatus: "primary_verified",
    coreWorks: ["al-Qanun fi al-Tibb (Canon of Medicine)"],
    citationCount: 2,
    influencedBy: [],
    influenced: [],
  },
  {
    slug: "ibn-al-haytham",
    name: "Ibn al-Haytham",
    arabicName: "الحسن بن الهيثم",
    transliterations: ["Alhazen"],
    domain: "scientists_inventors",
    eraId: "golden-age",
    region: "Egypt",
    civilization: "Fatimid",
    dateKind: "dated",
    birthYear: 965,
    deathYear: 1040,
    verificationStatus: "primary_verified",
    coreWorks: ["Kitab al-Manazir (Book of Optics)"],
    citationCount: 1,
    influencedBy: [],
    influenced: [],
  },
  {
    slug: "newton",
    name: "Isaac Newton",
    transliterations: ["Newton"],
    domain: "scientists_inventors",
    eraId: "late-medieval-early-modern",
    region: "England",
    civilization: "Early Modern Britain",
    dateKind: "dated",
    birthYear: 1643,
    deathYear: 1727,
    verificationStatus: "primary_verified",
    coreWorks: ["Philosophiae Naturalis Principia Mathematica (1687)"],
    citationCount: 2,
    influencedBy: [],
    influenced: [],
  },
];

describe("search engine normalization and matching", () => {
  test("normalizes Arabic diacritics, alif/hamza, taa marbuta, and alif maqsura", () => {
    expect(normalizeArabic("مُحَمَّد")).toBe("محمد");
    expect(normalizeArabic("إِبْرَاهِيم")).toBe("ابراهيم");
    expect(normalizeArabic("أَبُو حَنِيفَة")).toBe("ابو حنيفه");
    expect(normalizeArabic("مُوسَى")).toBe("موسي");
  });

  test("matches Arabic queries regardless of diacritics or variant letters", () => {
    expect(searchFigures(sampleFigures, "مُحَمَّد")[0]?.slug).toBe("muhammad");
    expect(searchFigures(sampleFigures, "ابراهيم")[0]?.slug).toBe("ibrahim");
    expect(searchFigures(sampleFigures, "ابو حنيفه")[0]?.slug).toBe("abu-hanifa");
    expect(searchFigures(sampleFigures, "موسي")[0]?.slug).toBe("musa");
  });

  test("matches transliterations and core works", () => {
    expect(searchFigures(sampleFigures, "Avicenna")[0]?.slug).toBe("ibn-sina");
    expect(searchFigures(sampleFigures, "Alhazen")[0]?.slug).toBe("ibn-al-haytham");
    expect(searchFigures(sampleFigures, "Principia")[0]?.slug).toBe("newton");
    expect(searchFigures(sampleFigures, "Kitab al-Manazir")[0]?.slug).toBe("ibn-al-haytham");
  });
});
