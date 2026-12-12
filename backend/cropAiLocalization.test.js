const test = require("node:test");
const assert = require("node:assert/strict");
const cropData = require("./cropData");
const {
  normalizeCropLanguage,
  localizeCropName,
  localizeRecommendation,
  localizeAdvice,
  localizeDurationText,
  localizeWaterImpact,
  CROP_NAMES,
  DISEASE_NAMES,
  PEST_NAMES,
  SOIL_NAMES,
} = require("./cropAiLocalization");

const cotton = cropData.find((c) => c.name === "Cotton");
const rice = cropData.find((c) => c.name === "Rice");

test("normalizeCropLanguage maps codes and falls back to en", () => {
  assert.equal(normalizeCropLanguage("te"), "te");
  assert.equal(normalizeCropLanguage("HI"), "hi");
  assert.equal(normalizeCropLanguage("te-IN"), "te");
  assert.equal(normalizeCropLanguage("kn"), "en");
  assert.equal(normalizeCropLanguage(undefined), "en");
});

test("every crop in cropData has te/hi/ta names", () => {
  for (const lang of ["te", "hi", "ta"]) {
    for (const crop of cropData) {
      assert.ok(
        CROP_NAMES[lang][crop.name],
        `${lang} missing crop name for ${crop.name}`
      );
    }
  }
});

test("every disease, pest, and soil in cropData is localized", () => {
  for (const lang of ["te", "hi", "ta"]) {
    for (const crop of cropData) {
      for (const d of crop.majorDiseases) {
        assert.ok(DISEASE_NAMES[lang][d], `${lang} missing disease ${d}`);
      }
      for (const p of crop.majorPests) {
        assert.ok(PEST_NAMES[lang][p], `${lang} missing pest ${p}`);
      }
      for (const s of crop.suitableSoil) {
        assert.ok(SOIL_NAMES[lang][s], `${lang} missing soil ${s}`);
      }
    }
  }
});

test("localizeCropName returns localized name and preserves other fields", () => {
  const te = localizeCropName(cotton, "te");
  assert.equal(te.name, "పత్తి");
  assert.equal(te.scientificName, "Gossypium spp.");
  assert.equal(te.category, cotton.category);
  assert.equal(localizeCropName(cotton, "en").name, "Cotton");
  assert.equal(localizeCropName(null, "te"), null);
});

function fakeItem() {
  return {
    rank: 1,
    score: 88,
    waterClass: "Moderate",
    waterImpact: "Rainfed condition considered",
    scoreBreakdown: {},
    reasons: [
      "The crop matches the selected season.",
      "Water availability is adequate for crop management.",
      "Today's rain probability is 40%.",
    ],
    soilFit: "The available farm soil information matches the crop's suitable soil types.",
    weatherFit: "Current temperature is within the crop's preferred range.",
    waterFit: "Water availability matches the crop requirement.",
    seasonFit: "The crop matches the selected season.",
    nextSteps: [
      "Check soil condition and soil test results before planting.",
      "Follow locally recommended crop management practices.",
    ],
  };
}

test("localizeRecommendation localizes card fields and keeps cropNameEn", () => {
  const out = localizeRecommendation(fakeItem(), cotton, "te");
  assert.equal(out.cropName, "పత్తి");
  assert.equal(out.cropNameEn, "Cotton");
  assert.equal(out.scientificName, "Gossypium spp.");
  assert.equal(out.suitabilityScore, 88);
  assert.match(out.reason, /కాలానికి సరిపోతుంది/);
  assert.match(out.reason, /40%/);
  assert.match(out.soilFit, /అనుకూలమైన నేలలు/);
  assert.match(out.soilFit, /నల్లరేగడి మట్టి/);
  assert.match(out.waterImpact, /వానపై ఆధారపడే/);
  assert.equal(out.mainRisks.length, 5);
  assert.equal(out.mainRisks[0], DISEASE_NAMES.te[cotton.majorDiseases[0]]);
  assert.equal(out.nextSteps.length, 2);
  assert.match(out.nextSteps[0], /నేల స్థితి/);
  assert.match(out.duration, /రోజులు/);
});

test("localizeRecommendation in en keeps English text", () => {
  const out = localizeRecommendation(fakeItem(), rice, "en");
  assert.equal(out.cropName, "Rice");
  assert.equal(out.cropNameEn, "Rice");
  assert.match(out.reason, /matches the selected season/);
});

test("localizeAdvice produces localized overall advice", () => {
  const te = localizeAdvice(
    { hasNpk: false, weatherAvailable: false, topCropName: "పత్తి", hasRecommendations: true },
    "te"
  );
  assert.match(te.overallAdvice, /పత్తి/);
  assert.match(te.soilTestingAdvice, /నేల పరీక్ష/);
  assert.match(te.weatherAdvice, /వాతావరణ సమాచారం అందుబాటులో లేదు/);
  const ta = localizeAdvice(
    { hasNpk: true, weatherAvailable: true, topCropName: "பருத்தி", hasRecommendations: true },
    "ta"
  );
  assert.match(ta.overallAdvice, /பருத்தி/);
});

test("localizeDurationText and localizeWaterImpact handle known strings", () => {
  assert.equal(localizeDurationText("90-150 days", "te"), "90-150 రోజులు");
  assert.equal(localizeDurationText("90-150 days", "en"), "90-150 days");
  assert.match(localizeWaterImpact("Water supply is adequate", "hi"), /पर्याप्त/);
  assert.equal(
    localizeWaterImpact("Water supply is adequate", "en"),
    "Water supply is adequate"
  );
});
