export type ProfitCrop = "rice" | "cotton" | "chilli";
export type AreaUnit = "acres" | "hectares";
export type CostKey = "seeds" | "fertilizer" | "protection" | "irrigation" | "labor" | "transport";
export type InputCosts = Record<CostKey, number>;
export const COST_KEYS: CostKey[] = ["seeds", "fertilizer", "protection", "irrigation", "labor", "transport"];
export const PROFIT_CACHE_KEY = "ayvam-profit-calc-v1";
export const MANDI_CACHE_KEY_REF = "ayvam-mandi-prices-v1";
export const ACRES_PER_HECTARE = 2.47105381;
export const HECTARES_PER_ACRE = 0.404685642;
export type BenchmarkScenario = "low" | "average" | "high";
export interface CropPreset {
  crop: ProfitCrop;
  expectedYieldQtlPerAcre: number;
  defaultSellingPricePerQtl: number;
  costsPerAcre: InputCosts;
  benchmarkYieldsQtlPerAcre: Record<BenchmarkScenario, number>;
}
function round2(v: number) { return Math.round(v * 100) / 100; }
function num(v: unknown, fallback = 0): number {
  const n = Number(v); return Number.isFinite(n) ? n : fallback;
}
export function normalizeProfitCrop(v?: string | null): ProfitCrop | "" {
  const c = (v || "").trim().toLowerCase();
  if (c === "paddy" || c === "rice") return "rice";
  if (c === "chili" || c === "mirchi" || c === "chilli") return "chilli";
  if (c === "cotton") return "cotton";
  return "";
}
// Telangana/AP per-acre baseline defaults. Selling price defaults mirror
// curated mandi modal prices (rice 2180, cotton 7010, chilli dry 17950)
// and are editable in the UI; "Load Latest Mandi Price" re-syncs them.
export const CROP_PRESETS: Record<ProfitCrop, CropPreset> = {
  rice: { crop: "rice", expectedYieldQtlPerAcre: 24, defaultSellingPricePerQtl: 2180,
    costsPerAcre: { seeds: 2500, fertilizer: 8500, protection: 3500, irrigation: 6000, labor: 12000, transport: 2500 },
    benchmarkYieldsQtlPerAcre: { low: 19, average: 24, high: 29 } },
  cotton: { crop: "cotton", expectedYieldQtlPerAcre: 10, defaultSellingPricePerQtl: 7010,
    costsPerAcre: { seeds: 5500, fertilizer: 11000, protection: 9000, irrigation: 7000, labor: 14000, transport: 3000 },
    benchmarkYieldsQtlPerAcre: { low: 7.5, average: 10, high: 13 } },
  chilli: { crop: "chilli", expectedYieldQtlPerAcre: 18, defaultSellingPricePerQtl: 17950,
    costsPerAcre: { seeds: 9000, fertilizer: 16000, protection: 12000, irrigation: 10000, labor: 22000, transport: 4500 },
    benchmarkYieldsQtlPerAcre: { low: 13, average: 18, high: 23 } },
};
export function getCropPreset(crop: ProfitCrop): CropPreset { return CROP_PRESETS[crop]; }
export function convertArea(value: number, from: AreaUnit, to: AreaUnit): number {
  const v = Math.max(0, num(value));
  if (from === to) return v;
  return from === "acres" ? round2(v * HECTARES_PER_ACRE) : round2(v * ACRES_PER_HECTARE);
}
export function areaToAcres(value: number, unit: AreaUnit): number {
  const v = Math.max(0, num(value));
  return unit === "acres" ? v : v * ACRES_PER_HECTARE;
}
export function sanitizeCosts(input: Partial<InputCosts> | null | undefined, fallback: InputCosts): InputCosts {
  const out = { ...fallback };
  for (const k of COST_KEYS) {
    const v = input ? num((input as Record<string, unknown>)[k], NaN) : NaN;
    if (Number.isFinite(v)) out[k] = Math.max(0, v);
  }
  return out;
}
export function totalCostPerAcre(costs: InputCosts): number {
  return COST_KEYS.reduce((s, k) => s + Math.max(0, num(costs[k])), 0);
}
export interface ProfitInput {
  crop: ProfitCrop;
  area: number; areaUnit: AreaUnit;
  yieldQtlPerAcre: number;
  sellingPricePerQtl: number;
  costsPerAcre: InputCosts;
}
export interface ProfitResult {
  acres: number;
  totalYieldQtl: number;
  totalCost: number;
  grossRevenue: number;
  netProfit: number;
  isProfit: boolean;
  profitMarginPct: number; // net / revenue
  roiPct: number;           // net / cost
  breakEvenPricePerQtl: number;
  breakEvenYieldQtl: number;
  netProfitPerAcre: number;
  costBreakdown: Array<{ key: CostKey; perAcre: number; total: number; sharePct: number }>;
}
export function calculateProfit(input: ProfitInput): ProfitResult {
  const preset = getCropPreset(input.crop);
  const costs = sanitizeCosts(input.costsPerAcre, preset.costsPerAcre);
  const acres = areaToAcres(input.area, input.areaUnit);
  const yieldPerAcre = Math.max(0, num(input.yieldQtlPerAcre));
  const price = Math.max(0, num(input.sellingPricePerQtl));
  const costPerAcre = totalCostPerAcre(costs);
  const totalCost = costPerAcre * acres;
  const totalYieldQtl = yieldPerAcre * acres;
  const grossRevenue = totalYieldQtl * price;
  const netProfit = grossRevenue - totalCost;
  return {
    acres, totalYieldQtl, totalCost, grossRevenue, netProfit,
    isProfit: netProfit >= 0,
    profitMarginPct: grossRevenue > 0 ? round2((netProfit / grossRevenue) * 100) : 0,
    roiPct: totalCost > 0 ? round2((netProfit / totalCost) * 100) : 0,
    breakEvenPricePerQtl: totalYieldQtl > 0 ? round2(totalCost / totalYieldQtl) : 0,
    breakEvenYieldQtl: price > 0 ? round2(totalCost / price) : 0,
    netProfitPerAcre: acres > 0 ? round2(netProfit / acres) : 0,
    costBreakdown: COST_KEYS.map((key) => ({ key, perAcre: costs[key], total: costs[key] * acres,
      sharePct: costPerAcre > 0 ? round2((costs[key] / costPerAcre) * 100) : 0 })),
  };
}
export type SensitivityKey = "conservative" | "expected" | "bumper";
export interface SensitivityScenario { key: SensitivityKey; yieldQtlPerAcre: number; result: ProfitResult; }
export function getSensitivityScenarios(input: ProfitInput): SensitivityScenario[] {
  const y = Math.max(0, num(input.yieldQtlPerAcre));
  const mk = (key: SensitivityKey, ypa: number): SensitivityScenario => ({ key, yieldQtlPerAcre: round2(ypa),
    result: calculateProfit({ ...input, yieldQtlPerAcre: ypa }) });
  return [mk("conservative", y * 0.85), mk("expected", y), mk("bumper", y * 1.15)];
}
export interface BenchmarkComparison {
  scenario: BenchmarkScenario; benchmarkYieldQtlPerAcre: number;
  netProfitPerAcre: number; isAbove: boolean;
}
export function compareToBenchmark(input: ProfitInput): BenchmarkComparison[] {
  const preset = getCropPreset(input.crop);
  return (["low", "average", "high"] as BenchmarkScenario[]).map((scenario) => {
    const by = preset.benchmarkYieldsQtlPerAcre[scenario];
    const r = calculateProfit({ ...input, yieldQtlPerAcre: by });
    return { scenario, benchmarkYieldQtlPerAcre: by, netProfitPerAcre: r.netProfitPerAcre,
      isAbove: Math.max(0, num(input.yieldQtlPerAcre)) >= by };
  });
}
// --- Mandi price sync (curated fallback + cached records) ---
export type MandiLikeRecord = { crop: string; modalPrice: number; mandiName?: string };
export function getDefaultMandiPrice(crop: ProfitCrop, records?: MandiLikeRecord[] | null): number {
  const pool = (records || []).filter((r) => r.crop === crop && r.modalPrice > 0);
  if (pool.length) return Math.max(...pool.map((r) => r.modalPrice));
  return getCropPreset(crop).defaultSellingPricePerQtl;
}
export function getBestMandiPrice(crop: ProfitCrop, records?: MandiLikeRecord[] | null): { price: number; mandiName: string } {
  const pool = (records || []).filter((r) => r.crop === crop && r.modalPrice > 0);
  if (!pool.length) return { price: getCropPreset(crop).defaultSellingPricePerQtl, mandiName: "" };
  const best = [...pool].sort((a, b) => b.modalPrice - a.modalPrice)[0];
  return { price: best.modalPrice, mandiName: best.mandiName || "" };
}
// --- Per-farm persistence (ayvam-profit-calc-v1) ---
export interface SavedProfitScenario {
  farmId: string; crop: ProfitCrop; area: number; areaUnit: AreaUnit;
  yieldQtlPerAcre: number; sellingPricePerQtl: number; costsPerAcre: InputCosts;
}
export function sanitizeScenario(v: unknown): SavedProfitScenario | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const crop = normalizeProfitCrop(String(o.crop || ""));
  if (!crop) return null;
  const preset = getCropPreset(crop);
  return { farmId: String(o.farmId || ""), crop,
    area: Math.max(0, num(o.area, 1)) || 1,
    areaUnit: o.areaUnit === "hectares" ? "hectares" : "acres",
    yieldQtlPerAcre: Math.max(0, num(o.yieldQtlPerAcre, preset.expectedYieldQtlPerAcre)),
    sellingPricePerQtl: Math.max(0, num(o.sellingPricePerQtl, preset.defaultSellingPricePerQtl)),
    costsPerAcre: sanitizeCosts(o.costsPerAcre as Partial<InputCosts>, preset.costsPerAcre) };
}
export function readProfitScenario(farmId: string): SavedProfitScenario | null {
  try {
    const raw = localStorage.getItem(`${PROFIT_CACHE_KEY}:${farmId}`);
    return raw ? sanitizeScenario(JSON.parse(raw)) : null;
  } catch { return null; }
}
export function saveProfitScenario(s: SavedProfitScenario): void {
  try { localStorage.setItem(`${PROFIT_CACHE_KEY}:${s.farmId}`, JSON.stringify(s)); } catch { /* ignore */ }
}
