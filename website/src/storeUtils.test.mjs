import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateRecommendedPacks,
  createClientId,
  matchRecommendationProduct,
} from "./storeUtils.ts";

const products = [
  {
    id: "npk-20-20-0-13-50kg",
    name: "NPK 20:20:0:13",
  },
  {
    id: "neem-oil-1l",
    name: "Neem Oil Bio-pesticide",
  },
  {
    id: "neem-cake-25kg",
    name: "Neem Cake",
  },
];

test("recommended products match only known, compatible catalog inputs", () => {
  assert.equal(
    matchRecommendationProduct("NPK 20:20:0:13", products)?.id,
    "npk-20-20-0-13-50kg"
  );
  assert.equal(matchRecommendationProduct("Neem oil", products)?.id, "neem-oil-1l");
  assert.equal(matchRecommendationProduct("Organic fertilizer", products), undefined);
});

test("pack calculation handles exact per-acre and per-hectare doses", () => {
  assert.equal(calculateRecommendedPacks("25 kg/acre", 2, "50 kg bag"), 1);
  assert.equal(calculateRecommendedPacks("100 kg/ha", 2, "50 kg bag"), 2);
  assert.equal(
    calculateRecommendedPacks("Apply exactly 25 kg per acre after test.", 2, "50 kg bag"),
    1
  );
  assert.equal(calculateRecommendedPacks("2 L/acre", 1, "1 litre"), 2);
});

test("ambiguous dosages and invalid areas require farmer review", () => {
  assert.equal(calculateRecommendedPacks("20-25 kg/acre", 2, "50 kg bag"), null);
  assert.equal(calculateRecommendedPacks("Follow label directions", 2, "50 kg bag"), null);
  assert.equal(calculateRecommendedPacks("25 kg/acre", undefined, "50 kg bag"), null);
  assert.match(createClientId(), /^[a-f0-9-]{36}$/i);
});
