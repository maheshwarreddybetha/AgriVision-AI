import assert from "node:assert/strict";
import { test } from "node:test";
import {
  combineInferenceConfidence,
  parseCropSymptoms,
  shouldPromptVoiceDiagnosis,
} from "./diseaseDiagnosis.ts";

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
