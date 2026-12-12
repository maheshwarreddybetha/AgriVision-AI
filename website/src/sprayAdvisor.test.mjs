import { test } from "node:test";
import assert from "node:assert/strict";
import { assessIrrigation, assessSprayHour, buildOpenMeteoUrl, findNextBestSprayWindow, getCurrentAssessment, getOfflineFallbackHours, normalizeSprayCrop, parseOpenMeteoHourly } from "./sprayAdvisor.ts";
import { getSprayLanguage, getSprayUiStrings, getSprayReasonLabel, getSprayCropLabel } from "./sprayAdvisorUiText.ts";

const hour = (over = {}) => ({ time: "2026-09-01T08:00:00", temperatureC: 27, humidityPct: 65, windKmh: 5, precipitationProbabilityPct: 0, precipitationMm: 0, ...over });
const seq = (rows) => rows.map((r, i) => hour({ time: `2026-09-01T${String(8 + i).padStart(2, "0")}:00:00`, ...r }));

test("spray thresholds: optimal / caution / avoid", () => {
  assert.equal(assessSprayHour(hour()).rating, "optimal");
  assert.equal(assessSprayHour(hour({ windKmh: 16 })).rating, "avoid");
  assert.ok(assessSprayHour(hour({ windKmh: 16 })).reasons.includes("wind_drift"));
  assert.equal(assessSprayHour(hour({ precipitationProbabilityPct: 40 })).rating, "avoid");
  assert.equal(assessSprayHour(hour({ precipitationMm: 0.3 })).rating, "avoid");
  assert.equal(assessSprayHour(hour({ temperatureC: 36, humidityPct: 30 })).rating, "avoid");
  assert.ok(assessSprayHour(hour({ temperatureC: 36, humidityPct: 30 })).reasons.includes("heat_evaporation"));
  assert.equal(assessSprayHour(hour({ windKmh: 12 })).rating, "caution");
  assert.equal(assessSprayHour(hour({ precipitationProbabilityPct: 20 })).rating, "caution");
  assert.equal(assessSprayHour(hour({ temperatureC: 32 })).rating, "caution");
  assert.equal(assessSprayHour(hour({ temperatureC: 14 })).rating, "caution");
  assert.equal(assessSprayHour(hour({ humidityPct: 39 })).rating, "caution");
  assert.equal(assessSprayHour(hour({ humidityPct: 86 })).rating, "caution");
  assert.equal(assessSprayHour(hour({ windKmh: 15 })).rating, "caution");
  assert.equal(assessSprayHour(hour({ precipitationProbabilityPct: 39 })).rating, "caution");
});

test("next best window: first >=2h optimal, fallback non-avoid, else null", () => {
  const w = findNextBestSprayWindow(seq([{ windKmh: 18 }, {}, {}]), { now: new Date("2026-09-01T07:00:00") });
  assert.equal(w.hours, 2); assert.equal(w.startTime, "2026-09-01T09:00:00");
  const fb = findNextBestSprayWindow(seq([{ temperatureC: 32 }, { windKmh: 18 }, { temperatureC: 33 }, { windKmh: 12 }]), { now: new Date("2026-09-01T07:00:00") });
  assert.ok(fb && fb.startTime === "2026-09-01T10:00:00"); // first >=2h non-avoid run after break
  assert.equal(findNextBestSprayWindow(seq([{ windKmh: 20 }, { windKmh: 20 }]), { now: new Date("2026-09-01T07:00:00") }), null);
});

test("irrigation advice per crop thresholds", () => {
  assert.equal(assessIrrigation(seq([{ precipitationMm: 0, temperatureC: 36 }]), "cotton").advice, "irrigate_now");
  assert.equal(assessIrrigation(seq([{ precipitationMm: 0, temperatureC: 34 }]), "cotton").advice, "monitor");
  assert.equal(assessIrrigation(seq([{ precipitationMm: 9, temperatureC: 30 }]), "rice").advice, "delay_rain_expected");
  assert.equal(assessIrrigation(seq([{ precipitationMm: 9, temperatureC: 30 }]), "cotton").advice, "monitor");
  assert.equal(assessIrrigation(seq([{ precipitationMm: 11, temperatureC: 30 }]), "maize").advice, "delay_rain_expected");
  assert.equal(assessIrrigation([], "rice").advice, "monitor");
  assert.equal(assessIrrigation(seq([{ precipitationMm: 1, temperatureC: 35 }]), "chilli").advice, "irrigate_now");
});

test("open-meteo parse + url + crop normalize + fallback + current", () => {
  const parsed = parseOpenMeteoHourly({ hourly: { time: ["2026-09-01T00:00"], temperature_2m: [29], relative_humidity_2m: [60], wind_speed_10m: [8], precipitation_probability: [10], precipitation: [0] } });
  assert.equal(parsed.length, 1); assert.equal(parsed[0].windKmh, 8);
  assert.equal(parseOpenMeteoHourly(null).length, 0);
  assert.ok(buildOpenMeteoUrl(16.7375, 78.4867).includes("api.open-meteo.com"));
  assert.equal(normalizeSprayCrop("Paddy"), "rice");
  assert.equal(normalizeSprayCrop("mirchi"), "chilli");
  assert.equal(normalizeSprayCrop("cotton"), "cotton");
  const fb = getOfflineFallbackHours(new Date("2026-09-01T00:00:00Z"));
  assert.equal(fb.length, 24);
  assert.equal(new Date(fb[1].time).getTime() - new Date(fb[0].time).getTime(), 3600000);
  const mid = new Date(new Date(fb[2].time).getTime() - 30 * 60000);
  assert.equal(getCurrentAssessment(fb, mid).hour.time, fb[2].time);
});

test("4-language normalization + labels", () => {
  for (const [code, lang] of [["te", "te"], ["hi", "hi"], ["ta", "ta"], ["xx", "en"], [undefined, "en"]]) assert.equal(getSprayLanguage(code), lang);
  for (const l of ["en", "te", "hi", "ta"]) {
    const s = getSprayUiStrings(l);
    assert.ok(s.title && s.nextBestTitle && s.windowText("a", "b", 2).includes("2"));
    assert.ok(getSprayReasonLabel(s, "wind_drift").length > 3);
    assert.ok(getSprayCropLabel(s, "paddy").length > 0);
  }
  assert.notEqual(getSprayUiStrings("te").title, getSprayUiStrings("en").title);
});
