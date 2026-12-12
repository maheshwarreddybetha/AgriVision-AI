import assert from "node:assert/strict";
import { test } from "node:test";
import {
  analyzeLeafPixels,
  diagnoseFromLeafMetrics,
} from "./diseaseHeuristic.ts";

function solidPixels(count, [r, g, b]) {
  const pixels = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
    pixels[i + 3] = 255;
  }
  return pixels;
}

const baseMetrics = {
  yellowing: 0,
  brownLesion: 0,
  reddening: 0,
  leafLikeRatio: 0.5,
  brightness: 120,
};

test("leaf pixel analysis buckets yellow, brown and red tissue deterministically", () => {
  const yellow = analyzeLeafPixels(solidPixels(100, [220, 200, 60]));
  assert.ok(yellow.yellowing > 0.9);
  assert.ok(yellow.leafLikeRatio > 0.9);

  const brown = analyzeLeafPixels(solidPixels(100, [130, 95, 55]));
  assert.ok(brown.brownLesion > 0.9);

  const red = analyzeLeafPixels(solidPixels(100, [210, 80, 60]));
  assert.ok(red.reddening > 0.9);

  const green = analyzeLeafPixels(solidPixels(100, [60, 170, 70]));
  assert.equal(green.yellowing, 0);
  assert.equal(green.brownLesion, 0);
  assert.equal(green.reddening, 0);
  assert.ok(green.leafLikeRatio > 0.9);
});

test("leaf pixel analysis rejects empty pixel data with a reason", () => {
  assert.throws(() => analyzeLeafPixels(new Uint8ClampedArray(0)), /No image pixels/);
});

test("heuristic maps dominant rice patterns to known classes and stays uncertain", () => {
  const yellowRice = diagnoseFromLeafMetrics("rice", {
    ...baseMetrics,
    yellowing: 0.4,
  });
  assert.equal(yellowRice.disease, "Tungro");
  assert.equal(yellowRice.status, "uncertain");
  assert.ok(yellowRice.confidence > 0 && yellowRice.confidence <= 65);
  assert.ok(yellowRice.symptoms.length > 0);
  assert.ok(yellowRice.reasons.length > 0);

  const brownRice = diagnoseFromLeafMetrics("rice", {
    ...baseMetrics,
    brownLesion: 0.35,
  });
  assert.equal(brownRice.disease, "Brownspot");

  const redRice = diagnoseFromLeafMetrics("rice", {
    ...baseMetrics,
    reddening: 0.3,
  });
  assert.equal(redRice.disease, "Blast");
});

test("heuristic maps cotton and chilli patterns to their own classes", () => {
  assert.equal(
    diagnoseFromLeafMetrics("cotton", { ...baseMetrics, yellowing: 0.4 }).disease,
    "Curl Virus"
  );
  assert.equal(
    diagnoseFromLeafMetrics("cotton", { ...baseMetrics, reddening: 0.4 }).disease,
    "Leaf Redding"
  );
  assert.equal(
    diagnoseFromLeafMetrics("chilli", { ...baseMetrics, brownLesion: 0.4 }).disease,
    "cercospora"
  );
  assert.equal(
    diagnoseFromLeafMetrics("chilli", { ...baseMetrics, yellowing: 0.4 }).disease,
    "nutritional"
  );
});

test("heuristic is deterministic and symptom reports only nudge the result", () => {
  const metrics = { ...baseMetrics, yellowing: 0.08, brownLesion: 0.07 };
  const first = diagnoseFromLeafMetrics("rice", metrics, ["brown-spots"]);
  const second = diagnoseFromLeafMetrics("rice", metrics, ["brown-spots"]);
  assert.deepEqual(first, second);
  assert.equal(first.disease, "Brownspot");
  assert.ok(first.symptoms.includes("Brown spots reported"));
});

test("heuristic reports healthy-class crops as uncertain with low confidence", () => {
  const cotton = diagnoseFromLeafMetrics("cotton", baseMetrics);
  assert.equal(cotton.disease, "Healthy Leaf");
  assert.equal(cotton.status, "uncertain");
  assert.equal(cotton.confidence, 35);

  const chilli = diagnoseFromLeafMetrics("chilli", baseMetrics);
  assert.equal(chilli.disease, "healthy");
  assert.equal(chilli.status, "uncertain");
});
