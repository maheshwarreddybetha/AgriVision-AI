const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const OPEN_METEO_GEOCODING_URL =
  "https://geocoding-api.open-meteo.com/v1/search";

function isValidCoordinate(latitude, longitude) {
  const isCoordinateValue = (value) =>
    (typeof value === "number" || typeof value === "string") &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value));
  return (
    isCoordinateValue(latitude) &&
    Number(latitude) >= -90 &&
    Number(latitude) <= 90 &&
    isCoordinateValue(longitude) &&
    Number(longitude) >= -180 &&
    Number(longitude) <= 180
  );
}

function evaluateWeatherAlerts(hourly, crop = "") {
  const nextSixHours = hourly.slice(0, 6);
  const preSprayHours = nextSixHours.filter((hour) => {
    const precipitation = Number(hour.precipitation);
    const probability = Number(hour.precipitationProbability);
    return (
      (Number.isFinite(precipitation) && precipitation > 1.5) ||
      (Number.isFinite(probability) && probability > 60)
    );
  });
  let longestHumidRun = 0;
  let currentHumidRun = 0;
  for (const hour of hourly) {
    const humidity = Number(hour.relativeHumidity);
    const temperature = Number(hour.temperature);
    if (
      Number.isFinite(humidity) &&
      Number.isFinite(temperature) &&
      humidity > 85 &&
      temperature >= 20 &&
      temperature <= 28
    ) {
      currentHumidRun += 1;
      longestHumidRun = Math.max(longestHumidRun, currentHumidRun);
    } else {
      currentHumidRun = 0;
    }
  }

  const normalizedCrop = String(crop || "").trim();
  const diseaseExamples =
    /chilli|chili/i.test(normalizedCrop)
      ? "Chilli leaf curl and other humidity-favored diseases"
      : /rice|paddy/i.test(normalizedCrop)
        ? "Rice blast and other humidity-favored diseases"
        : "Humidity-favored crop diseases";
  const alerts = [];
  if (preSprayHours.length > 0) {
    alerts.push({
      type: "pre_spray_rain",
      severity: "warning",
      message:
        "Rain is likely within 6 hours. Delay spraying and check the product label and local forecast.",
      affectedHours: preSprayHours.map((hour) => hour.time),
    });
  }
  if (longestHumidRun >= 9) {
    alerts.push({
      type: "humidity_disease_risk",
      severity: "warning",
      message: `High humidity and moderate temperatures persisted for at least 9 forecast hours. Monitor for ${diseaseExamples}; confirm symptoms before treatment.`,
      consecutiveHours: longestHumidRun,
    });
  }
  return {
    alerts,
    preSprayRisk: preSprayHours.length > 0,
    humidityDiseaseRisk: longestHumidRun >= 9,
    humidHours: longestHumidRun,
  };
}

function createWeatherAlertService({
  fetchImpl = globalThis.fetch,
} = {}) {
  async function resolveCoordinates({ lat, lng, district }) {
    if (lat !== undefined && lng !== undefined) {
      if (!isValidCoordinate(lat, lng)) {
        throw new Error("Latitude or longitude is out of range.");
      }
      return { latitude: Number(lat), longitude: Number(lng) };
    }
    const districtName = String(district || "").trim();
    if (!districtName) {
      throw new Error("Provide farm coordinates or a district name.");
    }
    const url = new URL(OPEN_METEO_GEOCODING_URL);
    url.search = new URLSearchParams({
      name: districtName,
      count: "1",
      language: "en",
      countryCode: "IN",
      format: "json",
    }).toString();
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error("Unable to resolve the saved farm district.");
    }
    const data = await response.json();
    const place = data.results?.[0];
    if (!place || !isValidCoordinate(place.latitude, place.longitude)) {
      throw new Error("No weather location was found for that district.");
    }
    return {
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
    };
  }

  async function getWeatherGuard({ lat, lng, district, crop }) {
    const coordinates = await resolveCoordinates({ lat, lng, district });
    const url = new URL(OPEN_METEO_URL);
    url.search = new URLSearchParams({
      latitude: String(coordinates.latitude),
      longitude: String(coordinates.longitude),
      hourly:
        "precipitation,precipitation_probability,relative_humidity_2m,temperature_2m",
      current: "temperature_2m",
      forecast_days: "2",
      timezone: "auto",
    }).toString();
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      throw new Error("Weather forecast provider is unavailable.");
    }
    const forecast = await response.json();
    const times = forecast.hourly?.time;
    if (
      !Array.isArray(times) ||
      !Array.isArray(forecast.hourly?.precipitation) ||
      !Array.isArray(forecast.hourly?.precipitation_probability) ||
      !Array.isArray(forecast.hourly?.relative_humidity_2m) ||
      !Array.isArray(forecast.hourly?.temperature_2m) ||
      [
        forecast.hourly.precipitation,
        forecast.hourly.precipitation_probability,
        forecast.hourly.relative_humidity_2m,
        forecast.hourly.temperature_2m,
      ].some((values) => values.length < times.length)
    ) {
      throw new Error("Weather forecast response is incomplete.");
    }
    const currentHour =
      typeof forecast.current?.time === "string"
        ? forecast.current.time.slice(0, 13)
        : new Date().toISOString().slice(0, 13);
    const firstFutureIndex = Math.max(
      0,
      times.findIndex((time) => String(time).slice(0, 13) >= currentHour)
    );
    const hourly = times.slice(firstFutureIndex).map((time, index) => {
      const sourceIndex = firstFutureIndex + index;
      return {
        time,
        precipitation: forecast.hourly.precipitation[sourceIndex],
        precipitationProbability:
          forecast.hourly.precipitation_probability[sourceIndex],
        relativeHumidity:
          forecast.hourly.relative_humidity_2m[sourceIndex],
        temperature: forecast.hourly.temperature_2m[sourceIndex],
      };
    });
    return {
      success: true,
      location: coordinates,
      crop: String(crop || ""),
      ...evaluateWeatherAlerts(hourly, crop),
      generatedAt: new Date().toISOString(),
    };
  }

  return { getWeatherGuard, resolveCoordinates };
}

module.exports = {
  OPEN_METEO_GEOCODING_URL,
  OPEN_METEO_URL,
  createWeatherAlertService,
  evaluateWeatherAlerts,
  isValidCoordinate,
};
