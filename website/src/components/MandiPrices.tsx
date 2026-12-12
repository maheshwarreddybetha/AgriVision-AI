import { useEffect, useMemo, useState } from "react";
import { apiFetch, buildApiUrl } from "../api";
import { CURATED_MANDI_RECORDS, MANDI_CACHE_KEY, compareToMSP, filterMandiRecords, getBestPriceRecord, normalizeMandiCrop, parseMandiRecords, sparklinePoints, type MandiCrop, type MandiRecord, type MandiSort } from "../mandiPrices";
import { getMandiCropLabel, getMandiUiStrings } from "../mandiPricesUiText";
type Props = { language?: string; farms?: Array<{ state?: string; district?: string; crop?: string }>; profile?: { farmLocation?: Record<string, unknown> | null } | null };
const inputCls = "w-full rounded-xl border border-emerald-900/40 bg-emerald-950/60 px-3 py-2.5 text-sm text-emerald-50 outline-none focus:border-emerald-400";
const btnCls = "rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50";
function fmt(n: number) { return "₹" + Math.round(n).toLocaleString("en-IN"); }
function fmtSigned(n: number) { return (n >= 0 ? "+₹" : "-₹") + Math.abs(Math.round(n)).toLocaleString("en-IN"); }
function readCache(): { records: MandiRecord[]; source: string; updatedAt: string } | null {
  try { const raw = localStorage.getItem(MANDI_CACHE_KEY); if (!raw) return null; const p = JSON.parse(raw); const r = parseMandiRecords(p); return r.length ? { records: r, source: String(p.source || "cached"), updatedAt: String(p.updatedAt || "") } : null; } catch { return null; }
}
function writeCache(records: MandiRecord[], source: string, updatedAt: string) { try { localStorage.setItem(MANDI_CACHE_KEY, JSON.stringify({ records, source, updatedAt })); } catch { /* ignore */ } }
function Sparkline({ history, up }: { history: number[]; up: boolean }) {
  const pts = sparklinePoints(history); if (!pts) return null;
  return <svg viewBox="0 0 120 36" className="h-9 w-full" role="img" aria-label="7-day trend"><polyline points={pts} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className={up ? "stroke-emerald-400" : "stroke-red-400"} /></svg>;
}
export default function MandiPrices({ language = "en", farms = [], profile }: Props) {
  const s = getMandiUiStrings(language);
  const farm0 = farms[0]; const profileLoc = (profile?.farmLocation || {}) as Record<string, unknown>;
  const cache = useMemo(readCache, []);
  const [records, setRecords] = useState<MandiRecord[]>(cache?.records || CURATED_MANDI_RECORDS);
  const [source, setSource] = useState(cache?.source || "curated"); const [updatedAt, setUpdatedAt] = useState(cache?.updatedAt || "");
  const [offline, setOffline] = useState(false); const [loading, setLoading] = useState(false);
  const [stateF, setStateF] = useState(String(farm0?.state || profileLoc.state || ""));
  const [districtF, setDistrictF] = useState(String(farm0?.district || profileLoc.district || ""));
  const [cropF, setCropF] = useState<string>(normalizeMandiCrop(farm0?.crop) || "");
  const [sort, setSort] = useState<MandiSort>("modalPrice"); const [search, setSearch] = useState("");
  const districts = useMemo(() => [...new Set(records.filter((r) => !stateF || r.state === stateF).map((r) => r.district).filter(Boolean))].sort(), [records, stateF]);
  const visible = useMemo(() => filterMandiRecords(records, { state: stateF || undefined, district: districtF || undefined, crop: cropF || undefined, search: search || undefined, sort }), [records, stateF, districtF, cropF, search, sort]);
  const best = useMemo(() => getBestPriceRecord(visible.length ? visible : records, cropF || undefined), [visible, records, cropF]);
  const clear = () => { setStateF(""); setDistrictF(""); setCropF(""); setSearch(""); setSort("modalPrice"); };
  async function load() {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (stateF) qs.set("state", stateF); if (districtF) qs.set("district", districtF);
      if (cropF) qs.set("crop", cropF); if (search.trim()) qs.set("search", search.trim());
      const res = await apiFetch(buildApiUrl(`/api/mandi?${qs.toString()}`));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json(); const parsed = parseMandiRecords(data);
      if (!parsed.length) throw new Error("empty");
      const src = String(data.source || "live"), upd = String(data.updatedAt || new Date().toISOString());
      setRecords(parsed); setSource(src); setUpdatedAt(upd); setOffline(false); writeCache(parsed, src, upd);
    } catch { setOffline(true); const c = readCache(); if (c) { setRecords(c.records); setSource(c.source); setUpdatedAt(c.updatedAt); } }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cropIcon = (c: MandiCrop) => (c === "rice" ? "🌾" : c === "cotton" ? "☁️" : "🌶️");
  const updLabel = updatedAt ? ` · ${s.lastUpdatedLabel}: ${new Date(updatedAt).toLocaleString()}` : "";
  return (
    <div className="space-y-4 text-emerald-50">
      <header><h2 className="text-2xl font-extrabold">{s.title}</h2><p className="mt-1 max-w-3xl text-sm text-emerald-100/80">{s.subtitle}</p>
        <p className="mt-2 text-xs font-semibold text-emerald-300">{source === "live" ? `● ${s.liveLabel}` : `● ${s.cachedLabel}`}{updLabel}</p></header>
      {offline && <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm text-amber-100">⚠️ {s.offlineBanner}</div>}
      {best && (<div className="rounded-2xl border-2 border-yellow-400/70 bg-yellow-500/10 p-4"><p className="text-xs font-extrabold uppercase tracking-wide text-yellow-300">⭐ {s.bestPriceLabel} — {cropIcon(best.crop)} {getMandiCropLabel(s, best.crop)}</p><p className="mt-1 text-lg font-extrabold text-yellow-100">{best.mandiName} <span className="text-sm font-semibold text-yellow-200/80">({best.district}, {best.state}) · {best.variety}</span></p><p className="text-2xl font-extrabold text-yellow-300">{fmt(best.modalPrice)}<span className="text-sm font-semibold"> {s.perQuintalLabel}</span></p></div>)}
      <div className="grid gap-3 rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-bold text-emerald-200">{s.stateLabel}<select className={inputCls + " mt-1"} value={stateF} onChange={(e) => { setStateF(e.target.value); setDistrictF(""); }}><option value="">{s.allLabel}</option><option value="Telangana">{s.telanganaLabel}</option><option value="Andhra Pradesh">{s.andhraLabel}</option></select></label>
        <label className="text-xs font-bold text-emerald-200">{s.districtLabel}<select className={inputCls + " mt-1"} value={districtF} onChange={(e) => setDistrictF(e.target.value)}><option value="">{s.allLabel}</option>{districts.map((d) => <option key={d} value={d}>{d}</option>)}</select></label>
        <label className="text-xs font-bold text-emerald-200">{s.cropLabel}<select className={inputCls + " mt-1"} value={cropF} onChange={(e) => setCropF(e.target.value)}><option value="">{s.allLabel}</option><option value="rice">{s.riceLabel}</option><option value="cotton">{s.cottonLabel}</option><option value="chilli">{s.chilliLabel}</option></select></label>
        <label className="text-xs font-bold text-emerald-200">{s.sortLabel}<select className={inputCls + " mt-1"} value={sort} onChange={(e) => setSort(e.target.value as MandiSort)}><option value="modalPrice">{s.sortModalLabel}</option><option value="gain">{s.sortGainLabel}</option><option value="mandiName">{s.sortMandiLabel}</option></select></label>
        <label className="text-xs font-bold text-emerald-200">{s.searchLabel}<input className={inputCls + " mt-1"} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={s.searchPlaceholder} /></label>
        <div className="flex items-end gap-2"><button type="button" className={btnCls} onClick={() => void load()} disabled={loading}>{loading ? s.loadingLabel : s.retryLabel}</button><button type="button" onClick={clear} className="rounded-xl border border-emerald-700 px-3 py-2.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-900/50">{s.clearFiltersLabel}</button></div>
      </div>
      <p className="text-sm text-emerald-200/80">{s.resultsLabel(visible.length)}</p>
      {visible.length === 0 ? (
        <div className="rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-8 text-center"><p className="font-bold">{s.noRecordsTitle}</p><p className="mt-1 text-sm text-emerald-100/70">{s.noRecordsHint}</p></div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((r) => {
            const up = r.priceChangePct > 0, flat = r.priceChangePct === 0, msp = compareToMSP(r);
            const isBest = !!best && r.id === best.id && r.mandiName === best.mandiName && r.modalPrice === best.modalPrice;
            const sparkUp = flat ? r.modalPriceHistory[r.modalPriceHistory.length - 1] >= r.modalPriceHistory[0] : up;
            return (
              <article key={r.id + r.mandiName + r.variety} className={`rounded-2xl border p-4 ${isBest ? "border-yellow-400/70 bg-yellow-500/10" : "border-emerald-900/60 bg-emerald-950/40"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div><h3 className="font-extrabold">{cropIcon(r.crop)} {r.mandiName}</h3><p className="text-xs text-emerald-200/80">{r.district}, {r.state} · {r.variety}</p></div>
                  <span className={`rounded-full px-2 py-1 text-xs font-extrabold ${up ? "bg-emerald-500/20 text-emerald-300" : flat ? "bg-slate-500/20 text-slate-300" : "bg-red-500/20 text-red-300"}`}>{up ? "▲" : flat ? "●" : "▼"} {fmtSigned(r.priceChangeRupees)} ({r.priceChangePct >= 0 ? "+" : ""}{r.priceChangePct.toFixed(2)}%) {s.todayLabel}</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="rounded-lg bg-black/20 px-1 py-2"><p className="text-[11px] uppercase text-red-300">{s.minLabel}</p><p className="font-bold">{fmt(r.minPrice)}</p></div>
                  <div className="rounded-lg bg-emerald-500/15 px-1 py-2"><p className="text-[11px] uppercase text-emerald-300">{s.modalLabel}</p><p className="font-extrabold text-emerald-200">{fmt(r.modalPrice)}</p></div>
                  <div className="rounded-lg bg-black/20 px-1 py-2"><p className="text-[11px] uppercase text-emerald-300">{s.maxLabel}</p><p className="font-bold">{fmt(r.maxPrice)}</p></div>
                </div>
                <p className="mt-1 text-center text-[11px] text-emerald-100/70">{s.perQuintalLabel}{r.arrivalDate ? ` · ${s.arrivalDateLabel}: ${r.arrivalDate}` : ""}{msp.msp ? ` · ${s.mspLabel}: ${fmt(msp.msp)} (${msp.aboveMSP ? s.aboveMSPLabel : s.belowMSPLabel})` : ""}</p>
                <div className="mt-2"><p className="mb-1 text-[11px] font-bold uppercase text-emerald-200/70">{s.trend7DayLabel}</p><Sparkline history={r.modalPriceHistory} up={sparkUp} /></div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
