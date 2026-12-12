// Live APMC Mandi Prices (Agmarknet via data.gov.in) with curated offline fallback.
const CROPS = ["rice", "cotton", "chilli"];
const DEFAULT_RESOURCE_ID = process.env.DATA_GOV_RESOURCE_ID || "9f99f4e7-9fe3-43c3-9f99f4e79fe343c3";
function normalizeCrop(v) {
  const c = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (c === "chili" || c === "mirchi") return "chilli";
  if (c === "paddy") return "rice";
  return CROPS.includes(c) ? c : "";
}
function norm(v) { return typeof v === "string" ? v.trim().toLowerCase() : ""; }
function num(v) { const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, "")); return Number.isFinite(n) ? n : 0; }
function round2(n) { return Math.round(n * 100) / 100; }
function priceChangePct(modal, prev) { if (!prev || prev <= 0) return 0; return round2(((modal - prev) / prev) * 100); }
function buildHistory(modal, seed) {
  const factors = [0.94, 0.96, 0.95, 0.97, 0.98, 0.99, 1];
  let s = seed || 7;
  return factors.map((f) => { s = (s * 9301 + 49297) % 233280; const j = ((s / 233280) - 0.5) * 0.01; return Math.round(modal * (f + (f === 1 ? 0 : j))); });
}
function makeRecord(o, idx) {
  const modal = Math.round(o.modal);
  const prev = o.prev != null ? Math.round(o.prev) : Math.round(modal * 0.985);
  return { id: o.id || `mandi-${idx + 1}`, state: o.state, district: o.district, mandiName: o.mandiName, crop: o.crop, variety: o.variety, minPrice: Math.round(o.min), maxPrice: Math.round(o.max), modalPrice: modal, previousModalPrice: prev, priceChangePct: priceChangePct(modal, prev), priceChangeRupees: modal - prev, arrivalDate: o.arrivalDate || new Date().toISOString().slice(0, 10), modalPriceHistory: o.history || buildHistory(modal, modal % 997 + idx * 13) };
}

// [state, district, mandi, crop, variety, min, max, modal, prevModal]
const RAW = [
  ["Telangana","Nalgonda","Miryalaguda","rice","BPT-5204",1900,2320,2180,2150],
  ["Telangana","Suryapet","Suryapet","rice","HMT",1880,2280,2130,2100],
  ["Telangana","Nalgonda","Nalgonda","rice","MTU-1010",1850,2250,2090,2115],
  ["Telangana","Warangal","Warangal","rice","BPT-5204",1860,2290,2140,2120],
  ["Telangana","Karimnagar","Karimnagar","rice","HMT",1830,2240,2060,2040],
  ["Telangana","Khammam","Khammam","rice","MTU-1010",1840,2220,2050,2075],
  ["Telangana","Nizamabad","Nizamabad","cotton","MCU-5",6400,7150,6920,6850],
  ["Telangana","Warangal","Warangal","cotton","Bunny Bt",6550,7280,7010,6980],
  ["Telangana","Karimnagar","Karimnagar","cotton","MCU-5",6300,7050,6840,6900],
  ["Telangana","Khammam","Khammam","cotton","Bunny Bt",6450,7190,6950,6880],
  ["Telangana","Khammam","Khammam","chilli","Teja S17 (Dry)",15200,18900,17450,17100],
  ["Telangana","Nalgonda","Miryalaguda","chilli","Byadgi (Dry)",13800,17200,15900,16200],
  ["Telangana","Warangal","Warangal","chilli","Wonder Hot (Green)",4200,6100,5250,5100],
  ["Andhra Pradesh","Guntur","Guntur","rice","BPT-5204",1920,2350,2210,2190],
  ["Andhra Pradesh","Krishna","Vijayawada","rice","HMT",1890,2310,2160,2185],
  ["Andhra Pradesh","Nellore","Nellore","rice","MTU-1010",1870,2285,2125,2105],
  ["Andhra Pradesh","Guntur","Guntur","cotton","MCU-5",6420,7180,6940,6900],
  ["Andhra Pradesh","Kurnool","Adoni","cotton","Bunny Bt",6500,7240,6990,6920],
  ["Andhra Pradesh","Kurnool","Kurnool","cotton","MCU-5",6350,7090,6880,6850],
  ["Andhra Pradesh","Guntur","Guntur","chilli","Teja S17 (Dry)",15600,19400,17950,17600],
  ["Andhra Pradesh","Krishna","Vijayawada","chilli","Byadgi (Dry)",14100,17600,16250,16000],
  ["Andhra Pradesh","Nellore","Nellore","chilli","Wonder Hot (Green)",4500,6400,5550,5450],
];
const CURATED_RECORDS = RAW.map((r, i) => makeRecord({ state: r[0], district: r[1], mandiName: r[2], crop: r[3], variety: r[4], min: r[5], max: r[6], modal: r[7], prev: r[8] }, i));
function filterRecords(records, { state, district, crop, search } = {}) {
  const c = normalizeCrop(crop); const st = norm(state), dt = norm(district), q = norm(search);
  return records.filter((r) => {
    if (c && r.crop !== c) return false;
    if (st && norm(r.state) !== st && !norm(r.state).includes(st)) return false;
    if (dt && norm(r.district) !== dt && !norm(r.district).includes(dt)) return false;
    if (q && ![r.mandiName, r.district, r.variety, r.crop].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
}
function mapAgmarkRow(row, i) {
  const commodity = norm(row.commodity);
  const crop = commodity.includes("cotton") ? "cotton" : (commodity.includes("chilli") || commodity.includes("chili") || commodity.includes("mirchi")) ? "chilli" : (commodity.includes("paddy") || commodity.includes("rice")) ? "rice" : "";
  if (!crop) return null;
  const modal = num(row.modal_price ?? row.modalPrice);
  if (!modal) return null;
  const min = num(row.min_price ?? row.minPrice) || Math.round(modal * 0.88);
  const max = num(row.max_price ?? row.maxPrice) || Math.round(modal * 1.06);
  return makeRecord({ id: "live-" + (i + 1) + "-" + norm(row.market), state: row.state || "", district: row.district || "", mandiName: row.market || row.mandiName || "", crop, variety: row.variety || row.commodity || crop, min, max, modal, prev: num(row.prev_modal_price) || undefined, arrivalDate: row.arrival_date || row.date || undefined }, i);
}
async function fetchLiveRecords({ apiKey, fetchImpl, resourceId, state, crop }) {
  const url = new URL("https://api.data.gov.in/resource/" + resourceId);
  url.searchParams.set("api-key", apiKey);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "200");
  if (state) url.searchParams.set("filters[state]", state);
  const res = await fetchImpl(url.toString(), { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("data.gov.in HTTP " + res.status);
  const data = await res.json();
  const rows = Array.isArray(data && data.records) ? data.records : [];
  return rows.map(mapAgmarkRow).filter(Boolean).filter((r) => !crop || r.crop === crop);
}
function registerMandiRoutes(app, { apiKey, fetchImpl, resourceId } = {}) {
  const key = apiKey ?? process.env.DATA_GOV_API_KEY ?? "";
  const doFetch = fetchImpl || ((...a) => fetch(...a));
  const rid = resourceId || DEFAULT_RESOURCE_ID;
  app.get("/api/mandi", async (req, res) => {
    const q = { state: req.query?.state, district: req.query?.district, crop: req.query?.crop, search: req.query?.search };
    if (key) {
      try {
        const live = await fetchLiveRecords({ apiKey: key, fetchImpl: doFetch, resourceId: rid, state: q.state, crop: normalizeCrop(q.crop) || undefined });
        const records = filterRecords(live, q);
        if (records.length) return res.json({ success: true, source: "live", updatedAt: new Date().toISOString(), records });
      } catch (e) { console.error("mandi live fetch failed, using curated:", e.message); }
    }
    return res.json({ success: true, source: "curated", updatedAt: new Date().toISOString(), records: filterRecords(CURATED_RECORDS, q) });
  });
}
module.exports = { CROPS, CURATED_RECORDS, normalizeCrop, filterRecords, priceChangePct, buildHistory, mapAgmarkRow, fetchLiveRecords, registerMandiRoutes, DEFAULT_RESOURCE_ID };
