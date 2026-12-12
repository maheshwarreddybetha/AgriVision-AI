import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CROP_AI_UI_STRINGS,
  getCropAiUiStrings,
  normalizeCropAiLanguage,
} from "./cropAiUiText.ts";

const WATER_KEYS = ["Available", "Limited", "Rainfed", "Assured irrigation", "Unavailable"];

test("normalizeCropAiLanguage handles codes, regions, and fallbacks", () => {
  assert.equal(normalizeCropAiLanguage("te"), "te");
  assert.equal(normalizeCropAiLanguage("HI"), "hi");
  assert.equal(normalizeCropAiLanguage("ta_IN"), "en"); // only "-" separators are split
  assert.equal(normalizeCropAiLanguage("te-IN"), "te");
  assert.equal(normalizeCropAiLanguage(undefined), "en");
  assert.equal(normalizeCropAiLanguage("kn"), "en");
});

test("every language has the full string set with non-empty values", () => {
  const enKeys = Object.keys(CROP_AI_UI_STRINGS.en).sort();
  for (const lang of ["te", "hi", "ta"]) {
    assert.deepEqual(Object.keys(CROP_AI_UI_STRINGS[lang]).sort(), enKeys);
    for (const key of enKeys) {
      if (key === "waterGuidance") continue;
      assert.equal(typeof CROP_AI_UI_STRINGS[lang][key], "string", `${lang}.${key}`);
      assert.ok(CROP_AI_UI_STRINGS[lang][key].length > 0, `${lang}.${key} empty`);
    }
    for (const waterKey of WATER_KEYS) {
      assert.ok(CROP_AI_UI_STRINGS[lang].waterGuidance[waterKey]?.length > 0);
    }
  }
});

test("localized titles differ from English and stay in-script", () => {
  assert.match(getCropAiUiStrings("te").title, /[\u0C00-\u0C7F]/);
  assert.match(getCropAiUiStrings("hi").title, /[\u0900-\u097F]/);
  assert.match(getCropAiUiStrings("ta").title, /[\u0B80-\u0BFF]/);
  assert.notEqual(getCropAiUiStrings("te").getRecommendations, getCropAiUiStrings("en").getRecommendations);
});

test("water guidance resolves localized text for each option", () => {
  assert.match(getCropAiUiStrings("te").waterGuidance.Limited, /పరిమిత/);
  assert.match(getCropAiUiStrings("hi").waterGuidance.Rainfed, /वर्षा/);
  assert.match(getCropAiUiStrings("ta").waterGuidance.Available, /பாசனம்/);
  assert.match(getCropAiUiStrings("en").waterGuidance.Available, /irrigation/i);
});
