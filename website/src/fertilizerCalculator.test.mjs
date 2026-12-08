import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calculateSoilFertilizerPlan,
  categorizeNitrogen,
  categorizeOrganicCarbon,
  categorizePhosphorus,
  categorizePotassium,
  categorizeSoilPh,
} from "./fertilizerCalculator.ts";

const soil = {
  nitrogen: 100,
  phosphorus: 10,
  potassium: 100,
  pH: 6.7,
  organicCarbon: 0.4,
  availableZincMgKg: 0.5,
  gypsumRequirementKgHa: 200,
};

test("SHC status categories honor the supplied Telangana/AP boundaries", () => {
  assert.equal(categorizeNitrogen(279.99), "low");
  assert.equal(categorizeNitrogen(280), "medium");
  assert.equal(categorizeNitrogen(560), "medium");
  assert.equal(categorizeNitrogen(560.01), "high");
  assert.equal(categorizePhosphorus(10.99), "low");
  assert.equal(categorizePhosphorus(11), "medium");
  assert.equal(categorizePhosphorus(25), "medium");
  assert.equal(categorizePhosphorus(25.01), "high");
  assert.equal(categorizePotassium(117.99), "low");
  assert.equal(categorizePotassium(118), "medium");
  assert.equal(categorizePotassium(280), "medium");
  assert.equal(categorizePotassium(280.01), "high");
  assert.equal(categorizeOrganicCarbon(0.49), "low");
  assert.equal(categorizeOrganicCarbon(0.5), "medium");
  assert.equal(categorizeOrganicCarbon(0.76), "high");
  assert.equal(categorizeSoilPh(6.7), "neutral");
});

test("fertilizer math adjusts nutrients, credits DAP nitrogen, converts area and rounds packs up", () => {
  const plan = calculateSoilFertilizerPlan({
    crop: "Paddy",
    state: "Telangana",
    area: 2.471,
    areaUnit: "acres",
    soil,
  });

  assert.equal(plan.areaHectares, 1);
  assert.deepEqual(plan.targetNutrientsKgHa, {
    nitrogen: 150,
    phosphorusPentoxide: 75,
    potassiumOxide: 50,
  });
  const urea = plan.items.find((item) => item.key === "urea");
  const dap = plan.items.find((item) => item.key === "dap");
  const mop = plan.items.find((item) => item.key === "mop");
  const zinc = plan.items.find((item) => item.key === "zinc-sulphate");
  const gypsum = plan.items.find((item) => item.key === "gypsum");
  assert.ok(urea);
  assert.ok(dap);
  assert.ok(mop);
  assert.ok(zinc);
  assert.ok(gypsum);
  assert.equal(dap.rateKgHa, 163.04);
  assert.equal(urea.rateKgHa, 262.29);
  assert.equal(mop.rateKgHa, 83.33);
  assert.equal(urea.packCount, 6);
  assert.equal(dap.packCount, 4);
  assert.equal(mop.packCount, 2);
  assert.equal(zinc.packCount, 3);
  assert.equal(gypsum.packCount, 4);
});

test("cotton and chilli use their supplied Telangana/AP baseline rates", () => {
  const mediumSoil = {
    ...soil,
    nitrogen: 300,
    phosphorus: 15,
    potassium: 150,
    availableZincMgKg: null,
    gypsumRequirementKgHa: null,
  };
  const cotton = calculateSoilFertilizerPlan({
    crop: "Cotton",
    state: "Andhra Pradesh",
    area: 1,
    areaUnit: "hectares",
    soil: mediumSoil,
  });
  const chilli = calculateSoilFertilizerPlan({
    crop: "Chilli",
    state: "Telangana",
    area: 1,
    areaUnit: "hectares",
    soil: mediumSoil,
  });
  assert.deepEqual(cotton.targetNutrientsKgHa, {
    nitrogen: 150,
    phosphorusPentoxide: 60,
    potassiumOxide: 60,
  });
  assert.deepEqual(chilli.targetNutrientsKgHa, {
    nitrogen: 300,
    phosphorusPentoxide: 60,
    potassiumOxide: 120,
  });
});

test("amendments require card values and non-Telangana/AP farms are not assigned these baselines", () => {
  const withoutAmendmentData = calculateSoilFertilizerPlan({
    crop: "Chilli",
    state: "Andhra Pradesh",
    area: 1,
    areaUnit: "hectares",
    soil: { ...soil, availableZincMgKg: null, gypsumRequirementKgHa: null },
  });
  assert.ok(!withoutAmendmentData.items.some((item) => item.key === "zinc-sulphate"));
  assert.ok(!withoutAmendmentData.items.some((item) => item.key === "gypsum"));
  assert.match(withoutAmendmentData.advisories.join(" "), /pH alone is insufficient/);
  assert.throws(
    () =>
      calculateSoilFertilizerPlan({
        crop: "Rice",
        state: "Karnataka",
        area: 1,
        areaUnit: "hectares",
        soil,
      }),
    /only to Telangana and Andhra Pradesh/
  );
  assert.throws(
    () =>
      calculateSoilFertilizerPlan({
        crop: "Wheat",
        state: "Telangana",
        area: 1,
        areaUnit: "hectares",
        soil,
      }),
    /No verified Telangana\/AP fertilizer baseline/
  );
});
