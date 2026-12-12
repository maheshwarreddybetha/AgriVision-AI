const assert = require("node:assert/strict");
const { test } = require("node:test");
const { CURATED_RECORDS, normalizeCrop, filterRecords, priceChangePct, registerMandiRoutes } = require("./mandiRoutes");

test("curated covers required mandis/crops/varieties with 7-day history", () => {
  const names = CURATED_RECORDS.map((r) => r.mandiName);
  for (const m of ["Miryalaguda","Suryapet","Nalgonda","Warangal","Khammam","Karimnagar","Nizamabad","Guntur","Kurnool","Vijayawada","Adoni","Nellore"]) assert.ok(names.includes(m), m);
  const vars = CURATED_RECORDS.map((r) => r.variety).join(" ");
  for (const v of ["BPT-5204","HMT","MCU-5","Bunny Bt","Teja S17","Byadgi","Wonder Hot"]) assert.ok(vars.includes(v), v);
  for (const r of CURATED_RECORDS) { assert.equal(r.modalPriceHistory.length, 7); assert.equal(r.modalPriceHistory[6], r.modalPrice); assert.ok(r.minPrice <= r.modalPrice && r.modalPrice <= r.maxPrice); }
});
test("normalizeCrop aliases + priceChangePct math", () => {
  assert.equal(normalizeCrop("Paddy"), "rice"); assert.equal(normalizeCrop("chili"), "chilli"); assert.equal(normalizeCrop("x"), "");
  assert.equal(priceChangePct(110, 100), 10); assert.equal(priceChangePct(90, 100), -10); assert.equal(priceChangePct(100, 0), 0);
});
test("filterRecords by state/crop/search", () => {
  assert.ok(filterRecords(CURATED_RECORDS, { state: "Telangana" }).every((r) => r.state === "Telangana"));
  assert.ok(filterRecords(CURATED_RECORDS, { crop: "cotton" }).every((r) => r.crop === "cotton"));
  assert.equal(filterRecords(CURATED_RECORDS, { search: "miryalaguda" }).length >= 2, true);
  assert.equal(filterRecords(CURATED_RECORDS, { search: "BPT" })[0].variety, "BPT-5204");
});
function harness(opts) {
  const routes = new Map();
  registerMandiRoutes({ get: (p, ...h) => routes.set(`GET ${p}`, h) }, opts);
  return async (query = {}) => {
    let payload; const res = { json(v) { payload = v; return this; } };
    await routes.get("GET /api/mandi")[0]({ query }, res); return payload;
  };
}
test("GET /api/mandi curated fallback without key", async () => {
  const p = await harness({ apiKey: "" })({ crop: "rice" });
  assert.equal(p.source, "curated"); assert.ok(p.records.length); assert.ok(p.records.every((r) => r.crop === "rice"));
});
test("GET /api/mandi live then fallback on fetch error", async () => {
  const okFetch = async () => ({ ok: true, json: async () => ({ records: [{ state: "Telangana", district: "Nalgonda", market: "Miryalaguda", commodity: "Paddy", variety: "BPT-5204", min_price: "1900", max_price: "2320", modal_price: "2180" }] }) });
  const live = await harness({ apiKey: "k", fetchImpl: okFetch })({});
  assert.equal(live.source, "live"); assert.equal(live.records[0].crop, "rice"); assert.equal(live.records[0].modalPrice, 2180);
  const bad = await harness({ apiKey: "k", fetchImpl: async () => { throw new Error("boom"); } })({});
  assert.equal(bad.source, "curated");
});