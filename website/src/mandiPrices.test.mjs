import { test } from "node:test";
import assert from "node:assert/strict";
import { CURATED_MANDI_RECORDS, filterMandiRecords, getBestPriceRecord, compareToMSP, sparklinePoints, parseMandiRecords } from "./mandiPrices.ts";
import { getMandiUiStrings, getMandiLanguage } from "./mandiPricesUiText.ts";

test("curated dataset covers mandis, varieties, 7-day history", () => {
  const names = CURATED_MANDI_RECORDS.map((r) => r.mandiName);
  for (const m of ["Miryalaguda","Suryapet","Nalgonda","Warangal","Khammam","Karimnagar","Nizamabad","Guntur","Kurnool","Vijayawada","Adoni","Nellore"]) assert.ok(names.includes(m), m);
  const vars = CURATED_MANDI_RECORDS.map((r) => r.variety).join(" ");
  for (const v of ["BPT-5204","HMT","MCU-5","Bunny Bt","Teja S17","Byadgi","Wonder Hot"]) assert.ok(vars.includes(v), v);
  for (const r of CURATED_MANDI_RECORDS) { assert.equal(r.modalPriceHistory.length, 7); assert.equal(r.modalPriceHistory[6], r.modalPrice); }
});
test("filter + sort", () => {
  assert.ok(filterMandiRecords(CURATED_MANDI_RECORDS, { state: "Telangana" }).every((r) => r.state === "Telangana"));
  assert.ok(filterMandiRecords(CURATED_MANDI_RECORDS, { crop: "cotton" }).every((r) => r.crop === "cotton"));
  assert.ok(filterMandiRecords(CURATED_MANDI_RECORDS, { search: "miryalaguda" }).length >= 2);
  const byPrice = filterMandiRecords(CURATED_MANDI_RECORDS, { crop: "rice", sort: "modalPrice" });
  assert.ok(byPrice[0].modalPrice >= byPrice[1].modalPrice);
  const gains = filterMandiRecords(CURATED_MANDI_RECORDS, { sort: "gain" });
  assert.ok(gains[0].priceChangePct >= gains[1].priceChangePct);
});
test("best price + MSP comparison", () => {
  const best = getBestPriceRecord(CURATED_MANDI_RECORDS, "chilli");
  assert.equal(best.modalPrice, Math.max(...CURATED_MANDI_RECORDS.filter((r) => r.crop === "chilli").map((r) => r.modalPrice)));
  const rice = CURATED_MANDI_RECORDS.find((r) => r.crop === "rice");
  const c = compareToMSP(rice);
  assert.equal(c.msp, 2203); assert.equal(c.diffRupees, rice.modalPrice - 2203); assert.equal(c.aboveMSP, rice.modalPrice >= 2203);
});
test("parse + sparkline + 4-language normalization", () => {
  assert.equal(parseMandiRecords({ records: [{ crop: "paddy", modalPrice: 2100, previousModalPrice: 2000 }] })[0].crop, "rice");
  assert.equal(parseMandiRecords(null).length, 0);
  assert.equal(sparklinePoints([100, 110]).split(" ").length, 2);
  for (const [code, lang] of [["te","te"],["hi","hi"],["ta","ta"],["xx","en"],[undefined,"en"]]) assert.equal(getMandiLanguage(code), lang);
  for (const l of ["en","te","hi","ta"]) { const s = getMandiUiStrings(l); assert.ok(s.title && s.bestPriceLabel && s.resultsLabel(2)); }
});