import test from "node:test";
import assert from "node:assert/strict";
import {
  localizeRecommendation,
  localizeAdvice,
  normalizeCropLanguage,
  CROP_NAMES,
} from "./cropAiLocalization.ts";

function buildItem() {
  return {
    rank: 1,
    score: 92,
    waterClass: "Moderate",
    waterImpact: "High water demand under limited supply",
    scoreBreakdown: { region: 90, season: 95 },
    reasons: [
      "The crop is listed for the farm's region.",
      "The crop matches the selected season.",
      "Current temperature is within the crop's preferred range.",
      "Today's rain probability is 40%.",
      "Water availability matches the crop requirement.",
      "The available farm soil information matches the crop's suitable soil types.",
    ],
    weatherValues: { temperature: 28, rainProbability: 40 },
    nextSteps: [
      "Check soil condition and soil test results before planting.",
      "Use the local weather forecast when planning irrigation and field operations.",
      "Follow locally recommended crop management practices.",
    ],
    crop: {
      name: "Cotton",
      scientificName: "Gossypium hirsutum",
      category: "Commercial Crop",
      suitableSoil: ["Black Soil", "Clay Loam"],
      seasons: ["Kharif"],
      waterRequirement: "Moderate",
      growthDuration: "160 days",
      irrigation: "Regular irrigation",
      majorDiseases: ["Bacterial Blight"],
      majorPests: ["Pink Bollworm"],
    },
  };
}

const EXPECTED_NAMES = {
  en: "Cotton",
  te: "పత్తి",
  hi: "कपास",
  ta: "பருத்தி",
};

for (const lang of ["en", "te", "hi", "ta"]) {
  test(`localizeRecommendation translates Cotton fields for ${lang}`, () => {
    const localized = localizeRecommendation(buildItem(), lang);
    assert.equal(localized.cropNameEn, "Cotton");
    assert.equal(localized.cropName, EXPECTED_NAMES[lang]);
    assert.equal(localized.rank, 1);
    assert.equal(localized.suitabilityScore, 92);
    assert.equal(localized.scientificName, "Gossypium hirsutum");
    assert.equal(localized.waterRequirementClass, "Moderate");
    assert.ok(typeof localized.reason === "string" && localized.reason.length > 0);
    assert.ok(typeof localized.soilFit === "string" && localized.soilFit.length > 0);
    assert.ok(typeof localized.weatherFit === "string" && localized.weatherFit.length > 0);
    assert.ok(typeof localized.waterFit === "string" && localized.waterFit.length > 0);
    assert.ok(typeof localized.seasonFit === "string" && localized.seasonFit.length > 0);
    assert.ok(typeof localized.duration === "string" && localized.duration.length > 0);
    assert.ok(typeof localized.irrigation === "string" && localized.irrigation.length > 0);
    assert.ok(Array.isArray(localized.mainRisks) && localized.mainRisks.length > 0);
    assert.ok(Array.isArray(localized.nextSteps) && localized.nextSteps.length > 0);
  });
}

test("localizeRecommendation TE values match dictionaries and keep cropNameEn", () => {
  const localized = localizeRecommendation(buildItem(), "te");
  assert.equal(localized.cropName, "పత్తి");
  assert.ok(localized.reason.includes("ఈ పంట పొలం ప్రాంతానికి"));
  assert.ok(localized.soilFit.includes("నల్లరేగడి మట్టి"));
  assert.ok(localized.soilFit.includes("బంక-లోమ్ మట్టి"));
  assert.ok(localized.weatherFit.includes("ప్రస్తుత ఉష్ణోగ్రత: 28°C"));
  assert.ok(localized.weatherFit.includes("వర్షం వచ్చే అవకాశం: 40%"));
  assert.equal(localized.waterFit, "మితమైన నీరు");
  assert.ok(localized.seasonFit.includes("ఖరీఫ్"));
  assert.equal(localized.duration, "160 రోజులు");
  assert.equal(localized.irrigation, "క్రమం తప్పకుండా నీటిపారుదల");
  assert.deepEqual(localized.mainRisks, ["బాక్టీరియల్ బ్లైట్", "గులాబీ బోల్‌వార్మ్"]);
  assert.equal(localized.nextSteps[0], "నాటే ముందు నేల స్థితి మరియు నేల పరీక్ష ఫలితాలను పరిశీలించండి.");
  assert.equal(localized.waterImpact, "పరిమిత సరఫరాలో ఎక్కువ నీటి అవసరం");
});

test("localizeRecommendation HI values match dictionaries", () => {
  const localized = localizeRecommendation(buildItem(), "hi");
  assert.equal(localized.cropName, "कपास");
  assert.ok(localized.reason.includes("यह फसल खेत के क्षेत्र के लिए"));
  assert.ok(localized.soilFit.includes("काली मिट्टी"));
  assert.ok(localized.soilFit.includes("चिकनी दोमट मिट्टी"));
  assert.ok(localized.weatherFit.includes("वर्तमान तापमान: 28°C"));
  assert.equal(localized.waterFit, "मध्यम जल आवश्यकता");
  assert.ok(localized.seasonFit.includes("खरीफ"));
  assert.equal(localized.duration, "160 दिन");
  assert.equal(localized.irrigation, "नियमित सिंचाई");
  assert.deepEqual(localized.mainRisks, ["जीवाणु झुलसा", "गुलाबी बॉलवर्म"]);
  assert.equal(localized.waterImpact, "सीमित आपूर्ति में उच्च जल माँग");
});

test("localizeRecommendation TA values match dictionaries", () => {
  const localized = localizeRecommendation(buildItem(), "ta");
  assert.equal(localized.cropName, "பருத்தி");
  assert.ok(localized.reason.includes("இந்தப் பயிர் பண்ணையின் பகுதிக்காக"));
  assert.ok(localized.soilFit.includes("கரிசல் மண்"));
  assert.ok(localized.soilFit.includes("களி கலந்த மண்"));
  assert.ok(localized.weatherFit.includes("தற்போதைய வெப்பநிலை: 28°C"));
  assert.equal(localized.waterFit, "மிதமான நீர் தேவை");
  assert.ok(localized.seasonFit.includes("காரீஃப்"));
  assert.equal(localized.duration, "160 நாட்கள்");
  assert.equal(localized.irrigation, "தொடர்ந்த பாசனம்");
  assert.deepEqual(localized.mainRisks, ["பாக்டீரியா இலைக்கருகல்", "இளஞ்சிவப்பு போல்வார்ம்"]);
  assert.equal(localized.waterImpact, "வரையறுக்கப்பட்ட விநியோகத்தில் அதிக நீர் தேவை");
});

test("localizeRecommendation EN keeps English values", () => {
  const localized = localizeRecommendation(buildItem(), "en");
  assert.equal(localized.cropName, "Cotton");
  assert.ok(localized.reason.includes("The crop is listed for the farm's region."));
  assert.ok(localized.soilFit.includes("Suitable soils: Black Soil, Clay Loam."));
  assert.ok(localized.weatherFit.includes("Current temperature: 28°C."));
  assert.ok(localized.weatherFit.includes("Rain probability today: 40%."));
  assert.equal(localized.waterFit, "Moderate");
  assert.ok(localized.seasonFit.includes("Suitable seasons: Kharif."));
  assert.equal(localized.duration, "160 days");
  assert.equal(localized.irrigation, "Regular irrigation");
  assert.deepEqual(localized.mainRisks, ["Bacterial Blight", "Pink Bollworm"]);
  assert.equal(localized.waterImpact, "High water demand under limited supply");
});

test("localizeRecommendation handles an already-localized item without a crop field", () => {
  const backendItem = {
    rank: 1,
    cropName: "Cotton",
    cropNameEn: "Cotton",
    scientificName: "Gossypium hirsutum",
    suitabilityScore: 92,
    waterRequirementClass: "Moderate",
    waterImpact: "High water demand under limited supply",
    reason:
      "The crop is listed for the farm's region. The crop matches the selected season.",
    soilFit: "Suitable soils: Black Soil, Clay Loam.",
    weatherFit: "Current temperature: 28°C. Rain probability today: 40%.",
    waterFit: "Moderate",
    seasonFit: "Suitable seasons: Kharif.",
    duration: "160 days",
    irrigation: "Regular irrigation",
    mainRisks: ["Bacterial Blight", "Pink Bollworm"],
    nextSteps: [
      "Check soil condition and soil test results before planting.",
    ],
  };
  const localized = localizeRecommendation(backendItem, "te");
  assert.equal(localized.cropNameEn, "Cotton");
  assert.equal(localized.cropName, "పత్తి");
  assert.ok(localized.reason.includes("ఈ పంట పొలం ప్రాంతానికి"));
  assert.ok(localized.soilFit.includes("నల్లరేగడి మట్టి"));
  assert.equal(localized.waterFit, "మితమైన నీరు");
  assert.ok(localized.seasonFit.includes("ఖరీఫ్"));
  assert.equal(localized.duration, "160 రోజులు");
  assert.deepEqual(localized.mainRisks, ["బాక్టీరియల్ బ్లైట్", "గులాబీ బోల్‌వార్మ్"]);
  assert.equal(
    localized.nextSteps[0],
    "నాటే ముందు నేల స్థితి మరియు నేల పరీక్ష ఫలితాలను పరిశీలించండి."
  );
  assert.equal(localized.waterImpact, "పరిమిత సరఫరాలో ఎక్కువ నీటి అవసరం");
});

test("localizeRecommendation never throws on missing optional fields", () => {
  const minimal = localizeRecommendation(
    { rank: 1, crop: { name: "Rice" } },
    "te"
  );
  assert.equal(minimal.cropNameEn, "Rice");
  assert.equal(minimal.cropName, "వరి");
});

test("localizeAdvice TE uses localized crop name and templates", () => {
  const advice = localizeAdvice(
    {
      hasRecommendations: true,
      topCropName: "పత్తి",
      hasNpk: true,
      weatherAvailable: true,
    },
    "te"
  );
  assert.ok(advice.overallAdvice.includes("పత్తి"));
  assert.ok(advice.scoringModel.includes("పంట అనుకూలత నమూనా"));
  assert.ok(advice.soilTestingAdvice.includes("NPK సమాచారం"));
  assert.ok(advice.weatherAdvice.includes("ప్రస్తుత వాతావరణ సమాచారం"));
  assert.ok(advice.importantNote.includes("AYVAM AI పంట డేటాబేస్"));
});

test("localizeAdvice HI/TA/EN variants", () => {
  const hi = localizeAdvice(
    { hasRecommendations: true, topCropName: "कपास", hasNpk: false, weatherAvailable: false },
    "hi"
  );
  assert.ok(hi.overallAdvice.includes("कपास"));
  assert.ok(hi.soilTestingAdvice.includes("मिट्टी परीक्षण"));
  assert.ok(hi.weatherAdvice.includes("मौसम जानकारी उपलब्ध नहीं"));

  const ta = localizeAdvice(
    { hasRecommendations: false, topCropName: "", hasNpk: false, weatherAvailable: false },
    "ta"
  );
  assert.ok(ta.overallAdvice.includes("பயிர்கள் எதுவும்"));
  assert.ok(ta.soilTestingAdvice.includes("மண் சோதனை"));

  const en = localizeAdvice(
    { hasRecommendations: true, topCropName: "Cotton", hasNpk: true, weatherAvailable: true },
    "en"
  );
  assert.ok(en.overallAdvice.includes("Cotton has the highest calculated suitability score"));
});

test("normalizeCropLanguage and CROP_NAMES dictionary sanity", () => {
  assert.equal(normalizeCropLanguage("te-IN"), "te");
  assert.equal(normalizeCropLanguage("hi"), "hi");
  assert.equal(normalizeCropLanguage("ta"), "ta");
  assert.equal(normalizeCropLanguage("en-US"), "en");
  assert.equal(normalizeCropLanguage(undefined), "en");
  assert.equal(normalizeCropLanguage("fr"), "en");
  assert.equal(CROP_NAMES.te.Cotton, "పత్తి");
  assert.equal(CROP_NAMES.hi.Cotton, "कपास");
  assert.equal(CROP_NAMES.ta.Cotton, "பருத்தி");
});


