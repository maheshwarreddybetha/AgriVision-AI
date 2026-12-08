const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  createWeatherAlertService,
  evaluateWeatherAlerts,
  isValidCoordinate,
} = require("./weatherAlertService");

function forecastHour(overrides = {}) {
  return {
    time: "2026-12-08T10:00",
    precipitation: 0,
    precipitationProbability: 0,
    relativeHumidity: 70,
    temperature: 24,
    ...overrides,
  };
}

test("pre-spray warning trips on either rain threshold within the next six hours", () => {
  const rainAmount = Array.from({ length: 10 }, () => forecastHour());
  rainAmount[5] = forecastHour({ precipitation: 1.51 });
  assert.equal(evaluateWeatherAlerts(rainAmount).preSprayRisk, true);

  const rainProbability = Array.from({ length: 10 }, () => forecastHour());
  rainProbability[0] = forecastHour({ precipitationProbability: 61 });
  assert.equal(evaluateWeatherAlerts(rainProbability).preSprayRisk, true);

  const outsideWindow = Array.from({ length: 10 }, () => forecastHour());
  outsideWindow[6] = forecastHour({ precipitation: 3 });
  assert.equal(evaluateWeatherAlerts(outsideWindow).preSprayRisk, false);

  const atThreshold = Array.from({ length: 6 }, () =>
    forecastHour({ precipitation: 1.5, precipitationProbability: 60 })
  );
  assert.equal(evaluateWeatherAlerts(atThreshold).preSprayRisk, false);
});

test("humidity warning requires more than eight qualifying hourly periods", () => {
  const eightHours = Array.from({ length: 8 }, () =>
    forecastHour({ relativeHumidity: 86, temperature: 25 })
  );
  assert.equal(evaluateWeatherAlerts(eightHours, "chilli").humidityDiseaseRisk, false);

  const nineHours = Array.from({ length: 9 }, () =>
    forecastHour({ relativeHumidity: 86, temperature: 25 })
  );
  const result = evaluateWeatherAlerts(nineHours, "chilli");
  assert.equal(result.humidityDiseaseRisk, true);
  assert.match(result.alerts[0].message, /Chilli/);

  const outOfRangeTemperature = Array.from({ length: 12 }, () =>
    forecastHour({ relativeHumidity: 90, temperature: 29 })
  );
  assert.equal(
    evaluateWeatherAlerts(outOfRangeTemperature, "rice").humidityDiseaseRisk,
    false
  );
});

test("weather service maps Open-Meteo hourly fields and supports district geocoding", async () => {
  const calls = [];
  const service = createWeatherAlertService({
    fetchImpl: async (url) => {
      calls.push(new URL(url));
      if (String(url).startsWith("https://geocoding-api")) {
        return {
          ok: true,
          json: async () => ({
            results: [{ latitude: 17.4, longitude: 78.5 }],
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          current: { time: "2026-12-08T10:00" },
          hourly: {
            time: Array.from(
              { length: 10 },
              (_, index) => `2026-12-08T${String(10 + index).padStart(2, "0")}:00`
            ),
            precipitation: [0.2, ...Array(9).fill(0)],
            precipitation_probability: [0, ...Array(9).fill(0)],
            relative_humidity_2m: Array(10).fill(70),
            temperature_2m: Array(10).fill(25),
          },
        }),
      };
    },
  });
  const result = await service.getWeatherGuard({
    district: "Warangal",
    crop: "rice",
  });
  assert.deepEqual(result.location, { latitude: 17.4, longitude: 78.5 });
  assert.equal(result.preSprayRisk, false);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].searchParams.get("hourly").includes("precipitation"), true);
});

test("weather coordinates reject empty and out-of-range values", () => {
  assert.equal(isValidCoordinate("", ""), false);
  assert.equal(isValidCoordinate(91, 0), false);
  assert.equal(isValidCoordinate(17.4, 78.5), true);
});
