import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LIBRARY_CATEGORIES,
  LIBRARY_CROPS,
  LIBRARY_ENTRIES,
  filterLibraryEntries,
  normalizeKeyword,
  searchLibraryEntries,
} from "./cropLibrary.ts";
import {
  LIBRARY_CROP_NAMES,
  LIBRARY_TEXTS,
  getEntryText,
  getLibraryCropName,
  getLibraryEntries,
  getLibraryEntry,
} from "./cropLibraryTexts.ts";
import {
  LIBRARY_UI_STRINGS,
  getLibraryUiStrings,
  normalizeLibraryLanguage,
} from "./cropLibraryUiText.ts";

const LANGUAGES = ["en", "te", "hi", "ta"];
const SECTIONS = ["symptoms", "prevention", "organic", "chemical"];

test("catalog contains 42 entries across 12 crops", () => {
  assert.equal(LIBRARY_ENTRIES.length, 42);
  assert.equal(LIBRARY_CROPS.length, 12);
  const expectedCounts = {
    rice: 5,
    cotton: 5,
    chilli: 5,
    maize: 3,
    groundnut: 3,
    tomato: 3,
    wheat: 3,
    sugarcane: 3,
    tur: 3,
    soybean: 3,
    potato: 3,
    banana: 3,
  };
  for (const crop of LIBRARY_CROPS) {
    const count = LIBRARY_ENTRIES.filter(
      (entry) => entry.crop === crop
    ).length;
    assert.equal(count, expectedCounts[crop], `expected entries for ${crop}`);
  }
  const ids = new Set(LIBRARY_ENTRIES.map((entry) => entry.id));
  assert.equal(ids.size, 42);
});

test("catalog covers pest, disease and deficiency categories", () => {
  for (const category of LIBRARY_CATEGORIES) {
    const count = LIBRARY_ENTRIES.filter(
      (entry) => entry.category === category
    ).length;
    assert.ok(count > 0, `expected at least one ${category} entry`);
  }
  assert.equal(
    LIBRARY_ENTRIES.filter((entry) => entry.category === "pest").length,
    14
  );
  assert.equal(
    LIBRARY_ENTRIES.filter((entry) => entry.category === "disease").length,
    15
  );
  assert.equal(
    LIBRARY_ENTRIES.filter((entry) => entry.category === "deficiency").length,
    13
  );
});

test("every entry has keywords for searching", () => {
  for (const entry of LIBRARY_ENTRIES) {
    assert.ok(entry.keywords.length >= 3, `${entry.id} needs keywords`);
    for (const keyword of entry.keywords) {
      assert.ok(keyword.trim().length > 0, `${entry.id} has blank keyword`);
    }
  }
});

test("normalizeKeyword trims and lowercases", () => {
  assert.equal(normalizeKeyword("  Blast  "), "blast");
  assert.equal(normalizeKeyword(""), "");
  assert.equal(normalizeKeyword(undefined), "");
});

test("crop filtering returns only the selected crop", () => {
  const rice = filterLibraryEntries(LIBRARY_ENTRIES, {
    crop: "rice",
    category: "all",
    query: "",
  });
  assert.equal(rice.length, 5);
  assert.ok(rice.every((entry) => entry.crop === "rice"));

  const chilliPests = filterLibraryEntries(LIBRARY_ENTRIES, {
    crop: "chilli",
    category: "pest",
    query: "",
  });
  assert.equal(chilliPests.length, 2);
  assert.deepEqual(
    chilliPests.map((entry) => entry.id).sort(),
    ["chilli-thrips", "chilli-yellow-mite"]
  );
});

test("category filtering returns only the selected category", () => {
  const diseases = filterLibraryEntries(LIBRARY_ENTRIES, {
    crop: "all",
    category: "disease",
    query: "",
  });
  assert.equal(diseases.length, 15);
  assert.ok(diseases.every((entry) => entry.category === "disease"));
});

test("keyword filtering matches entry keywords case-insensitively", () => {
  const blast = filterLibraryEntries(LIBRARY_ENTRIES, {
    crop: "all",
    category: "all",
    query: "BLAST",
  });
  assert.deepEqual(
    blast.map((entry) => entry.id),
    ["rice-blast"]
  );

  const wilt = filterLibraryEntries(LIBRARY_ENTRIES, {
    crop: "cotton",
    category: "all",
    query: "wilt",
  });
  assert.deepEqual(
    wilt.map((entry) => entry.id),
    ["cotton-fusarium-wilt"]
  );

  const none = filterLibraryEntries(LIBRARY_ENTRIES, {
    crop: "all",
    category: "all",
    query: "no-such-problem-xyz",
  });
  assert.equal(none.length, 0);
});

test("localized search matches names, scientific names and symptoms", () => {
  const entries = getLibraryEntries("en");
  const byName = searchLibraryEntries(entries, {
    crop: "all",
    category: "all",
    query: "brown planthopper",
  });
  assert.deepEqual(
    byName.map((entry) => entry.id),
    ["rice-brown-planthopper"]
  );

  const byScience = searchLibraryEntries(entries, {
    crop: "all",
    category: "all",
    query: "nilaparvata",
  });
  assert.deepEqual(
    byScience.map((entry) => entry.id),
    ["rice-brown-planthopper"]
  );

  const bySymptom = searchLibraryEntries(entries, {
    crop: "rice",
    category: "pest",
    query: "hopper burn",
  });
  assert.deepEqual(
    bySymptom.map((entry) => entry.id),
    ["rice-brown-planthopper"]
  );
});

test("English contains complete text for every entry; other languages fall back to English for new entries", () => {
  for (const language of LANGUAGES) {
    const texts = LIBRARY_TEXTS[language];
    assert.ok(texts, `missing language ${language}`);
    for (const meta of LIBRARY_ENTRIES) {
      const entry = language === "en" ? texts[meta.id] : getEntryText(language, meta.id);
      assert.ok(entry, `${language} missing ${meta.id}`);
      assert.ok(entry.name.trim().length > 0, `${language}/${meta.id} name`);
      assert.ok(
        entry.scientificName.trim().length > 0,
        `${language}/${meta.id} scientificName`
      );
      assert.ok(
        entry.summary.trim().length > 0,
        `${language}/${meta.id} summary`
      );
      for (const section of SECTIONS) {
        const items = entry[section];
        assert.ok(
          Array.isArray(items) && items.length >= 4,
          `${language}/${meta.id} ${section} must have at least 4 items`
        );
        for (const item of items) {
          assert.ok(
            item.trim().length > 0,
            `${language}/${meta.id} ${section} has blank item`
          );
        }
      }
    }
  }
});

test("getLibraryEntries returns localized entries with metadata", () => {
  for (const language of LANGUAGES) {
    const entries = getLibraryEntries(language);
    assert.equal(entries.length, 42);
    for (const entry of entries) {
      assert.ok(entry.crop, `${language}/${entry.id} crop`);
      assert.ok(entry.category, `${language}/${entry.id} category`);
      assert.ok(entry.name.trim().length > 0);
      assert.ok(entry.summary.trim().length > 0);
    }
  }
  const english = getLibraryEntry("en", "rice-blast");
  const telugu = getLibraryEntry("te", "rice-blast");
  assert.ok(english && telugu);
  assert.notEqual(english.name, telugu.name);
  assert.equal(getLibraryEntry("en", "no-such-entry"), undefined);
});

test("fallback to English works for unknown languages and entries", () => {
  const fallback = getEntryText("xx", "rice-blast");
  const english = getEntryText("en", "rice-blast");
  assert.deepEqual(fallback, english);
  assert.equal(getEntryText("en", "unknown-id"), undefined);

  // New-crop entries are authored in English first; te/hi/ta resolve to EN
  // until localized guide text lands, while legacy entries stay localized.
  for (const language of ["te", "hi", "ta"]) {
    assert.deepEqual(getEntryText(language, "maize-fall-armyworm"), getEntryText("en", "maize-fall-armyworm"));
    assert.notDeepEqual(getEntryText(language, "rice-blast"), getEntryText("en", "rice-blast"));
  }
});

test("UI strings exist for all languages and normalize correctly", () => {
  assert.equal(normalizeLibraryLanguage("te"), "te");
  assert.equal(normalizeLibraryLanguage("HI"), "hi");
  assert.equal(normalizeLibraryLanguage(" ta "), "ta");
  assert.equal(normalizeLibraryLanguage("fr"), "en");
  assert.equal(normalizeLibraryLanguage(undefined), "en");
  for (const language of LANGUAGES) {
    const strings = getLibraryUiStrings(language);
    assert.ok(strings.title.trim().length > 0);
    assert.ok(strings.searchPlaceholder.trim().length > 0);
    assert.ok(strings.noResultsTitle.trim().length > 0);
    assert.ok(strings.resultsLabel(1).length > 0);
    assert.ok(strings.resultsLabel(42).length > 0);
    assert.equal(LIBRARY_UI_STRINGS[language], strings);
  }
});

test("crop names are localized for every language", () => {
  for (const language of LANGUAGES) {
    for (const crop of LIBRARY_CROPS) {
      const name = getLibraryCropName(language, crop);
      assert.ok(name.trim().length > 0, `${language}/${crop}`);
      assert.equal(name, LIBRARY_CROP_NAMES[language][crop]);
    }
  }
  assert.equal(getLibraryCropName("en", "rice"), "Rice");
  assert.equal(getLibraryCropName("xx", "rice"), "Rice");
});
