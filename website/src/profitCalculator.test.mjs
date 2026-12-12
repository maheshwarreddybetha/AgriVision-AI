import { test } from "node:test";
import assert from "node:assert/strict";
import { CROP_PRESETS, PROFIT_CACHE_KEY, calculateProfit, compareToBenchmark, convertArea, getBestMandiPrice, getCropPreset, getDefaultMandiPrice, getSensitivityScenarios, normalizeProfitCrop, sanitizeCosts, sanitizeScenario, totalCostPerAcre } from "./profitCalculator.ts";
import { getBenchmarkLabel, getProfitCostLabel, getProfitCropLabel, getProfitLanguage, getProfitUiStrings, getSensitivityLabel } from "./profitCalculatorUiText.ts";
const base = (over = {}) => ({ crop: "rice", area: 2, areaUnit: "acres", yieldQtlPerAcre: 24, sellingPricePerQtl: 2180, costsPerAcre: { ...getCropPreset("rice").costsPerAcre }, ...over });
const approx = (a, b) => Math.abs(a - b) < 0.011;
test("presets: yields + six cost buckets + benchmark range", () => {
  assert.equal(CROP_PRESETS.rice.expectedYieldQtlPerAcre, 24);
  assert.equal(CROP_PRESETS.cotton.expectedYieldQtlPerAcre, 10);
  assert.equal(CROP_PRESETS.chilli.expectedYieldQtlPerAcre, 18);
  for (const c of ["rice", "cotton", "chilli"]) {
    assert.equal(Object.keys(CROP_PRESETS[c].costsPerAcre).length, 6);
    assert.ok(totalCostPerAcre(CROP_PRESETS[c].costsPerAcre) > 0);
    const b = CROP_PRESETS[c].benchmarkYieldsQtlPerAcre;
    assert.ok(b.low < b.average && b.average < b.high);
  }
  assert.equal(normalizeProfitCrop("Paddy"), "rice");
  assert.equal(normalizeProfitCrop("mirchi"), "chilli");
  assert.equal(normalizeProfitCrop("maize"), "");
});
test("acre/hectare scaling", () => {
  const a = calculateProfit(base());
  assert.equal(a.acres, 2); assert.equal(a.totalYieldQtl, 48);
  const h = calculateProfit(base({ area: 1, areaUnit: "hectares" }));
  assert.ok(approx(h.acres, 2.47105381));
  assert.ok(approx(h.totalYieldQtl, 24 * 2.47105381));
  assert.ok(approx(convertArea(1, "hectares", "acres"), 2.47));
  assert.ok(approx(convertArea(1, "acres", "hectares"), 0.4));
  assert.equal(calculateProfit(base({ area: 0 })).totalCost, 0);
});
test("net profit, ROI, margin, break-even math", () => {
  const r = calculateProfit(base());
  const costPerAcre = totalCostPerAcre(getCropPreset("rice").costsPerAcre);
  assert.equal(r.totalCost, costPerAcre * 2);
  assert.equal(r.grossRevenue, 48 * 2180);
  assert.equal(r.netProfit, r.grossRevenue - r.totalCost);
  assert.equal(r.isProfit, r.netProfit >= 0);
  assert.ok(approx(r.roiPct, (r.netProfit / r.totalCost) * 100));
  assert.ok(approx(r.profitMarginPct, (r.netProfit / r.grossRevenue) * 100));
  assert.ok(approx(r.breakEvenPricePerQtl, r.totalCost / r.totalYieldQtl));
  assert.ok(approx(r.breakEvenYieldQtl, r.totalCost / 2180));
  assert.ok(approx(r.netProfitPerAcre, r.netProfit / 2));
  assert.ok(approx(r.costBreakdown.reduce((s, b) => s + b.sharePct, 0), 100));
});
test("zero/low yield and zero price edge cases", () => {
  const z = calculateProfit(base({ yieldQtlPerAcre: 0 }));
  assert.equal(z.grossRevenue, 0); assert.equal(z.breakEvenPricePerQtl, 0);
  assert.equal(z.netProfit, -z.totalCost); assert.equal(z.isProfit, false);
  assert.equal(z.profitMarginPct, 0);
  const zp = calculateProfit(base({ sellingPricePerQtl: 0 }));
  assert.equal(zp.breakEvenYieldQtl, 0); assert.equal(zp.grossRevenue, 0);
  const neg = calculateProfit(base({ yieldQtlPerAcre: -5, sellingPricePerQtl: -1 }));
  assert.equal(neg.totalYieldQtl, 0); assert.equal(neg.grossRevenue, 0);
});
test("sensitivity scenarios ±15% and benchmark comparison", () => {
  const sc = getSensitivityScenarios(base());
  assert.deepEqual(sc.map((x) => x.key), ["conservative", "expected", "bumper"]);
  assert.ok(approx(sc[0].yieldQtlPerAcre, 20.4));
  assert.ok(approx(sc[2].yieldQtlPerAcre, 27.6));
  assert.ok(sc[0].result.netProfit < sc[1].result.netProfit && sc[1].result.netProfit < sc[2].result.netProfit);
  const bm = compareToBenchmark(base({ yieldQtlPerAcre: 24 }));
  assert.deepEqual(bm.map((x) => x.scenario), ["low", "average", "high"]);
  assert.equal(bm[1].isAbove, true);
  assert.equal(compareToBenchmark(base({ yieldQtlPerAcre: 10 }))[0].isAbove, false);
});
test("mandi price sync + sanitize + saved scenario", () => {
  const recs = [{ crop: "rice", modalPrice: 2050, mandiName: "A" }, { crop: "rice", modalPrice: 2210, mandiName: "B" }];
  assert.equal(getDefaultMandiPrice("rice", recs), 2210);
  assert.deepEqual(getBestMandiPrice("rice", recs), { price: 2210, mandiName: "B" });
  assert.equal(getDefaultMandiPrice("cotton", []), CROP_PRESETS.cotton.defaultSellingPricePerQtl);
  assert.equal(PROFIT_CACHE_KEY, "ayvam-profit-calc-v1");
  const clean = sanitizeCosts({ seeds: -1, labor: "x" }, getCropPreset("rice").costsPerAcre);
  assert.equal(clean.seeds, 0); assert.equal(clean.labor, getCropPreset("rice").costsPerAcre.labor);
  const saved = sanitizeScenario({ farmId: "7", crop: "Cotton", area: 2.5, areaUnit: "hectares", yieldQtlPerAcre: 9 });
  assert.equal(saved.crop, "cotton"); assert.equal(saved.areaUnit, "hectares");
  assert.equal(sanitizeScenario({ crop: "unknown" }), null);
  assert.equal(sanitizeScenario(null), null);
});
test("4-language UI text normalization + labels", () => {
  for (const [code, lang] of [["te", "te"], ["hi", "hi"], ["ta", "ta"], ["xx", "en"], [undefined, "en"]]) assert.equal(getProfitLanguage(code), lang);
  for (const l of ["en", "te", "hi", "ta"]) {
    const s = getProfitUiStrings(l);
    assert.ok(s.title && s.heroTitle && s.loadMandiButton && s.netProfitLabel && s.breakEvenPriceLabel);
    assert.ok(s.mandiLoadedText(2180, "Guntur").includes("2,180"));
    assert.ok(getProfitCostLabel(s, "fertilizer").length > 1);
    assert.ok(getProfitCostLabel(s, "labor").length > 1);
    assert.ok(getProfitCropLabel(s, "chilli").length > 0);
    assert.ok(getSensitivityLabel(s, "bumper").length > 0);
    assert.ok(getBenchmarkLabel(s, "low").length > 0);
  }
  assert.notEqual(getProfitUiStrings("te").title, getProfitUiStrings("en").title);
  assert.notEqual(getProfitUiStrings("hi").title, getProfitUiStrings("en").title);
  assert.notEqual(getProfitUiStrings("ta").title, getProfitUiStrings("en").title);
});

