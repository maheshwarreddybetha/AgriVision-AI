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
  { id: "urea-46n-50kg", name: "Urea (46% N)" },
  { id: "dap-18-46-0-50kg", name: "DAP 18:46:0" },
  { id: "mop-0-0-60-50kg", name: "MOP (60% K2O)" },
  { id: "gypsum-50kg", name: "Gypsum (50 kg bag)" },
];

test("recommended products match only known, compatible catalog inputs", () => {
  assert.equal(
    matchRecommendationProduct("NPK 20:20:0:13", products)?.id,
    "npk-20-20-0-13-50kg"
  );
  assert.equal(matchRecommendationProduct("Neem oil", products)?.id, "neem-oil-1l");
  assert.equal(matchRecommendationProduct("Urea (46% N)", products)?.id, "urea-46n-50kg");
  assert.equal(matchRecommendationProduct("DAP 18:46:0", products)?.id, "dap-18-46-0-50kg");
  assert.equal(matchRecommendationProduct("MOP (60% K2O)", products)?.id, "mop-0-0-60-50kg");
  assert.equal(matchRecommendationProduct("Gypsum", products)?.id, "gypsum-50kg");
  assert.equal(matchRecommendationProduct("Organic fertilizer", products), undefined);
});

test("pack calculation handles exact per-acre and per-hectare doses", () => {
  assert.equal(calculateRecommendedPacks("25 kg/acre", 2, "50 kg bag"), 1);
  assert.equal(calculateRecommendedPacks("100 kg/ha", 2, "50 kg bag"), 2);
  assert.equal(calculateRecommendedPacks("100 kg/ha", 1.2355, "50 kg bag"), 1);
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
