import assert from "node:assert/strict";
import { test } from "node:test";
import {
  combineInferenceConfidence,
  getDiagnosisSourceBadge,
  getTargetLanguageInstruction,
  getTargetLanguageName,
  parseCropSymptoms,
  resolveDiseaseClassNames,
  shouldPromptVoiceDiagnosis,
} from "./diseaseDiagnosis.ts";
import {
  getCameraGuideLabels,
  localizeDiseaseResult,
} from "./diseaseLocalization.ts";

test("regional symptom parser recognizes Telugu, Hindi, and Tamil keywords", () => {
  const telugu = parseCropSymptoms(
    "ఆకులు పసుపు, గోధుమ రంగు మచ్చలు ఉన్నాయి",
    "rice",
    "Brownspot"
  );
  const hindi = parseCropSymptoms("पत्तियाँ पीली और भूरे धब्बे", "cotton");
  const tamil = parseCropSymptoms(
    "இலைகள் மஞ்சளாக மற்றும் பழுப்பு புள்ளிகள்",
    "chilli"
  );

  assert.deepEqual(telugu.matchedSymptoms, ["yellowing", "brown-spots"]);
  assert.ok(telugu.candidateDiseases.includes("Brownspot"));
  assert.deepEqual(hindi.matchedSymptoms, ["yellowing", "brown-spots"]);
  assert.deepEqual(tamil.matchedSymptoms, ["yellowing", "brown-spots"]);
});

test("symptom scoring is advisory and fusion respects image and symptom weights", () => {
  const matching = parseCropSymptoms("brown spots", "rice", "Brownspot");
  const notMatching = parseCropSymptoms("brown spots", "rice", "Tungro");

  assert.equal(matching.symptomMatchScore, 85);
  assert.equal(notMatching.symptomMatchScore, 30);
  assert.equal(combineInferenceConfidence(60, matching.symptomMatchScore), 67.5);
  assert.equal(combineInferenceConfidence(60, null), 60);
});

test("voice prompt activates on low confidence or poor lighting", () => {
  assert.equal(shouldPromptVoiceDiagnosis(69.99, false), true);
  assert.equal(shouldPromptVoiceDiagnosis(90, true), true);
  assert.equal(shouldPromptVoiceDiagnosis(70, false), false);
});

test("diagnosis source badges name the exact engine that produced the result", () => {
  assert.equal(
    getDiagnosisSourceBadge({ diagnosisSource: "litert" }).label,
    "Offline LiteRT Engine"
  );
  assert.equal(
    getDiagnosisSourceBadge({ diagnosisSource: "cloud-vision" }).label,
    "Cloud Vision AI"
  );
  assert.equal(
    getDiagnosisSourceBadge({ diagnosisSource: "heuristic" }).label,
    "Offline Symptom & Leaf Analyzer"
  );
  assert.equal(
    getDiagnosisSourceBadge({ model: "Cloud Vision AI (Gemini)" }).source,
    "cloud-vision"
  );
  assert.equal(
    getDiagnosisSourceBadge({ model: "On-Device AI Engine (Offline)" }).source,
    "litert"
  );
  assert.equal(getDiagnosisSourceBadge({}).source, "unknown");
});

test("target language instructions include the language name and code", () => {
  assert.equal(getTargetLanguageName("ta"), "Tamil");
  assert.match(
    getTargetLanguageInstruction("te"),
    /strictly in the target language: Telugu \(te\)\. Do NOT default to English\./
  );
  assert.match(
    getTargetLanguageInstruction("unsupported"),
    /English \(en\)/
  );
});

test("localized offline labels preserve model class order and fall back to canonical names", () => {
  const labels = resolveDiseaseClassNames(
    {
      classes: ["Blast", "Brownspot"],
      localized: { te: ["బ్లాస్ట్", "గోధుమ మచ్చలు"] },
    },
    "te",
    2
  );
  assert.deepEqual(labels.classes, ["Blast", "Brownspot"]);
  assert.deepEqual(labels.localized, ["బ్లాస్ట్", "గోధుమ మచ్చలు"]);
  assert.deepEqual(
    resolveDiseaseClassNames(["Blast", "Brownspot"], "hi", 2).localized,
    ["Blast", "Brownspot"]
  );
  assert.throws(() => resolveDiseaseClassNames(["Blast"], "te", 2));
});

test("disease result fallback localizes severity and offline guidance", () => {
  const result = localizeDiseaseResult(
    {
      offline: true,
      status: "possible_disease",
      disease: "Blast",
      diseaseName: "బ్లాస్ట్",
      summary: "English summary",
      symptoms: ["Yellowing leaves"],
      recommendedActions: ["English recommendation"],
      precautions: ["English caution"],
    },
    "te"
  );
  assert.equal(result.disease, "బ్లాస్ట్");
  assert.equal(result.statusLabel, "సంభావ్య వ్యాధి");
  assert.match(result.summary, /ప్రాథమిక స్క్రీనింగ్/);
  assert.deepEqual(result.symptoms, ["ఆకులు పసుపు రంగులోకి మారడం"]);
  assert.ok(result.recommendedActions.every((item) => !item.includes("English")));
});

test("guided leaf camera framing tips are localized for English, Telugu, Hindi, and Tamil", () => {
  const en = getCameraGuideLabels("en");
  assert.deepEqual(en.tips, [
    "Center one affected leaf",
    "Keep 15–20 cm away",
    "Ensure clear daylight, avoid harsh shadows",
  ]);

  for (const code of ["te", "hi", "ta"]) {
    const localized = getCameraGuideLabels(code);
    assert.equal(localized.tips.length, 3);
    assert.ok(localized.tips.every((tip) => tip.trim().length > 0));
    assert.notDeepEqual(localized.tips, en.tips);
    assert.ok(localized.openCamera.trim().length > 0);
    assert.ok(localized.capture.trim().length > 0);
  }

  assert.deepEqual(getCameraGuideLabels("te-IN").tips, getCameraGuideLabels("te").tips);
  assert.deepEqual(getCameraGuideLabels("unsupported").tips, en.tips);
});
