export type { MandiLanguage } from "./mandiPricesUiText";
export type MandiCrop = "rice" | "cotton" | "chilli";
export type MandiSort = "modalPrice" | "gain" | "mandiName";
export interface MandiRecord {
  id: string; state: string; district: string; mandiName: string;
  crop: MandiCrop; variety: string;
  minPrice: number; maxPrice: number; modalPrice: number;
  previousModalPrice: number; priceChangePct: number; priceChangeRupees: number;
  arrivalDate: string; modalPriceHistory: number[];
}
export interface MandiFilters { state?: string; district?: string; crop?: string; search?: string; sort?: MandiSort; }
export const MANDI_CACHE_KEY = "ayvam-mandi-prices-v1";
// Approx MSP ₹/quintal (2024-25): paddy common, cotton medium staple.
export const MSP_BY_CROP: Record<MandiCrop, number> = { rice: 2203, cotton: 7121, chilli: 0 };
function pct(modal: number, prev: number) { return prev > 0 ? Math.round(((modal - prev) / prev) * 10000) / 100 : 0; }
function hist(modal: number, seed: number) {
  const f = [0.94, 0.96, 0.95, 0.97, 0.98, 0.99, 1]; let s = seed || 7;
  return f.map((x) => { s = (s * 9301 + 49297) % 233280; const j = ((s / 233280) - 0.5) * 0.01; return Math.round(modal * (x + (x === 1 ? 0 : j))); });
}
function rec(i: number, state: string, district: string, mandiName: string, crop: MandiCrop, variety: string, minPrice: number, maxPrice: number, modalPrice: number, previousModalPrice: number): MandiRecord {
  return { id: `mandi-${i + 1}`, state, district, mandiName, crop, variety, minPrice, maxPrice, modalPrice, previousModalPrice, priceChangePct: pct(modalPrice, previousModalPrice), priceChangeRupees: modalPrice - previousModalPrice, arrivalDate: new Date().toISOString().slice(0, 10), modalPriceHistory: hist(modalPrice, (modalPrice % 997) + i * 13) };
}
const RAW: Array<[string,string,string,MandiCrop,string,number,number,number,number]> = [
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
export const CURATED_MANDI_RECORDS: MandiRecord[] = RAW.map((r, i) => rec(i, ...r));
export function normalizeMandiCrop(v?: string | null): MandiCrop | "" {
  const c = (v || "").trim().toLowerCase();
  if (c === "paddy") return "rice";
  if (c === "chili" || c === "mirchi") return "chilli";
  return c === "rice" || c === "cotton" || c === "chilli" ? (c as MandiCrop) : "";
}
function n(v?: string | null) { return (v || "").trim().toLowerCase(); }
export function parseMandiRecord(v: unknown, i = 0): MandiRecord | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const crop = normalizeMandiCrop(String(o.crop || ""));
  const num = (x: unknown) => { const k = Number(x); return Number.isFinite(k) ? k : 0; };
  const modalPrice = num(o.modalPrice), previousModalPrice = num(o.previousModalPrice) || modalPrice;
  if (!crop || !modalPrice) return null;
  const history = Array.isArray(o.modalPriceHistory) ? (o.modalPriceHistory as unknown[]).map(num).filter((x) => x > 0) : [];
  return { id: String(o.id || `mandi-${i + 1}`), state: String(o.state || ""), district: String(o.district || ""), mandiName: String(o.mandiName || ""), crop, variety: String(o.variety || crop), minPrice: num(o.minPrice), maxPrice: num(o.maxPrice), modalPrice, previousModalPrice, priceChangePct: o.priceChangePct != null ? num(o.priceChangePct) : pct(modalPrice, previousModalPrice), priceChangeRupees: o.priceChangeRupees != null ? num(o.priceChangeRupees) : modalPrice - previousModalPrice, arrivalDate: String(o.arrivalDate || ""), modalPriceHistory: history.length ? history : hist(modalPrice, modalPrice % 997) };
}
export function parseMandiRecords(v: unknown): MandiRecord[] {
  const arr = Array.isArray(v) ? v : (v as { records?: unknown })?.records;
  return Array.isArray(arr) ? arr.map((x, i) => parseMandiRecord(x, i)).filter((x): x is MandiRecord => !!x) : [];
}
export function filterMandiRecords(records: MandiRecord[], f: MandiFilters = {}): MandiRecord[] {
  const crop = normalizeMandiCrop(f.crop), st = n(f.state), dt = n(f.district), q = n(f.search);
  const out = records.filter((r) => {
    if (crop && r.crop !== crop) return false;
    if (st && r.state.toLowerCase() !== st && !r.state.toLowerCase().includes(st)) return false;
    if (dt && r.district.toLowerCase() !== dt && !r.district.toLowerCase().includes(dt)) return false;
    if (q && ![r.mandiName, r.district, r.variety, r.crop].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
  const sorted = [...out];
  if (f.sort === "gain") sorted.sort((a, b) => b.priceChangePct - a.priceChangePct);
  else if (f.sort === "mandiName") sorted.sort((a, b) => a.mandiName.localeCompare(b.mandiName));
  else sorted.sort((a, b) => b.modalPrice - a.modalPrice);
  return sorted;
}
export function getBestPriceRecord(records: MandiRecord[], crop?: string | null): MandiRecord | null {
  const c = normalizeMandiCrop(crop);
  const pool = c ? records.filter((r) => r.crop === c) : records;
  return pool.length ? [...pool].sort((a, b) => b.modalPrice - a.modalPrice)[0] : null;
}
export function compareToMSP(record: MandiRecord): { msp: number; diffRupees: number; diffPct: number; aboveMSP: boolean } {
  const msp = MSP_BY_CROP[record.crop] || 0;
  if (!msp) return { msp: 0, diffRupees: 0, diffPct: 0, aboveMSP: record.modalPrice > 0 };
  return { msp, diffRupees: record.modalPrice - msp, diffPct: pct(record.modalPrice, msp), aboveMSP: record.modalPrice >= msp };
}
export function sparklinePoints(history: number[], width = 120, height = 36, pad = 3): string {
  if (!history.length) return "";
  const min = Math.min(...history), max = Math.max(...history), range = max - min || 1;
  return history.map((v, i) => { const x = history.length === 1 ? width / 2 : pad + (i * (width - pad * 2)) / (history.length - 1); const y = pad + ((max - v) / range) * (height - pad * 2); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(" ");
}
