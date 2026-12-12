export type SprayRating = "optimal" | "caution" | "avoid";
export type SprayReasonCode = "ideal_window" | "wind_drift" | "rain_washout" | "heat_evaporation" | "moderate_wind" | "rain_risk" | "heat_caution" | "cold" | "low_humidity" | "high_humidity";
export type IrrigationAdviceCode = "irrigate_now" | "delay_rain_expected" | "monitor";
export type SprayCrop = "rice" | "cotton" | "chilli";
export interface HourlyWeather { time: string; temperatureC: number; humidityPct: number; windKmh: number; precipitationProbabilityPct: number; precipitationMm: number; }
export interface SprayAssessment { hour: HourlyWeather; rating: SprayRating; reasons: SprayReasonCode[]; }
export interface SprayWindow { startIndex: number; endIndex: number; startTime: string; endTime: string; hours: number; }
export const SPRAY_CACHE_KEY = "ayvam-spray-weather-v1";
export const DEFAULT_SPRAY_COORDS = { latitude: 16.7375, longitude: 78.4867 };
const num = (v: unknown): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export function normalizeSprayCrop(v?: string | null): SprayCrop | "" {
  const c = (v || "").trim().toLowerCase();
  if (c === "paddy" || c === "rice") return "rice";
  if (c === "chili" || c === "mirchi" || c === "chilli") return "chilli";
  if (c === "cotton") return "cotton";
  return "";
}
export function assessSprayHour(h: HourlyWeather): SprayAssessment {
  const reasons: SprayReasonCode[] = [];
  if (h.precipitationProbabilityPct >= 40 || h.precipitationMm > 0.2) reasons.push("rain_washout");
  if (h.windKmh > 15) reasons.push("wind_drift");
  if (h.temperatureC > 35 && h.humidityPct < 35) reasons.push("heat_evaporation");
  if (reasons.length) return { hour: h, rating: "avoid", reasons };
  let caution = false;
  if (h.windKmh >= 10) { reasons.push("moderate_wind"); caution = true; }
  if (h.precipitationProbabilityPct >= 20 || h.precipitationMm > 0) { reasons.push("rain_risk"); caution = true; }
  if (h.temperatureC >= 32) { reasons.push("heat_caution"); caution = true; }
  if (h.temperatureC < 15) { reasons.push("cold"); caution = true; }
  if (h.humidityPct < 40) { reasons.push("low_humidity"); caution = true; }
  if (h.humidityPct > 85) { reasons.push("high_humidity"); caution = true; }
  if (caution) return { hour: h, rating: "caution", reasons };
  return { hour: h, rating: "optimal", reasons: ["ideal_window"] };
}
export function assessSprayHours(hours: HourlyWeather[]): SprayAssessment[] { return hours.map(assessSprayHour); }
function firstRun(a: SprayAssessment[], ok: (r: SprayRating) => boolean, minHours: number): SprayWindow | null {
  let s = -1;
  for (let i = 0; i <= a.length; i++) {
    const good = i < a.length && ok(a[i].rating);
    if (good && s < 0) s = i;
    if (!good && s >= 0) {
      if (i - s >= minHours) return { startIndex: s, endIndex: i - 1, startTime: a[s].hour.time, endTime: a[i - 1].hour.time, hours: i - s };
      s = -1;
    }
  }
  return null;
}
export function findNextBestSprayWindow(hours: HourlyWeather[], opts: { minHours?: number; maxHours?: number; now?: Date } = {}): SprayWindow | null {
  let list = hours;
  if (opts.now) { const t = opts.now.getTime(); list = hours.filter((h) => new Date(h.time).getTime() >= t); }
  list = list.slice(0, opts.maxHours ?? 48);
  const a = assessSprayHours(list);
  return firstRun(a, (r) => r === "optimal", opts.minHours ?? 2) || firstRun(a, (r) => r !== "avoid", opts.minHours ?? 2);
}
export interface IrrigationAssessment { advice: IrrigationAdviceCode; crop: SprayCrop | ""; totalRain48hMm: number; maxTempC: number; }
export function assessIrrigation(hours: HourlyWeather[], crop?: string | null): IrrigationAssessment {
  const c = normalizeSprayCrop(crop); const key = c || "other";
  const rainDelay: Record<string, number> = { rice: 8, cotton: 12, chilli: 10, other: 10 };
  const heatTemp: Record<string, number> = { rice: 34, cotton: 36, chilli: 35, other: 35 };
  const slice = hours.slice(0, 48);
  const totalRain48hMm = Math.round(slice.reduce((s, h) => s + Math.max(0, h.precipitationMm), 0) * 10) / 10;
  const maxTempC = slice.length ? Math.max(...slice.map((h) => h.temperatureC)) : 0;
  let advice: IrrigationAdviceCode = "monitor";
  if (slice.length && totalRain48hMm >= rainDelay[key]) advice = "delay_rain_expected";
  else if (slice.length && totalRain48hMm <= 2 && maxTempC >= heatTemp[key]) advice = "irrigate_now";
  return { advice, crop: c, totalRain48hMm, maxTempC };
}
export function buildOpenMeteoUrl(latitude: number, longitude: number): string {
  const p = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), hourly: "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation_probability,precipitation", forecast_days: "3", timezone: "auto" });
  return `https://api.open-meteo.com/v1/forecast?${p.toString()}`;
}
export function parseOpenMeteoHourly(payload: unknown): HourlyWeather[] {
  if (!payload || typeof payload !== "object") return [];
  const o = payload as Record<string, unknown>;
  const hourly = (o.hourly || o) as Record<string, unknown>;
  const times = Array.isArray(hourly.time) ? hourly.time : [];
  const at = (k: string, i: number) => Array.isArray(hourly[k]) ? num((hourly[k] as unknown[])[i]) : 0;
  const out: HourlyWeather[] = [];
  times.forEach((t, i) => { if (typeof t === "string" && t) out.push({ time: t, temperatureC: at("temperature_2m", i), humidityPct: at("relative_humidity_2m", i), windKmh: at("wind_speed_10m", i), precipitationProbabilityPct: at("precipitation_probability", i), precipitationMm: at("precipitation", i) }); });
  return out;
}
export function getOfflineFallbackHours(from: Date = new Date()): HourlyWeather[] {
  const start = new Date(from); start.setMinutes(0, 0, 0);
  const rows: Array<[number, number, number, number, number]> = [[26,70,6,5,0],[25,74,5,5,0],[25,76,4,0,0],[26,72,5,0,0],[28,65,6,5,0],[29,60,7,10,0],[30,55,8,10,0],[31,52,9,15,0],[33,48,11,20,0],[34,45,12,20,0],[35,40,13,25,0],[36,32,14,30,0],[35,38,12,35,0.1],[33,44,10,30,0],[32,50,9,20,0],[31,55,8,15,0],[30,58,7,10,0],[29,62,6,10,0],[28,66,5,5,0],[27,68,5,5,0],[27,70,4,0,0],[26,72,4,0,0],[30,58,7,10,0],[29,62,6,10,0]];
  return rows.map((r, i) => ({ time: new Date(start.getTime() + i * 3600000).toISOString(), temperatureC: r[0], humidityPct: r[1], windKmh: r[2], precipitationProbabilityPct: r[3], precipitationMm: r[4] }));
}
export function getCurrentAssessment(hours: HourlyWeather[], now: Date = new Date()): SprayAssessment | null {
  const a = assessSprayHours(hours); const t = now.getTime();
  return a.find((x) => new Date(x.hour.time).getTime() >= t) || a[a.length - 1] || null;
}

