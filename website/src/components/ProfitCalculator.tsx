import { useEffect, useMemo, useState } from "react";
import { calculateProfit, compareToBenchmark, convertArea, getBestMandiPrice, getCropPreset, getSensitivityScenarios, normalizeProfitCrop, readProfitScenario, saveProfitScenario, COST_KEYS, type AreaUnit, type CostKey, type InputCosts, type ProfitCrop } from "../profitCalculator";
import { CURATED_MANDI_RECORDS, MANDI_CACHE_KEY, parseMandiRecords, type MandiRecord } from "../mandiPrices";
import { getBenchmarkLabel, getProfitCostLabel, getProfitCropLabel, getProfitUiStrings, getSensitivityLabel } from "../profitCalculatorUiText";
type FarmLike = { id?: number | string; name?: string; crop?: string; area?: number };
type Props = { language?: string; farms?: FarmLike[] };
const inputCls = "w-full rounded-xl border border-emerald-900/40 bg-emerald-950/60 px-3 py-2.5 text-sm text-emerald-50 outline-none focus:border-emerald-400";
const btnCls = "rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50";
const fmt = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const fmtSigned = (n: number) => (n >= 0 ? "+₹" : "-₹") + Math.abs(Math.round(n)).toLocaleString("en-IN");
const COLORS: Record<CostKey, string> = { seeds: "#34d399", fertilizer: "#facc15", protection: "#f87171", irrigation: "#38bdf8", labor: "#c084fc", transport: "#fb923c" };
function readMandiCache(): MandiRecord[] | null {
  try { const raw = localStorage.getItem(MANDI_CACHE_KEY); if (!raw) return null; const r = parseMandiRecords(JSON.parse(raw)); return r.length ? r : null; } catch { return null; }
}
export default function ProfitCalculator({ language = "en", farms = [] }: Props) {
  const s = getProfitUiStrings(language);
  const [farmId, setFarmId] = useState<string>(farms[0]?.id != null ? String(farms[0].id) : "");
  const farm = farms.find((f) => String(f.id) === farmId) || farms[0] || null;
  const [crop, setCrop] = useState<ProfitCrop>("rice");
  const [area, setArea] = useState(1);
  const [areaUnit, setAreaUnit] = useState<AreaUnit>("acres");
  const [yieldQpa, setYieldQpa] = useState(24);
  const [price, setPrice] = useState(2180);
  const [costs, setCosts] = useState<InputCosts>(() => getCropPreset("rice").costsPerAcre);
  const [mandiNote, setMandiNote] = useState("");
  const mandiRecords = useMemo(() => readMandiCache() || CURATED_MANDI_RECORDS, []);
  // Load per-farm saved scenario, else autofill crop+area from active farm, else crop preset.
  useEffect(() => {
    const key = farm ? String(farm.id) : "general";
    const saved = readProfitScenario(key);
    if (saved) {
      setCrop(saved.crop); setArea(saved.area); setAreaUnit(saved.areaUnit);
      setYieldQpa(saved.yieldQtlPerAcre); setPrice(saved.sellingPricePerQtl); setCosts(saved.costsPerAcre);
      return;
    }
    const fc = normalizeProfitCrop(farm?.crop) || "rice";
    const p = getCropPreset(fc);
    setCrop(fc); setYieldQpa(p.expectedYieldQtlPerAcre);
    setPrice(getBestMandiPrice(fc, mandiRecords).price);
    setCosts(p.costsPerAcre);
    setArea(farm?.area && farm.area > 0 ? farm.area : 1); setAreaUnit("acres");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmId]);
  // Persist farmer scenario per farm.
  useEffect(() => {
    const key = farm ? String(farm.id) : "general";
    saveProfitScenario({ farmId: key, crop, area, areaUnit, yieldQtlPerAcre: yieldQpa, sellingPricePerQtl: price, costsPerAcre: costs });
  }, [farm, crop, area, areaUnit, yieldQpa, price, costs]);
  const input = useMemo(() => ({ crop, area, areaUnit, yieldQtlPerAcre: yieldQpa, sellingPricePerQtl: price, costsPerAcre: costs }), [crop, area, areaUnit, yieldQpa, price, costs]);
  const result = useMemo(() => calculateProfit(input), [input]);
  const sensitivity = useMemo(() => getSensitivityScenarios(input), [input]);
  const benchmark = useMemo(() => compareToBenchmark(input), [input]);
  const onCrop = (c: ProfitCrop) => {
    setCrop(c); const p = getCropPreset(c);
    setYieldQpa(p.expectedYieldQtlPerAcre); setPrice(getBestMandiPrice(c, mandiRecords).price); setCosts(p.costsPerAcre); setMandiNote("");
  };
  const loadMandi = () => { const b = getBestMandiPrice(crop, mandiRecords); setPrice(b.price); setMandiNote(s.mandiLoadedText(b.price, b.mandiName || undefined)); };
  const reset = () => onCrop(crop);
  const onUnit = (u: AreaUnit) => { setArea(convertArea(area, areaUnit, u)); setAreaUnit(u); };
  const heroCls = result.isProfit ? "border-emerald-400/70 bg-emerald-500/10" : "border-red-400/70 bg-red-500/10";
  const stat = (label: string, value: string, cls = "") => (
    <div className="rounded-xl bg-black/20 px-3 py-2"><p className="text-[11px] font-bold uppercase text-emerald-200/70">{label}</p><p className={`mt-0.5 font-extrabold ${cls}`}>{value}</p></div>
  );
  const numVal = (v: string) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  return (
    <div className="space-y-4 text-emerald-50">
      <header>
        <h2 className="text-2xl font-extrabold">{s.title}</h2>
        <p className="mt-1 max-w-3xl text-sm text-emerald-100/80">{s.subtitle}</p>
        <p className="mt-2 text-xs font-semibold text-emerald-300">● {s.savedHint}</p>
      </header>
      {!farm && <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm text-amber-100">⚠️ {s.noFarmHint}</div>}
      <div className="grid gap-3 rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-bold text-emerald-200">{s.farmLabel}
          <select className={inputCls + " mt-1"} value={farmId} onChange={(e) => setFarmId(e.target.value)}>
            {farms.length === 0 ? <option value="">{s.noFarmHint}</option> : farms.map((f) => <option key={String(f.id)} value={String(f.id)}>{f.name || String(f.id)}</option>)}
          </select></label>
        <label className="text-xs font-bold text-emerald-200">{s.cropLabel}
          <select className={inputCls + " mt-1"} value={crop} onChange={(e) => onCrop(e.target.value as ProfitCrop)}>
            {(["rice", "cotton", "chilli"] as ProfitCrop[]).map((c) => <option key={c} value={c}>{getProfitCropLabel(s, c)}</option>)}
          </select></label>
        <label className="text-xs font-bold text-emerald-200">{s.areaLabel}
          <div className="mt-1 flex gap-2">
            <input type="number" min="0" step="0.1" className={inputCls} value={area} onChange={(e) => setArea(numVal(e.target.value))} />
            <select className={inputCls} value={areaUnit} onChange={(e) => onUnit(e.target.value as AreaUnit)} aria-label={s.areaLabel}>
              <option value="acres">{s.acresLabel}</option><option value="hectares">{s.hectaresLabel}</option>
            </select>
          </div></label>
        <div className="flex items-end gap-2">
          <button type="button" className={btnCls} onClick={loadMandi}>🏪 {s.loadMandiButton}</button>
          <button type="button" onClick={reset} className="rounded-xl border border-emerald-700 px-3 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-900/50">{s.resetButton}</button>
        </div>
      </div>
      {mandiNote && <p className="rounded-xl border border-yellow-400/50 bg-yellow-500/10 px-4 py-2 text-sm text-yellow-100">⭐ {mandiNote}</p>}
      <div className="grid gap-3 rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4 md:grid-cols-2">
        <label className="text-xs font-bold text-emerald-200">{s.yieldLabel}: {yieldQpa} qtl/{s.perAcreLabel}
          <input type="range" min="0" max={Math.max(40, yieldQpa * 1.5)} step="0.5" className="mt-2 w-full accent-emerald-500" value={yieldQpa} onChange={(e) => setYieldQpa(numVal(e.target.value))} />
          <input type="number" min="0" step="0.5" className={inputCls + " mt-1"} value={yieldQpa} onChange={(e) => setYieldQpa(numVal(e.target.value))} /></label>
        <label className="text-xs font-bold text-emerald-200">{s.priceLabel}: {fmt(price)}
          <input type="range" min="0" max={Math.max(20000, price * 1.5)} step="10" className="mt-2 w-full accent-emerald-500" value={price} onChange={(e) => setPrice(numVal(e.target.value))} />
          <input type="number" min="0" step="10" className={inputCls + " mt-1"} value={price} onChange={(e) => setPrice(numVal(e.target.value))} /></label>
      </div>
      <section className="rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4">
        <h3 className="font-extrabold">{s.costsTitle}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COST_KEYS.map((k) => (
            <label key={k} className="text-xs font-bold text-emerald-200">{getProfitCostLabel(s, k)}
              <input type="range" min="0" max={Math.max(10000, costs[k] * 1.8)} step="100" className="mt-2 w-full accent-emerald-500" value={costs[k]} onChange={(e) => setCosts({ ...costs, [k]: numVal(e.target.value) })} />
              <input type="number" min="0" step="100" className={inputCls + " mt-1"} value={costs[k]} onChange={(e) => setCosts({ ...costs, [k]: numVal(e.target.value) })} /></label>
          ))}
        </div>
      </section>
      <section className={`rounded-2xl border-2 p-4 ${heroCls}`}>
        <p className="text-xs font-extrabold uppercase tracking-wide">{s.heroTitle} · {getProfitCropLabel(s, crop)} · {area} {areaUnit === "acres" ? s.acresLabel : s.hectaresLabel}</p>
        <p className={`mt-1 text-2xl font-extrabold ${result.isProfit ? "text-emerald-300" : "text-red-300"}`}>{result.isProfit ? "✅" : "⚠️"} {result.isProfit ? s.netProfitLabel : s.netLossLabel}: {fmtSigned(result.netProfit)}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm lg:grid-cols-4">
          {stat(s.grossRevenueLabel, fmt(result.grossRevenue))}
          {stat(s.totalCostLabel, fmt(result.totalCost))}
          {stat(s.breakEvenPriceLabel, result.breakEvenPricePerQtl ? `${fmt(result.breakEvenPricePerQtl)} ${s.perQuintalLabel}` : "—")}
          {stat(s.breakEvenYieldLabel, result.breakEvenYieldQtl ? `${result.breakEvenYieldQtl.toLocaleString("en-IN")} qtl` : "—")}
          {stat(s.roiLabel, `${result.roiPct}%`, result.roiPct >= 0 ? "text-emerald-300" : "text-red-300")}
          {stat(s.profitMarginLabel, `${result.profitMarginPct}%`)}
          {stat(s.netPerAcreLabel, fmtSigned(result.netProfitPerAcre), result.netProfitPerAcre >= 0 ? "text-emerald-300" : "text-red-300")}
          {stat(s.totalYieldLabel, `${result.totalYieldQtl.toLocaleString("en-IN")} qtl`)}
        </div>
      </section>
      <section className="rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4">
        <h3 className="font-extrabold">{s.costBreakdownTitle}</h3>
        <div className="mt-3 flex h-5 w-full overflow-hidden rounded-full bg-black/30" role="img" aria-label={s.costBreakdownTitle}>
          {result.costBreakdown.map((b) => <div key={b.key} style={{ width: `${b.sharePct}%`, background: COLORS[b.key] }} title={`${getProfitCostLabel(s, b.key)} ${b.sharePct}%`} />)}
        </div>
        <div className="mt-3 grid gap-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {result.costBreakdown.map((b) => (
            <p key={b.key}><span className="mr-2 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: COLORS[b.key] }} />{getProfitCostLabel(s, b.key)}: <strong>{b.sharePct}%</strong> <span className="text-emerald-100/70">({fmt(b.total)})</span></p>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4">
        <h3 className="font-extrabold">{s.sensitivityTitle}</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {sensitivity.map((sc) => (
            <article key={sc.key} className={`rounded-xl border p-3 ${sc.key === "expected" ? "border-yellow-400/70 bg-yellow-500/10" : "border-emerald-900/60 bg-black/20"}`}>
              <p className="text-xs font-extrabold uppercase">{getSensitivityLabel(s, sc.key)}</p>
              <p className="mt-1 text-xs text-emerald-100/80">{sc.yieldQtlPerAcre} qtl/{s.perAcreLabel}</p>
              <p className={`mt-2 font-extrabold ${sc.result.netProfit >= 0 ? "text-emerald-300" : "text-red-300"}`}>{fmtSigned(sc.result.netProfit)}</p>
              <p className="text-xs">{s.grossRevenueLabel}: {fmt(sc.result.grossRevenue)} · {s.roiLabel}: {sc.result.roiPct}%</p>
            </article>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4">
        <h3 className="font-extrabold">{s.benchmarkTitle} — {getProfitCropLabel(s, crop)}</h3>
        <div className="mt-3 grid gap-2 text-sm md:grid-cols-3">
          {benchmark.map((b) => (
            <p key={b.scenario} className="rounded-xl bg-black/20 px-3 py-2">
              <strong>{getBenchmarkLabel(s, b.scenario)}</strong> ({b.benchmarkYieldQtlPerAcre} qtl/{s.perAcreLabel}): {fmtSigned(b.netProfitPerAcre)} <span className="text-emerald-100/70">· {b.isAbove ? s.aboveLabel : s.belowLabel}</span>
            </p>
          ))}
        </div>
        <p className="mt-3 text-xs text-emerald-100/70">{s.disclaimer}</p>
      </section>
    </div>
  );
}



