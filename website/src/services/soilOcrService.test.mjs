import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LOW_OCR_CONFIDENCE,
  parseSoilCardText,
} from "./soilOcrService.ts";

test("OCR text parser extracts required soil values and optional amendment values", () => {
  const result = parseSoilCardText(
    [
      "Available Nitrogen (N) (kg/ha) 279",
      "Available Phosphorus (P) (kg/ha) 10",
      "Available Potassium (K) (kg/ha) 100",
      "Soil pH 6.7",
      "Organic Carbon (OC) (%) 0.42",
      "Available Zinc (Zn) mg/kg 0.5",
      "Gypsum Requirement (kg/ha) 200",
    ].join("\n"),
    90
  );

  assert.equal(result.values.nitrogen, 279);
  assert.equal(result.values.phosphorus, 10);
  assert.equal(result.values.potassium, 100);
  assert.equal(result.values.pH, 6.7);
  assert.equal(result.values.organicCarbon, 0.42);
  assert.equal(result.values.availableZincMgKg, 0.5);
  assert.equal(result.values.gypsumRequirementKgHa, 200);
  assert.ok(result.fieldConfidence.nitrogen >= LOW_OCR_CONFIDENCE);
});

test("parser handles separate label/value rows, flags low confidence and ignores header digits", () => {
  const result = parseSoilCardText(
    "N:P2O5:K2O\nAvailable N (kg/ha)\n270\nAvailable P (kg/ha) 10\npH 6.4\nOC (%) 0.6",
    60
  );

  assert.equal(result.values.nitrogen, 270);
  assert.equal(result.values.phosphorus, 10);
  assert.equal(result.values.potassium, null);
  assert.equal(result.values.pH, 6.4);
  assert.equal(result.values.organicCarbon, 0.6);
  assert.ok(result.fieldConfidence.nitrogen < LOW_OCR_CONFIDENCE);
  assert.equal(result.fieldConfidence.potassium, null);
});

test("out-of-range OCR values are left for manual correction", () => {
  const result = parseSoilCardText(
    "Available Nitrogen (kg/ha) 250\nSoil pH 18\nOrganic Carbon (%) 0.7",
    95
  );

  assert.equal(result.values.nitrogen, 250);
  assert.equal(result.values.pH, null);
  assert.equal(result.values.organicCarbon, 0.7);
});
