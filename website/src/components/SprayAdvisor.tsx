import { useEffect, useMemo, useState } from "react";
import { SPRAY_CACHE_KEY, DEFAULT_SPRAY_COORDS, assessIrrigation, assessSprayHours, buildOpenMeteoUrl, findNextBestSprayWindow, getCurrentAssessment, getOfflineFallbackHours, parseOpenMeteoHourly, type HourlyWeather, type SprayRating } from "../sprayAdvisor";
import { getIrrigationLabel, getSprayCropLabel, getSprayReasonLabel, getSprayUiStrings } from "../sprayAdvisorUiText";
type FarmLike = { id?: number | string; name?: string; crop?: string; village?: string; district?: string; latitude?: number | null; longitude?: number | null; location?: string };
type Props = { language?: string; farms?: FarmLike[]; profile?: { farmLocation?: Record<string, unknown> | null } | null };
const inputCls = "w-full rounded-xl border border-emerald-900/40 bg-emerald-950/60 px-3 py-2.5 text-sm text-emerald-50 outline-none focus:border-emerald-400";
const btnCls = "rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50";
const ratingCls: Record<SprayRating, string> = { optimal: "border-emerald-400 bg-emerald-500/15 text-emerald-200", caution: "border-amber-400 bg-amber-500/15 text-amber-200", avoid: "border-red-400 bg-red-500/15 text-red-200" };
const badgeCls: Record<SprayRating, string> = { optimal: "bg-emerald-500/25 text-emerald-200", caution: "bg-amber-500/25 text-amber-200", avoid: "bg-red-500/25 text-red-200" };
function readCache() { try { const raw = localStorage.getItem(SPRAY_CACHE_KEY); if (!raw) return null; const p = JSON.parse(raw); const hours = parseOpenMeteoHourly(p); return hours.length ? { hours, source: String(p.source || "cached"), updatedAt: String(p.updatedAt || "") } : null; } catch { return null; } }
function writeCache(hours: HourlyWeather[], source: string, updatedAt: string) { try { localStorage.setItem(SPRAY_CACHE_KEY, JSON.stringify({ hourly: hours, source, updatedAt })); } catch { /* ignore */ } }
function fmtTime(iso: string) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit", day: "numeric", month: "short" }); }
function fmtHour(iso: string) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : d.toLocaleTimeString(undefined, { hour: "numeric" }); }
function numCoord(v: unknown): number | null { const n = Number(v); return Number.isFinite(n) && (v !== null && v !== undefined && v !== "") ? n : null; }
export default function SprayAdvisor({ language = "en", farms = [], profile }: Props) {
  const s = getSprayUiStrings(language);
  const loc = (profile?.farmLocation || {}) as Record<string, unknown>;
  const [farmId, setFarmId] = useState<string>(farms[0]?.id != null ? String(farms[0].id) : "");
  const farm = farms.find((f) => String(f.id) === farmId) || farms[0] || null;
  const cropName = farm?.crop || String(loc.crop || "");
  const lat = numCoord(farm?.latitude) ?? numCoord(loc.latitude) ?? DEFAULT_SPRAY_COORDS.latitude;
  const lon = numCoord(farm?.longitude) ?? numCoord(loc.longitude) ?? DEFAULT_SPRAY_COORDS.longitude;
  const usingDefault = !(numCoord(farm?.latitude) !== null || numCoord(loc.latitude) !== null);
  const cached = useMemo(readCache, []);
  const [hours, setHours] = useState<HourlyWeather[]>(cached?.hours || []);
  const [source, setSource] = useState(cached?.source ? "cached" : "fallback");
  const [updatedAt, setUpdatedAt] = useState(cached?.updatedAt || "");
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(false);
  async function load() {
    setLoading(true);
    try {
      const ctrl = new AbortController(); const t = window.setTimeout(() => ctrl.abort(), 12000);
      const res = await fetch(buildOpenMeteoUrl(lat, lon), { signal: ctrl.signal }); window.clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = parseOpenMeteoHourly(await res.json());
      if (!parsed.length) throw new Error("empty");
      const upd = new Date().toISOString();
      setHours(parsed); setSource("live"); setUpdatedAt(upd); setOffline(false); writeCache(parsed, "live", upd);
    } catch {
      setOffline(true);
      const c = readCache();
      if (c) { setHours(c.hours); setSource("cached"); setUpdatedAt(c.updatedAt); }
      else { setHours(getOfflineFallbackHours()); setSource("fallback"); setUpdatedAt(""); }
    } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [lat, lon]); // eslint-disable-line react-hooks/exhaustive-deps
  const assessments = useMemo(() => assessSprayHours(hours), [hours]);
  const current = useMemo(() => hours.length ? getCurrentAssessment(hours) : null, [hours]);
  const future = useMemo(() => { const now = Date.now(); return hours.filter((h) => new Date(h.time).getTime() >= now - 3600000); }, [hours]);
  const win = useMemo(() => findNextBestSprayWindow(future.length ? future : hours, { minHours: 2, maxHours: 48 }), [future, hours]);
  const irr = useMemo(() => assessIrrigation(hours, cropName), [hours, cropName]);
  const irrIcon = irr.advice === "irrigate_now" ? "💧" : irr.advice === "delay_rain_expected" ? "🌧️" : "👀";
  const irrCls = irr.advice === "irrigate_now" ? "border-sky-400/60 bg-sky-500/10" : irr.advice === "delay_rain_expected" ? "border-emerald-400/60 bg-emerald-500/10" : "border-amber-400/60 bg-amber-500/10";
  const srcLabel = source === "live" ? s.liveLabel : source === "cached" ? s.cachedLabel : s.fallbackLabel;
  const ratingLabel = (r: SprayRating) => r === "optimal" ? s.ratingOptimal : r === "caution" ? s.ratingCaution : s.ratingAvoid;
  const place = [farm?.name || farm?.village || farm?.location || "", usingDefault ? s.defaultLocationLabel : ""].filter(Boolean).join(" · ");
  return (<div className="space-y-4 text-emerald-50">
      <header>
        <h2 className="text-2xl font-extrabold">{s.title}</h2>
        <p className="mt-1 max-w-3xl text-sm text-emerald-100/80">{s.subtitle}</p>
        <p className="mt-2 text-xs font-semibold text-emerald-300">● {srcLabel}{updatedAt ? ` · ${s.lastUpdatedLabel}: ${fmtTime(updatedAt)}` : ""}{place ? ` · ${place}` : ""} · {s.sourceLabel}</p>
      </header>
      {offline && <div className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm text-amber-100">⚠️ {s.offlineBanner}</div>}
      <div className="grid gap-3 rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-4 sm:grid-cols-3">
        <label className="text-xs font-bold text-emerald-200">{s.farmLabel}
          <select className={inputCls + " mt-1"} value={farmId} onChange={(e) => setFarmId(e.target.value)}>
            {farms.length === 0 ? <option value="">{s.defaultLocationLabel}</option> : farms.map((f) => <option key={String(f.id)} value={String(f.id)}>{f.name || f.village || f.location || String(f.id)}</option>)}
          </select>
        </label>
        <div className="text-xs font-bold text-emerald-200">{s.cropLabel}<p className="mt-2 text-sm font-semibold text-emerald-50">{getSprayCropLabel(s, cropName)}</p></div>
        <div className="flex items-end"><button type="button" className={btnCls} onClick={() => void load()} disabled={loading}>{loading ? s.loadingLabel : s.retryLabel}</button></div>
      </div>
      {current ? (
        <div className={`rounded-2xl border-2 p-4 ${ratingCls[current.rating]}`}>
          <p className="text-xs font-extrabold uppercase tracking-wide">{s.currentSprayingLabel} · {fmtTime(current.hour.time)}</p>
          <p className="mt-1 text-2xl font-extrabold">{current.rating === "optimal" ? "✅" : current.rating === "caution" ? "⚠️" : "🛑"} {ratingLabel(current.rating)}</p>
          <p className="mt-1 text-sm">{current.reasons.map((r) => getSprayReasonLabel(s, r)).join(" ")}</p>
          <p className="mt-2 text-xs">🌡️ {current.hour.temperatureC.toFixed(0)}°C · 💨 {s.windLabel} {current.hour.windKmh.toFixed(0)} km/h · 💧 {current.hour.humidityPct.toFixed(0)}% · 🌧️ {current.hour.precipitationProbabilityPct.toFixed(0)}% {s.chanceLabel}</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-8 text-center"><p className="font-bold">{s.noDataTitle}</p><p className="mt-1 text-sm text-emerald-100/70">{s.noDataHint}</p></div>
      )}
      <div className="rounded-2xl border-2 border-yellow-400/70 bg-yellow-500/10 p-4">
        <p className="text-xs font-extrabold uppercase tracking-wide text-yellow-300">{s.nextBestTitle}</p>
        {win ? <p className="mt-1 text-lg font-extrabold text-yellow-100">{s.windowText(fmtTime(win.startTime), fmtTime(win.endTime), win.hours)}</p> : <p className="mt-1 text-sm text-yellow-100/90">{s.nextBestNone}</p>}
      </div>
      <div className={`rounded-2xl border-2 p-4 ${irrCls}`}>
        <p className="text-xs font-extrabold uppercase tracking-wide">{s.irrigationTitle} · {getSprayCropLabel(s, cropName)}</p>
        <p className="mt-1 text-lg font-extrabold">{irrIcon} {getIrrigationLabel(s, irr.advice)}</p>
        <p className="mt-1 text-xs">🌧️ {s.expectedRainLabel}: {irr.totalRain48hMm.toFixed(1)} mm · 🌡️ {s.maxTempLabel}: {irr.maxTempC.toFixed(0)}°C</p>
      </div>
      <section>
        <h3 className="font-extrabold">{s.timelineTitle}</h3>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-2">
          {assessments.slice(0, 24).map((a) => (
            <article key={a.hour.time} className="min-w-[120px] rounded-2xl border border-emerald-900/60 bg-emerald-950/40 p-3 text-center">
              <p className="text-xs font-bold">{fmtHour(a.hour.time)}</p>
              <p className={`mx-auto mt-1 w-fit rounded-full px-2 py-0.5 text-[11px] font-extrabold ${badgeCls[a.rating]}`}>{a.rating === "optimal" ? "✅" : a.rating === "caution" ? "⚠️" : "🛑"} {ratingLabel(a.rating).split("—")[0]}</p>
              <p className="mt-2 text-xs">🌡️ {a.hour.temperatureC.toFixed(0)}°C</p>
              <p className="text-xs">💨 {s.windLabel} {a.hour.windKmh.toFixed(0)} km/h</p>
              <p className="text-xs">🌧️ {a.hour.precipitationProbabilityPct.toFixed(0)}% {s.chanceLabel}</p>
              <p className="text-xs">💧 {a.hour.humidityPct.toFixed(0)}%</p>
            </article>
          ))}
        </div>
        <p className="mt-2 text-xs text-emerald-100/70">{s.safetyNote}</p>
      </section>
    </div>
  );
}

