const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");
const multer = require("multer");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");
const cropData = require("./cropData");
const { createFertilizerGuide } = require("./fertilizerEngine");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// ======================================================
// OPENAI CLIENT
// ======================================================

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "not-configured",
});

const execFileAsync =
  promisify(execFile);

// ======================================================
// AYVAM OWN ML MODEL PATHS
// ======================================================

const AYVAM_ML_DIR =
  path.resolve(
    __dirname,
    "..",
    "ml-model"
  );

const RICE_PYTHON =
  process.env.PYTHON_PATH ||
  (process.platform === "win32"
    ? path.join(AYVAM_ML_DIR, "venv", "Scripts", "python.exe")
    : (fs.existsSync(path.join(AYVAM_ML_DIR, "venv", "bin", "python"))
        ? path.join(AYVAM_ML_DIR, "venv", "bin", "python")
        : "python3"));

const RICE_PREDICT_SCRIPT =
  path.join(
    AYVAM_ML_DIR,
    "inference",
    "predict_rice.py"
  );

// ======================================================
// MIDDLEWARE & SECURITY
// ======================================================

app.disable("x-powered-by");

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

const isProductionEnv = process.env.NODE_ENV === "production";

const envAllowedOrigins = String(process.env.CORS_ORIGINS || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5174",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
  "capacitor://localhost",
  "http://localhost",
  "https://localhost",
  ...envAllowedOrigins,
]);

function isPrivateLanOrigin(origin) {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === "10.0.2.2") return true;
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    const match172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
    if (match172) {
      const second = Number(match172[1]);
      return second >= 16 && second <= 31;
    }
    return false;
  } catch {
    return false;
  }
}

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    if (!isProductionEnv && isPrivateLanOrigin(origin)) {
      return callback(null, true);
    }
    const corsError = new Error("Origin not allowed by CORS");
    corsError.status = 403;
    return callback(corsError);
  },
  credentials: true,
}));
app.use(express.json());

// ======================================================
// IN-MEMORY RATE LIMITER FOR EXPENSIVE AI / ML ROUTES
// ======================================================

function createRateLimiter({ windowMs, max, message }) {
  const buckets = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, windowMs);

  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    const clientIp =
      req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const existing = buckets.get(clientIp);

    if (!existing || existing.resetAt <= now) {
      buckets.set(clientIp, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (existing.count >= max) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((existing.resetAt - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        code: "RATE_LIMITED",
        message,
      });
    }

    existing.count += 1;
    return next();
  };
}

const diseaseDetectionRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message:
    "Too many disease detection requests. Please wait a minute before uploading another image.",
});

const aiEndpointRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message:
    "Too many AI requests from this device. Please wait a moment and try again.",
});

// AYVAM AI farmer authentication routes
require("./authRoutes")(app);

// ======================================================
// LANGUAGE DATABASE
// ======================================================

const languageNames = {
  en: "English",
  as: "Assamese",
  bn: "Bengali",
  brx: "Bodo",
  doi: "Dogri",
  gu: "Gujarati",
  hi: "Hindi",
  kn: "Kannada",
  ks: "Kashmiri",
  kok: "Konkani",
  mai: "Maithili",
  ml: "Malayalam",
  mni: "Manipuri",
  mr: "Marathi",
  ne: "Nepali",
  or: "Odia",
  pa: "Punjabi",
  sa: "Sanskrit",
  sat: "Santali",
  sd: "Sindhi",
  ta: "Tamil",
  te: "Telugu",
  ur: "Urdu",
};

// ======================================================
// UTILITY
// ======================================================

function normalizeText(value) {
  if (!value) return "";

  return String(value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

// ======================================================
// WEATHER SERVICE - OPEN-METEO
// ======================================================

async function getWeatherForCoordinates(latitude, longitude) {
  if (
    latitude === null ||
    latitude === undefined ||
    longitude === null ||
    longitude === undefined
  ) {
    return null;
  }

  const lat = Number(latitude);
  const lon = Number(longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon)
  ) {
    return null;
  }

  const weatherUrl =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${lat}` +
    `&longitude=${lon}` +
    "&current=temperature_2m,relative_humidity_2m,precipitation,rain,weather_code,wind_speed_10m" +
    "&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,rain,weather_code,wind_speed_10m" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max" +
    "&forecast_days=7" +
    "&timezone=auto";

  const response = await fetch(weatherUrl);

  if (!response.ok) {
    throw new Error(
      `Weather API returned ${response.status}`
    );
  }

  const weatherData =
    await response.json();

  return {
    source: "Open-Meteo",

    location: {
      latitude: lat,
      longitude: lon,
    },

    current:
      weatherData.current || null,

    hourly:
      weatherData.hourly || null,

    daily:
      weatherData.daily || null,

    timezone:
      weatherData.timezone || null,
  };
}

// ======================================================
// CROP HELPERS
// ======================================================

function findCropByName(cropName) {
  if (!cropName) return null;

  const query =
    normalizeText(cropName);

  return (
    cropData.find((crop) => {
      const name =
        normalizeText(crop.name);

      const id =
        normalizeText(crop.id);

      const scientificName =
        normalizeText(
          crop.scientificName
        );

      return (
        name === query ||
        id === query ||
        scientificName === query
      );
    }) || null
  );
}

function findRelevantCrops(message) {
  const query =
    normalizeText(message);

  if (!query) {
    return [];
  }

  return cropData
    .filter((crop) => {
      const name =
        normalizeText(crop.name);

      const id =
        normalizeText(crop.id);

      return (
        query.includes(name) ||
        query.includes(id)
      );
    })
    .slice(0, 10);
}

// ======================================================
// FARM / CROP CONTEXT DETECTION
// ======================================================

function detectFarmAndCrop(
  message,
  farmContext
) {
  const farms =
    Array.isArray(farmContext)
      ? farmContext
      : [];

  const normalizedMessage =
    normalizeText(message);

  if (farms.length === 0) {
    return {
      selectedFarm: null,
      selectedCrop: null,
      reason: "no-farms",
      needsFarmClarification: false,
    };
  }

  // ----------------------------------------------------
  // FARM NAME MATCH
  // ----------------------------------------------------

  const farmNameMatch =
    farms.find((farm) => {
      const farmName =
        normalizeText(
          farm.name
        );

      return (
        farmName &&
        normalizedMessage.includes(
          farmName
        )
      );
    });

  if (farmNameMatch) {
    return {
      selectedFarm:
        farmNameMatch,

      selectedCrop:
        findCropByName(
          farmNameMatch.crop
        ),

      reason:
        "farm-name-match",

      needsFarmClarification:
        false,
    };
  }

  // ----------------------------------------------------
  // CROP MATCH
  // ----------------------------------------------------

  const cropMatches =
    farms.filter((farm) => {
      const farmCrop =
        normalizeText(
          farm.crop
        );

      return (
        farmCrop &&
        normalizedMessage.includes(
          farmCrop
        )
      );
    });

  if (cropMatches.length === 1) {
    return {
      selectedFarm:
        cropMatches[0],

      selectedCrop:
        findCropByName(
          cropMatches[0].crop
        ),

      reason:
        "crop-match",

      needsFarmClarification:
        false,
    };
  }

  // ----------------------------------------------------
  // SINGLE FARM
  // ----------------------------------------------------

  if (farms.length === 1) {
    return {
      selectedFarm:
        farms[0],

      selectedCrop:
        findCropByName(
          farms[0].crop
        ),

      reason:
        "single-farm",

      needsFarmClarification:
        false,
    };
  }

  // ----------------------------------------------------
  // MULTIPLE FARMS
  // ----------------------------------------------------

  return {
    selectedFarm: null,
    selectedCrop: null,

    reason:
      "multiple-farms-ambiguous",

    needsFarmClarification:
      true,
  };
}

// ======================================================
// JSON EXTRACTION
// ======================================================

function extractJsonFromText(text) {
  if (!text) {
    return null;
  }

  let cleaned =
    String(text).trim();

  cleaned = cleaned
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const firstBrace =
      cleaned.indexOf("{");

    const lastBrace =
      cleaned.lastIndexOf("}");

    if (
      firstBrace !== -1 &&
      lastBrace !== -1 &&
      lastBrace > firstBrace
    ) {
      const possibleJson =
        cleaned.substring(
          firstBrace,
          lastBrace + 1
        );

      try {
        return JSON.parse(
          possibleJson
        );
      } catch (jsonError) {
        return null;
      }
    }

    return null;
  }
}

// ======================================================
// ROOT / HEALTH CHECK
// ======================================================

app.get("/", (req, res) => {
  res.json({
    success: true,

    message:
      "AYVAM AI Backend is running!",

    cropDatabase: {
      totalCrops:
        cropData.length,
    },

    features: {
      farmAwareAI: true,
      cropDatabase: true,
      multiFarmSupport: true,
      multilingualAI: true,
      weatherIntelligence: true,
      sevenDayForecast: true,
      fertilizerGuide: true,
      smartAlerts: true,
      dailyFarmReport: true,
      diseaseDetection: true,
      cropRecommendation: true,
    },
  });
});

// ======================================================
// WEATHER API
// ======================================================

app.get(
  "/api/weather",
  async (req, res) => {
    try {
      const {
        latitude,
        longitude,
      } = req.query;

      if (
        latitude === undefined ||
        longitude === undefined
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Latitude and longitude are required.",
        });
      }

      const weather =
        await getWeatherForCoordinates(
          latitude,
          longitude
        );

      if (!weather) {
        return res.status(400).json({
          success: false,
          message:
            "Latitude and longitude must be valid numbers.",
        });
      }

      res.json({
        success: true,
        ...weather,
      });
    } catch (error) {
      console.error(
        "Weather API Error:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to fetch weather information.",
      });
    }
  }
);

// ======================================================
// CROP DATABASE API
// ======================================================

app.get(
  "/api/crops",
  (req, res) => {
    res.json({
      success: true,
      totalCrops:
        cropData.length,
      crops: cropData,
    });
  }
);

// ======================================================
// CROP SEARCH API
// ======================================================

app.get(
  "/api/crops/search",
  (req, res) => {
    try {
      const query =
        normalizeText(
          req.query.q
        );

      if (!query) {
        return res.status(400).json({
          success: false,
          message:
            "Please provide a crop search query.",
        });
      }

      const results =
        cropData.filter((crop) => {
          const name =
            normalizeText(
              crop.name
            );

          const scientificName =
            normalizeText(
              crop.scientificName
            );

          const id =
            normalizeText(
              crop.id
            );

          return (
            name.includes(query) ||
            scientificName.includes(query) ||
            id.includes(query)
          );
        });

      res.json({
        success: true,
        query,
        count: results.length,
        crops: results,
      });
    } catch (error) {
      console.error(
        "Crop search error:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Crop search failed.",
      });
    }
  }
);

// ======================================================
// CROP RECOMMENDATION HELPERS
// ======================================================

function normalizeCropText(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function parseCropRange(value) {
  const match = String(value || "").match(
    /(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)/
  );

  if (!match) {
    return { min: null, max: null };
  }

  return {
    min: Number(match[1]),
    max: Number(match[2]),
  };
}

function getCropWeatherValues(weather) {
  const current = weather?.current || {};
  const daily = weather?.daily || {};

  const temperature = Number(current.temperature_2m);

  let rain = Number(current.rain);
  if (!Number.isFinite(rain)) {
    rain = Number(current.precipitation);
  }

  const rainProbability = Number(
    daily.precipitation_probability_max?.[0]
  );

  return {
    temperature: Number.isFinite(temperature)
      ? temperature
      : null,
    rain: Number.isFinite(rain) ? rain : null,
    rainProbability: Number.isFinite(rainProbability)
      ? rainProbability
      : null,
  };
}

function classifyWaterRequirement(value) {
  const requirement = normalizeCropText(value);

  if (
    requirement.includes("very high") ||
    requirement.includes("high") ||
    requirement.includes("frequent") ||
    requirement.includes("adequate soil moisture")
  ) {
    return "high";
  }

  if (
    requirement.includes("moderate") ||
    requirement.includes("medium") ||
    requirement.includes("moderate water")
  ) {
    return "moderate";
  }

  if (
    requirement.includes("low") ||
    requirement.includes("rainfed") ||
    requirement.includes("drought") ||
    requirement.includes("water efficient")
  ) {
    return "low";
  }

  return "unknown";
}

function calculateCropSuitability({
  crop,
  farm,
  weather,
  soilN,
  soilP,
  soilK,
  season,
  waterAvailability,
  preferredCategory,
}) {
  /*
   * AYVAM AI weighted crop scoring model.
   *
   * Main factors:
   * Region             15
   * Season             20
   * Temperature        15
   * Current weather    10
   * Water availability 15
   * Soil compatibility 10
   * Irrigation          5
   * Category            5
   *
   * The model is intentionally conservative. Missing information receives
   * a neutral/partial score rather than an invented match.
   *
   * A separate water-stress adjustment is applied when the farmer selects
   * "Unavailable" so high-water-demand crops cannot receive the same score
   * as lower-water crops merely because all the other inputs happen to match.
   */

  let score = 0;
  const reasons = [];
  const scoreBreakdown = {};

  const weatherValues = getCropWeatherValues(weather);
  const waterClass = classifyWaterRequirement(crop?.waterRequirement);

  const farmLocation = [
    farm?.state,
    farm?.district,
    farm?.mandal,
    farm?.village,
    farm?.location,
  ]
    .filter(Boolean)
    .map(normalizeCropText)
    .join(" ");

  const cropRegions = Array.isArray(crop.regions)
    ? crop.regions.map(normalizeCropText)
    : [];

  const cropSeasons = Array.isArray(crop.seasons)
    ? crop.seasons.map(normalizeCropText)
    : [];

  const selectedSeason = normalizeCropText(season);
  const selectedCategory = normalizeCropText(preferredCategory);
  const water = normalizeCropText(waterAvailability);

  const isAvailable =
    water === "available" ||
    water.includes("assured") ||
    water.includes("adequate");

  const isLimited =
    water === "limited" ||
    water.includes("limited");

  const isRainfed =
    water === "rainfed" ||
    water.includes("rain fed");

  const isUnavailable =
    water === "unavailable" ||
    water.includes("no water") ||
    water.includes("not available");

  // ============================================================
  // 1. REGION COMPATIBILITY — 15 POINTS
  // ============================================================

  let regionScore = 0;

  if (farmLocation && cropRegions.length > 0) {
    const exactOrPartialRegionMatch = cropRegions.some(
      (region) =>
        region &&
        (farmLocation.includes(region) ||
          region.includes(farmLocation))
    );

    const stateMatch =
      farm?.state &&
      cropRegions.some((region) =>
        region.includes(normalizeCropText(farm.state))
      );

    if (exactOrPartialRegionMatch) {
      regionScore = 15;
      reasons.push("The crop is listed for the farm's region.");
    } else if (stateMatch) {
      regionScore = 12;
      reasons.push(
        "The crop is listed for the farm's state, although the exact local area is not specified."
      );
    } else {
      regionScore = 2;
      reasons.push(
        "The crop has limited regional information for this farm location."
      );
    }
  } else {
    regionScore = 7;
    reasons.push(
      "Regional compatibility data is incomplete, so a neutral regional score was used."
    );
  }

  score += regionScore;
  scoreBreakdown.region = regionScore;

  // ============================================================
  // 2. SEASON COMPATIBILITY — 20 POINTS
  // ============================================================

  let seasonScore = 0;

  if (
    selectedSeason &&
    selectedSeason !== "any" &&
    cropSeasons.includes(selectedSeason)
  ) {
    seasonScore = 20;
    reasons.push("The crop matches the selected season.");
  } else if (!selectedSeason || selectedSeason === "any") {
    seasonScore = 10;
    reasons.push("No specific season was selected.");
  } else if (cropSeasons.length === 0) {
    seasonScore = 10;
    reasons.push(
      "Season information is unavailable for this crop."
    );
  } else {
    seasonScore = 3;
    reasons.push(
      "The crop does not list the selected season as one of its primary seasons."
    );
  }

  score += seasonScore;
  scoreBreakdown.season = seasonScore;

  // ============================================================
  // 3. TEMPERATURE COMPATIBILITY — 15 POINTS
  // ============================================================

  let temperatureScore = 0;

  if (weatherValues.temperature !== null) {
    const range = parseCropRange(crop.temperature);

    if (range.min !== null && range.max !== null) {
      const temperature = Number(weatherValues.temperature);

      if (
        temperature >= range.min &&
        temperature <= range.max
      ) {
        temperatureScore = 15;
        reasons.push(
          "Current temperature is within the crop's preferred range."
        );
      } else {
        const distance =
          temperature < range.min
            ? range.min - temperature
            : temperature - range.max;

        if (distance <= 3) {
          temperatureScore = 8;
          reasons.push(
            "Current temperature is close to the crop's preferred range."
          );
        } else if (distance <= 7) {
          temperatureScore = 4;
          reasons.push(
            "Current temperature is somewhat outside the crop's preferred range."
          );
        } else {
          temperatureScore = 0;
          reasons.push(
            "Current temperature is substantially outside the crop's preferred range."
          );
        }
      }
    } else {
      temperatureScore = 8;
      reasons.push(
        "Temperature range information is incomplete for this crop."
      );
    }
  } else {
    temperatureScore = 8;
    reasons.push(
      "Current temperature information was unavailable, so a neutral temperature score was used."
    );
  }

  score += temperatureScore;
  scoreBreakdown.temperature = temperatureScore;

  // ============================================================
  // 4. CURRENT WEATHER / RAIN SUPPORT — 10 POINTS
  // ============================================================

  const rainProbability =
    weatherValues.rainProbability !== null
      ? Number(weatherValues.rainProbability)
      : null;

  let weatherScore = 0;

  const requiresHighWater =
    waterClass === "high";

  const requiresModerateWater =
    waterClass === "moderate";

  const requiresLowWater =
    waterClass === "low";

  if (
    rainProbability !== null &&
    Number.isFinite(rainProbability)
  ) {
    if (requiresHighWater) {
      if (rainProbability >= 70) {
        weatherScore = 10;
      } else if (rainProbability >= 40) {
        weatherScore = 7;
      } else {
        weatherScore = 4;
      }
    } else if (requiresModerateWater) {
      if (rainProbability >= 70) {
        weatherScore = 8;
      } else if (rainProbability >= 40) {
        weatherScore = 7;
      } else {
        weatherScore = 5;
      }
    } else if (requiresLowWater) {
      if (rainProbability >= 80) {
        weatherScore = 6;
      } else if (rainProbability >= 40) {
        weatherScore = 8;
      } else {
        weatherScore = 9;
      }
    } else {
      weatherScore = 7;
    }

    reasons.push(
      `Today's rain probability is ${Math.round(rainProbability)}%.`
    );
  } else {
    weatherScore = 7;
    reasons.push(
      "Rain probability information was unavailable, so a neutral weather-support score was used."
    );
  }

  score += weatherScore;
  scoreBreakdown.weather = weatherScore;

  // ============================================================
  // 5. WATER AVAILABILITY — 15 POINTS
  // ============================================================

  let waterScore = 7;

  if (isAvailable) {
    if (waterClass === "high") {
      waterScore = 15;
    } else if (waterClass === "moderate") {
      waterScore = 14;
    } else if (waterClass === "low") {
      waterScore = 12;
    } else {
      waterScore = 13;
    }

    reasons.push(
      "Water availability is adequate for crop management."
    );
  } else if (isLimited) {
    if (waterClass === "high") {
      waterScore = 4;
      reasons.push(
        "Limited water availability is a significant constraint for this high-water-demand crop."
      );
    } else if (waterClass === "moderate") {
      waterScore = 7;
      reasons.push(
        "Limited water availability requires careful irrigation planning for this crop."
      );
    } else if (waterClass === "low") {
      waterScore = 13;
      reasons.push(
        "Lower water requirements make this crop more compatible with limited water availability."
      );
    } else {
      waterScore = 7;
      reasons.push(
        "Limited water availability should be considered when planning this crop."
      );
    }
  } else if (isRainfed) {
    if (waterClass === "high") {
      waterScore = 5;
    } else if (waterClass === "moderate") {
      waterScore = 9;
    } else if (waterClass === "low") {
      waterScore = 14;
    } else {
      waterScore = 9;
    }

    reasons.push(
      "Rainfed conditions were considered in the crop suitability calculation."
    );
  } else if (isUnavailable) {
    /*
     * Important improvement:
     * completely unavailable irrigation water is treated as a hard
     * constraint. The score is intentionally separated by crop water
     * requirement so High, Moderate and Low water crops do not collapse
     * to the same result.
     */
    if (waterClass === "high") {
      waterScore = 0;
      reasons.push(
        "Completely unavailable water is a major limitation for this high-water-demand crop."
      );
    } else if (waterClass === "moderate") {
      waterScore = 2;
      reasons.push(
        "Completely unavailable water is a major limitation for this moderate-water-demand crop."
      );
    } else if (waterClass === "low") {
      waterScore = 7;
      reasons.push(
        "This crop has lower water requirements, but completely unavailable water remains a serious limitation."
      );
    } else {
      waterScore = 2;
      reasons.push(
        "Water availability is a major planning constraint for this crop."
      );
    }
  } else {
    const waterMatches =
      (water.includes("high") && waterClass === "high") ||
      (water.includes("moderate") && waterClass === "moderate") ||
      (water.includes("medium") && waterClass === "moderate") ||
      (water.includes("low") && waterClass === "low");

    if (waterMatches) {
      waterScore = 10;
      reasons.push(
        "Water availability matches the crop requirement."
      );
    } else {
      waterScore = 7;
    }
  }

  score += waterScore;
  scoreBreakdown.waterAvailability = waterScore;

  // ============================================================
  // 5A. WATER-STRESS ADJUSTMENT
  // ============================================================

  /*
   * This small constraint adjustment is only used for Limited,
   * Rainfed and Unavailable conditions. It prevents a crop from
   * receiving an artificially high overall score when water is the
   * farmer's stated limiting resource.
   */
  let waterStressAdjustment = 0;

  if (isUnavailable) {
    if (waterClass === "high") {
      waterStressAdjustment = -8;
    } else if (waterClass === "moderate") {
      waterStressAdjustment = -3;
    } else if (waterClass === "low") {
      waterStressAdjustment = 0;
    } else {
      waterStressAdjustment = -3;
    }
  } else if (isLimited) {
    if (waterClass === "high") {
      waterStressAdjustment = -4;
    } else if (waterClass === "moderate") {
      waterStressAdjustment = -1;
    } else if (waterClass === "low") {
      waterStressAdjustment = 0;
    }
  } else if (isRainfed) {
    if (waterClass === "high") {
      waterStressAdjustment = -2;
    } else if (waterClass === "low") {
      waterStressAdjustment = 0;
    }
  }

  score += waterStressAdjustment;
  scoreBreakdown.waterStressAdjustment = waterStressAdjustment;

  // ============================================================
  // 6. SOIL COMPATIBILITY — 10 POINTS
  // ============================================================

  const farmSoil = normalizeCropText(
    farm?.soilType ||
      farm?.soil ||
      farm?.soilTypeName ||
      farm?.soilTexture
  );

  const suitableSoils = Array.isArray(crop.suitableSoil)
    ? crop.suitableSoil.map(normalizeCropText)
    : [];

  let soilScore = 5;

  if (farmSoil && suitableSoils.length > 0) {
    const soilMatch = suitableSoils.some(
      (soil) =>
        soil &&
        (farmSoil.includes(soil) ||
          soil.includes(farmSoil))
    );

    if (soilMatch) {
      soilScore = 10;
      reasons.push(
        "The available farm soil information matches the crop's suitable soil types."
      );
    } else {
      soilScore = 3;
      reasons.push(
        "The available farm soil information does not directly match the crop's listed suitable soils."
      );
    }
  } else {
    soilScore = 5;
    reasons.push(
      "Farm soil type was not specified, so a neutral soil score was used."
    );
  }

  score += soilScore;
  scoreBreakdown.soil = soilScore;

  // ============================================================
  // 7. IRRIGATION COMPATIBILITY — 5 POINTS
  // ============================================================

  const farmIrrigation = normalizeCropText(
    farm?.irrigation
  );
  const cropIrrigation = normalizeCropText(
    crop.irrigation
  );

  let irrigationScore = 3;

  if (farmIrrigation && cropIrrigation) {
    const irrigationCompatible =
      (farmIrrigation.includes("borewell") &&
        (cropIrrigation.includes("irrigation") ||
          cropIrrigation.includes("supplemental"))) ||
      (farmIrrigation.includes("canal") &&
        cropIrrigation.includes("irrigation")) ||
      (farmIrrigation.includes("drip") &&
        cropIrrigation.includes("irrigation")) ||
      (farmIrrigation.includes("sprinkler") &&
        cropIrrigation.includes("irrigation")) ||
      cropIrrigation.includes(farmIrrigation);

    if (irrigationCompatible) {
      irrigationScore = 5;
      reasons.push(
        "The farm irrigation method is compatible with the crop's irrigation information."
      );
    } else {
      irrigationScore = 3;
      reasons.push(
        "The crop can be considered, but its listed irrigation approach differs from the farm's irrigation information."
      );
    }
  }

  score += irrigationScore;
  scoreBreakdown.irrigation = irrigationScore;

  // ============================================================
  // 8. PREFERRED CATEGORY — 5 POINTS
  // ============================================================

  let categoryScore = 3;

  if (
    selectedCategory &&
    selectedCategory !== "any"
  ) {
    if (
      normalizeCropText(crop.category) ===
      selectedCategory
    ) {
      categoryScore = 5;
      reasons.push(
        "The crop matches the selected crop category."
      );
    } else {
      categoryScore = 1;
      reasons.push(
        "The crop does not match the selected crop category."
      );
    }
  }

  score += categoryScore;
  scoreBreakdown.category = categoryScore;

  // ============================================================
  // NPK — EXPLANATORY ONLY
  // ============================================================

  const hasNPK =
    soilN !== undefined &&
    soilN !== null &&
    soilN !== "" &&
    soilP !== undefined &&
    soilP !== null &&
    soilP !== "" &&
    soilK !== undefined &&
    soilK !== null &&
    soilK !== "";

  if (hasNPK) {
    reasons.push(
      "Soil NPK information was supplied for farm planning."
    );
  }

  // ============================================================
  // FINAL SCORE
  // ============================================================

  score = Math.max(
    0,
    Math.min(100, Math.round(score))
  );

  const waterImpact =
    isUnavailable
      ? waterClass === "high"
        ? "Critical water constraint"
        : waterClass === "moderate"
          ? "Major water constraint"
          : waterClass === "low"
            ? "Lower-water crop, but irrigation is unavailable"
            : "Major water constraint"
      : isLimited
        ? waterClass === "high"
          ? "High water demand under limited supply"
          : waterClass === "moderate"
            ? "Moderate water demand under limited supply"
            : "Lower water demand under limited supply"
        : isRainfed
          ? "Rainfed condition considered"
          : isAvailable
            ? "Water supply is adequate"
            : "Water condition not fully specified";

  return {
    score,
    reasons,
    weatherValues,
    waterClass,
    waterImpact,
    scoreBreakdown,
  };
}

function buildLocalCropRecommendation({
  farm,
  weather,
  soilN,
  soilP,
  soilK,
  season,
  waterAvailability,
  preferredCategory,
}) {
  const selectedCategory = normalizeCropText(preferredCategory);

  const candidates = cropData
    .filter((crop) => {
      if (!selectedCategory || selectedCategory === "any") {
        return true;
      }

      return normalizeCropText(crop.category) === selectedCategory;
    })
    .map((crop) => {
      const evaluation = calculateCropSuitability({
        crop,
        farm,
        weather,
        soilN,
        soilP,
        soilK,
        season,
        waterAvailability,
        preferredCategory,
      });

      return {
        crop,
        ...evaluation,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const recommendations = candidates.map((item, index) => {
    const crop = item.crop;
    const w = item.weatherValues;

    const weatherFit =
      w.temperature !== null
        ? `Current temperature: ${w.temperature}°C. ${
            w.rainProbability !== null
              ? `Rain probability today: ${w.rainProbability}%.`
              : "Rain probability is not available."
          }`
        : "Current weather temperature is not available.";

    return {
      rank: index + 1,
      cropName: crop.name,
      scientificName: crop.scientificName,
      suitabilityScore: item.score,
      waterRequirementClass: item.waterClass,
      waterImpact: item.waterImpact,
      scoreBreakdown: item.scoreBreakdown,
      reason:
        item.reasons.length > 0
          ? item.reasons.slice(0, 5).join(" ")
          : "This crop matches the available crop database information.",
      soilFit: Array.isArray(crop.suitableSoil)
        ? `Suitable soils: ${crop.suitableSoil.join(", ")}.`
        : "Soil suitability information is not available.",
      weatherFit,
      waterFit:
        crop.waterRequirement ||
        "Water requirement information is not available.",
      seasonFit: Array.isArray(crop.seasons)
        ? `Suitable seasons: ${crop.seasons.join(", ")}.`
        : "Season information is not available.",
      duration:
        crop.growthDuration || "Not specified",
      irrigation:
        crop.irrigation ||
        "Follow crop-specific irrigation requirements.",
      mainRisks: [
        ...(Array.isArray(crop.majorDiseases)
          ? crop.majorDiseases.slice(0, 3)
          : []),
        ...(Array.isArray(crop.majorPests)
          ? crop.majorPests.slice(0, 2)
          : []),
      ],
      nextSteps: [
        item.waterClass === "high" &&
        waterAvailability &&
        normalizeCropText(waterAvailability) === "unavailable"
          ? "Water is unavailable: do not select a high-water-demand crop without a reliable irrigation or rainfall plan."
          : "Check soil condition and soil test results before planting.",
        item.waterClass === "low" &&
        waterAvailability &&
        normalizeCropText(waterAvailability) === "unavailable"
          ? "If water remains unavailable, verify that the crop can be established under the expected rainfall and local agronomic conditions."
          : "Use the local weather forecast when planning irrigation and field operations.",
        "Follow locally recommended crop management practices.",
      ],
    };
  });

  const hasNPK =
    soilN !== undefined && soilN !== null && soilN !== "" &&
    soilP !== undefined && soilP !== null && soilP !== "" &&
    soilK !== undefined && soilK !== null && soilK !== "";

  return {
    recommendations,
    overallAdvice:
      recommendations.length > 0
        ? `Based on the available farm, season, weather, water availability and crop-database information, ${recommendations[0].cropName} has the highest calculated suitability score among the evaluated crops.`
        : "No crops were available for the selected category.",
    scoringModel:
      "Weighted crop suitability model with explicit water-stress handling.",
    soilTestingAdvice: hasNPK
      ? "NPK information was provided. Final crop selection should also consider soil type, crop history and local agricultural guidance."
      : "Soil NPK values were not provided. Soil testing is recommended before making a final crop selection.",
    weatherAdvice: weather
      ? "Current weather information was available and was considered in the suitability calculation."
      : "Weather information was unavailable. Check the local forecast before final planting decisions.",
    importantNote:
      "This is an agricultural decision-support recommendation based on the AYVAM AI crop database and supplied farm information. It should be combined with local agricultural guidance before final planting decisions.",
  };
}

// ======================================================
// CROP RECOMMENDATION API
// ======================================================

app.post(
  "/api/crop-recommendation",
  async (req, res) => {
    try {
      const {
        farm,
        soilN,
        soilP,
        soilK,
        season,
        waterAvailability,
        preferredCategory,
        language = "en",
      } = req.body || {};

      if (!farm) {
        return res.status(400).json({
          success: false,
          message: "Farm information is required.",
        });
      }

      let weather = null;

      if (
        farm.latitude !== null &&
        farm.latitude !== undefined &&
        farm.longitude !== null &&
        farm.longitude !== undefined
      ) {
        try {
          weather = await getWeatherForCoordinates(
            farm.latitude,
            farm.longitude
          );
        } catch (weatherError) {
          console.error(
            "Crop recommendation weather error:",
            weatherError
          );
        }
      }

      const result = buildLocalCropRecommendation({
        farm,
        weather,
        soilN,
        soilP,
        soilK,
        season,
        waterAvailability,
        preferredCategory,
      });

      return res.json({
        success: true,
        recommendations: result.recommendations,
        overallAdvice: result.overallAdvice,
        soilTestingAdvice: result.soilTestingAdvice,
        weatherAdvice: result.weatherAdvice,
        importantNote: result.importantNote,
        scoringModel: result.scoringModel,
        farm,
        weather,
        language,
        generatedAt: new Date().toISOString(),
        source: "AYVAM AI Crop Intelligence",
      });
    } catch (error) {
      console.error("Crop Recommendation Error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to generate crop recommendations.",
      });
    }
  }
);

// ======================================================
// FERTILIZER GUIDE HELPERS
// ======================================================

function buildFertilizerInstructions({
  crop,
  growthStage,
  soilN,
  soilP,
  soilK,
  farmArea,
  irrigation,
  preference,
  farmContext,
  weatherContext,
  language,
}) {
  const languageName =
    languageNames[language] ||
    "English";

  return `
You are AYVAM AI, an agricultural advisory assistant.

Generate a practical fertilizer guide for a farmer.

IMPORTANT:

- Respond in ${languageName}.
- Do not invent laboratory soil results.
- If NPK values are missing, clearly say that soil testing is recommended.
- Do not provide unsafe pesticide mixtures.
- Do not invent chemical fertilizer doses when insufficient information is available.
- Fertilizer recommendations must be treated as general guidance.
- Encourage following the fertilizer product label and local agricultural recommendations.
- Consider weather and irrigation before recommending application.
- Include BOTH organic and inorganic options when preference is "both".
- If preference is "organic", focus on organic options.
- If preference is "inorganic", focus on inorganic options.
- Include fertilization precautions.
- Consider crop growth stage.
- Consider farm area when relevant.
- Avoid recommending fertilizer immediately before heavy rainfall.
- Avoid excessive nitrogen recommendations.
- Explain that exact fertilizer quantity should ideally be based on soil test, crop stage, variety, and local recommendation.

Return ONLY valid JSON:

{
  "overallRecommendation": "string",
  "organicFertilizers": [
    {
      "name": "string",
      "purpose": "string",
      "usageGuidance": "string"
    }
  ],
  "inorganicFertilizers": [
    {
      "name": "string",
      "purpose": "string",
      "usageGuidance": "string"
    }
  ],
  "soilNpkAnalysis": {
    "nitrogen": "string",
    "phosphorus": "string",
    "potassium": "string",
    "soilTestingAdvice": "string"
  },
  "fertilizationPrecautions": [
    "string"
  ],
  "weatherConsiderations": [
    "string"
  ],
  "irrigationConsiderations": [
    "string"
  ],
  "importantNote": "string"
}

Crop:
${JSON.stringify(
  crop || null,
  null,
  2
)}

Growth stage:
${growthStage || "Not provided"}

Soil Nitrogen:
${soilN || "Not provided"}

Soil Phosphorus:
${soilP || "Not provided"}

Soil Potassium:
${soilK || "Not provided"}

Farm area:
${farmArea || "Not provided"}

Irrigation:
${irrigation || "Not provided"}

Fertilizer preference:
${preference || "both"}

Farm context:
${JSON.stringify(
  farmContext || null,
  null,
  2
)}

Weather context:
${JSON.stringify(
  weatherContext || null,
  null,
  2
)}
`;
}

// ======================================================
// FERTILIZER GUIDE API
// ======================================================

app.post("/api/fertilizer-guide", async (req, res) => {
  try {
    const {
      crop, growthStage, soilN, soilP, soilK, farmArea,
      irrigation, preference, farmContext, weatherContext,
      language = "en",
    } = req.body || {};

    if (!crop) {
      return res.status(400).json({
        success: false,
        message: "Crop information is required.",
      });
    }

    const cropInfo = typeof crop === "string" ? findCropByName(crop) : crop;

    if (!cropInfo) {
      return res.status(400).json({
        success: false,
        message: "The selected crop was not found in the crop database.",
      });
    }

    const result = createFertilizerGuide({
      crop: cropInfo,
      growthStage, soilN, soilP, soilK, farmArea,
      irrigation, preference, farmContext, weatherContext, language,
    });

    return res.json({
      success: true,
      result,
      language,
      crop: cropInfo,
      source: "local-rule-engine",
    });
  } catch (error) {
    console.error("Fertilizer Guide Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to generate fertilizer guidance.",
    });
  }
});
// ======================================================
// DISEASE DETECTION
// ======================================================

const diseaseUpload =
  multer({
    storage:
      multer.memoryStorage(),

    limits: {
      fileSize:
        10 * 1024 * 1024,
    },

    fileFilter:
      (req, file, callback) => {
        const allowedTypes = [
          "image/jpeg",
          "image/png",
          "image/webp",
        ];

        if (
          allowedTypes.includes(
            file.mimetype
          )
        ) {
          callback(
            null,
            true
          );
        } else {
          callback(
            new Error(
              "Only JPG, PNG and WebP images are supported."
            )
          );
        }
      },
  });

// ======================================================
// DISEASE DETECTION AI INSTRUCTIONS
// ======================================================

function buildDiseaseInstructions({
  language,
  farmContext,
}) {
  const languageName =
    languageNames[language] ||
    "English";

  return `
You are AYVAM AI, a specialized agricultural image-analysis assistant.

Analyze the uploaded crop or plant image and provide a cautious agricultural assessment.

Respond in ${languageName}.

Possible categories are:

- Healthy plant
- Possible disease
- Possible pest
- Possible nutrient deficiency
- Uncertain

IMPORTANT SAFETY RULES:

- Do not claim certainty when the image is unclear.
- If image quality is insufficient, use status "uncertain".
- Do not invent a disease, pest, or deficiency.
- Do not claim laboratory-level diagnosis.
- Do not recommend dangerous chemical mixtures.
- Do not invent pesticide doses.
- Do not invent fertilizer doses.
- If chemical treatment may be needed, advise the farmer to follow the registered product label and local agricultural guidance.
- Prefer integrated pest management and preventive measures.
- Mention that visually similar symptoms can have different causes.
- Recommend expert confirmation for serious or uncertain cases.

Return ONLY valid JSON.

Use exactly this structure:

{
  "status": "healthy | possible_disease | possible_pest | possible_deficiency | uncertain",
  "disease": "string",
  "confidence": 0,
  "summary": "string",
  "symptoms": [
    "string"
  ],
  "possibleCauses": [
    "string"
  ],
  "recommendedActions": [
    "string"
  ],
  "prevention": [
    "string"
  ],
  "precautions": [
    "string"
  ]
}

Confidence must be a number from 0 to 100.

Farm context:

${JSON.stringify(
  farmContext || null,
  null,
  2
)}
`;
}

// ======================================================
// NORMALIZE DISEASE RESULT
// ======================================================

function normalizeDiseaseResult(
  result
) {
  const safeResult =
    result &&
    typeof result === "object"
      ? result
      : {};

  const allowedStatuses = [
    "healthy",
    "possible_disease",
    "possible_pest",
    "possible_deficiency",
    "uncertain",
  ];

  let status =
    safeResult.status;

  if (
    !allowedStatuses.includes(
      status
    )
  ) {
    status = "uncertain";
  }

  let confidence =
    Number(
      safeResult.confidence
    );

  if (
    !Number.isFinite(
      confidence
    )
  ) {
    confidence = 0;
  }

  confidence =
    Math.max(
      0,
      Math.min(
        100,
        confidence
      )
    );

  const makeArray =
    (value) => {
      if (
        Array.isArray(
          value
        )
      ) {
        return value
          .filter(Boolean)
          .map(
            (item) =>
              String(item)
          );
      }

      if (value) {
        return [
          String(value),
        ];
      }

      return [];
    };

  return {
    status,

    disease:
      safeResult.disease
        ? String(
            safeResult.disease
          )
        : "Unable to determine",

    confidence,

    summary:
      safeResult.summary
        ? String(
            safeResult.summary
          )
        : "The image does not provide enough information for a reliable conclusion.",

    symptoms:
      makeArray(
        safeResult.symptoms
      ),

    possibleCauses:
      makeArray(
        safeResult.possibleCauses
      ),

    recommendedActions:
      makeArray(
        safeResult.recommendedActions
      ),

    prevention:
      makeArray(
        safeResult.prevention
      ),

    precautions:
      makeArray(
        safeResult.precautions
      ),
  };
}

// ======================================================
// AYVAM RICE MODEL - DISEASE KNOWLEDGE
// ======================================================

const AYVAM_RICE_LANGUAGE_NAMES = {
  en: "English", as: "Assamese", bn: "Bengali", brx: "Bodo",
  doi: "Dogri", gu: "Gujarati", hi: "Hindi", kn: "Kannada",
  ks: "Kashmiri", kok: "Konkani", mai: "Maithili", ml: "Malayalam",
  mni: "Manipuri", mr: "Marathi", ne: "Nepali", or: "Odia",
  pa: "Punjabi", sa: "Sanskrit", sat: "Santali", sd: "Sindhi",
  ta: "Tamil", te: "Telugu", ur: "Urdu",
};

const AYVAM_RICE_TRANSLATIONS = {
  en: {
    names: {
      Bacterialblight: "Bacterial blight", Blast: "Blast",
      Brownspot: "Brown spot", Tungro: "Tungro",
    },
    screening: "This is an image-based screening result, not a laboratory diagnosis.",
  },
  te: {
    names: {
      Bacterialblight: "బాక్టీరియల్ బ్లైట్", Blast: "బ్లాస్ట్",
      Brownspot: "బ్రౌన్ స్పాట్", Tungro: "టంగ్రో",
    },
    screening: "ఇది చిత్రం ఆధారిత స్క్రీనింగ్ ఫలితం మాత్రమే; ప్రయోగశాల నిర్ధారణ కాదు.",
  },
  hi: {
    names: {
      Bacterialblight: "बैक्टीरियल ब्लाइट", Blast: "ब्लास्ट",
      Brownspot: "ब्राउन स्पॉट", Tungro: "टुंग्रो",
    },
    screening: "यह केवल छवि-आधारित स्क्रीनिंग परिणाम है; यह प्रयोगशाला निदान नहीं है।",
  },
  ta: {
    names: {
      Bacterialblight: "பாக்டீரியல் பிளைட்", Blast: "பிளாஸ்ட்",
      Brownspot: "பிரவுன் ஸ்பாட்", Tungro: "டங்ரோ",
    },
    screening: "இது படத்தை அடிப்படையாகக் கொண்ட திரையிடல் முடிவு மட்டுமே; ஆய்வக நோயறிதல் அல்ல.",
  },
  kn: {
    names: {
      Bacterialblight: "ಬ್ಯಾಕ್ಟೀರಿಯಲ್ ಬ್ಲೈಟ್", Blast: "ಬ್ಲಾಸ್ಟ್",
      Brownspot: "ಬ್ರೌನ್ ಸ್ಪಾಟ್", Tungro: "ಟಂಗ್ರೋ",
    },
    screening: "ಇದು ಚಿತ್ರ ಆಧಾರಿತ ತಪಾಸಣೆಯ ಫಲಿತಾಂಶ ಮಾತ್ರ; ಪ್ರಯೋಗಾಲಯದ ರೋಗನಿರ್ಣಯವಲ್ಲ.",
  },
  ml: {
    names: {
      Bacterialblight: "ബാക്ടീരിയൽ ബ്ലൈറ്റ്", Blast: "ബ്ലാസ്റ്റ്",
      Brownspot: "ബ്രൗൺ സ്പോട്ട്", Tungro: "ടംഗ്രോ",
    },
    screening: "ഇത് ചിത്രം അടിസ്ഥാനമാക്കിയുള്ള സ്ക്രീനിംഗ് ഫലം മാത്രമാണ്; ലബോറട്ടറി രോഗനിർണയമല്ല.",
  },
  mr: {
    names: {
      Bacterialblight: "बॅक्टेरियल ब्लाइट", Blast: "ब्लास्ट",
      Brownspot: "ब्राउन स्पॉट", Tungro: "तुंग्रो",
    },
    screening: "हा केवळ प्रतिमा-आधारित तपासणीचा निकाल आहे; प्रयोगशाळेतील निदान नाही.",
  },
  gu: {
    names: {
      Bacterialblight: "બેક્ટેરિયલ બ્લાઇટ", Blast: "બ્લાસ્ટ",
      Brownspot: "બ્રાઉન સ્પોટ", Tungro: "ટુંગ્રો",
    },
    screening: "આ માત્ર છબી આધારિત સ્ક્રીનિંગ પરિણામ છે; પ્રયોગશાળા નિદાન નથી.",
  },
  bn: {
    names: {
      Bacterialblight: "ব্যাকটেরিয়াল ব্লাইট", Blast: "ব্লাস্ট",
      Brownspot: "ব্রাউন স্পট", Tungro: "টুঙ্গ্রো",
    },
    screening: "এটি শুধুমাত্র ছবি-ভিত্তিক স্ক্রিনিং ফলাফল; এটি পরীক্ষাগার নির্ণয় নয়।",
  },
  pa: {
    names: {
      Bacterialblight: "ਬੈਕਟੀਰੀਅਲ ਬਲਾਈਟ", Blast: "ਬਲਾਸਟ",
      Brownspot: "ਬਰਾਊਨ ਸਪਾਟ", Tungro: "ਟੁੰਗਰੋ",
    },
    screening: "ਇਹ ਸਿਰਫ਼ ਤਸਵੀਰ-ਆਧਾਰਿਤ ਸਕ੍ਰੀਨਿੰਗ ਨਤੀਜਾ ਹੈ; ਇਹ ਲੈਬੋਰਟਰੀ ਨਿਦਾਨ ਨਹੀਂ ਹੈ।",
  },
  or: {
    names: {
      Bacterialblight: "ବ୍ୟାକ୍ଟେରିଆଲ ବ୍ଲାଇଟ", Blast: "ବ୍ଲାଷ୍ଟ",
      Brownspot: "ବ୍ରାଉନ ସ୍ପଟ", Tungro: "ଟୁଙ୍ଗ୍ରୋ",
    },
    screening: "ଏହା କେବଳ ଛବି ଆଧାରିତ ସ୍କ୍ରିନିଂ ଫଳାଫଳ; ଏହା ପରୀକ୍ଷାଗାର ନିର୍ଣ୍ଣୟ ନୁହେଁ।",
  },
  ur: {
    names: {
      Bacterialblight: "بیکٹیریل بلائٹ", Blast: "بلاسٹ",
      Brownspot: "براؤن اسپاٹ", Tungro: "ٹونگرو",
    },
    screening: "یہ صرف تصویر پر مبنی اسکریننگ کا نتیجہ ہے؛ یہ لیبارٹری تشخیص نہیں ہے۔",
  },
  ne: {
    names: {
      Bacterialblight: "ब्याक्टेरियल ब्लाइट", Blast: "ब्लास्ट",
      Brownspot: "ब्राउन स्पट", Tungro: "टुङ्ग्रो",
    },
    screening: "यो छविमा आधारित स्क्रिनिङ परिणाम मात्र हो; प्रयोगशाला निदान होइन।",
  },
  as: {
    names: {
      Bacterialblight: "বেক্টেৰিয়েল ব্লাইট", Blast: "ব্লাষ্ট",
      Brownspot: "ব্ৰাউন স্পট", Tungro: "টুংগ্ৰো",
    },
    screening: "এইটো কেৱল ছবি-ভিত্তিক স্ক্ৰীনিং ফলাফল; ই পৰীক্ষাগাৰৰ ৰোগ নিৰ্ণয় নহয়।",
  },
};

for (const code of Object.keys(AYVAM_RICE_LANGUAGE_NAMES)) {
  if (!AYVAM_RICE_TRANSLATIONS[code]) {
    AYVAM_RICE_TRANSLATIONS[code] = AYVAM_RICE_TRANSLATIONS.en;
  }
}

function localizeAyvamRiceDiseaseResult(result, language) {
  const code = String(language || "en").trim().toLowerCase();
  const translation =
    AYVAM_RICE_TRANSLATIONS[code] ||
    AYVAM_RICE_TRANSLATIONS.en;

  const localizedDisease =
    translation.names?.[result?.disease] ||
    result?.disease;

  if (code === "en") {
    return result;
  }

  return {
    ...result,
    disease: localizedDisease,
    summary:
      result?.status === "possible_disease"
        ? `${localizedDisease} — ${Number(result?.confidence || 0).toFixed(2)}%. ${translation.screening}`
        : result?.summary,
  };
}

const RICE_DISEASE_KNOWLEDGE = {
  Bacterialblight: {
    symptoms: [
      "Water-soaked to yellowish lesions may develop along leaf margins.",
      "Leaves can dry from the edges and show straw-colored areas.",
      "Severe infection can cause rapid leaf drying and reduced plant vigor.",
    ],
    possibleCauses: [
      "Bacterial infection favored by high humidity, rain, wind-driven water and plant injury.",
      "Infected crop residue or contaminated planting material can contribute to spread.",
    ],
    recommendedActions: [
      "Inspect nearby rice plants for similar symptoms and check whether the problem is spreading.",
      "Maintain field sanitation and avoid unnecessary movement through wet infected fields.",
      "Use locally recommended disease-management practices and registered products only when appropriate.",
    ],
    prevention: [
      "Use healthy planting material and locally recommended resistant or tolerant varieties when available.",
      "Maintain balanced crop nutrition and avoid excessive nitrogen application.",
      "Manage crop residue and field hygiene after harvest.",
    ],
    precautions: [
      "Do not mix pesticides or antibiotics without qualified local agricultural advice.",
      "Follow the registered product label and local regulations for any chemical treatment.",
    ],
  },

  Blast: {
    symptoms: [
      "Leaf lesions can appear as spindle- or diamond-shaped spots with gray centers and darker margins.",
      "Neck or panicle infection can cause poor grain filling and partially or completely empty panicles.",
      "Symptoms may vary with crop stage, weather and disease pressure.",
    ],
    possibleCauses: [
      "Fungal disease caused by Magnaporthe oryzae.",
      "Risk can increase with humid conditions, prolonged leaf wetness and excessive nitrogen.",
    ],
    recommendedActions: [
      "Inspect leaves, nodes and panicles to determine the affected crop stage.",
      "Avoid excessive nitrogen and maintain balanced crop nutrition.",
      "Use locally recommended blast-management practices and registered fungicides only when appropriate.",
    ],
    prevention: [
      "Prefer locally recommended blast-tolerant varieties where available.",
      "Maintain balanced fertilization and avoid excessive nitrogen.",
      "Monitor the crop regularly during humid weather and vulnerable growth stages.",
    ],
    precautions: [
      "Do not apply fungicide solely from an image diagnosis when symptoms are unclear.",
      "Follow the registered product label, pre-harvest interval and local agricultural guidance.",
    ],
  },

  Brownspot: {
    symptoms: [
      "Brown to reddish-brown circular or oval spots may appear on leaves.",
      "Older lesions can develop darker margins and lighter centers.",
      "Severe infection can reduce leaf area and affect grain quality or filling.",
    ],
    possibleCauses: [
      "Fungal disease associated with Bipolaris oryzae.",
      "Disease pressure can increase with plant stress, poor nutrition and prolonged wet conditions.",
    ],
    recommendedActions: [
      "Check plant nutrition and overall crop vigor in addition to leaf symptoms.",
      "Maintain balanced fertilization and appropriate water management.",
      "Use locally recommended disease-management practices and registered products when justified.",
    ],
    prevention: [
      "Use healthy seed and locally recommended varieties.",
      "Maintain balanced nutrition, especially avoiding severe nutrient stress.",
      "Remove or manage infected crop residue according to local recommendations.",
    ],
    precautions: [
      "Brownspot symptoms can overlap with other leaf problems; confirm with field observations before treatment.",
      "Follow registered product labels and local agricultural guidance for any chemical treatment.",
    ],
  },

  Tungro: {
    symptoms: [
      "Plants may show yellow to orange discoloration of leaves.",
      "Infected plants can become stunted with reduced tillering.",
      "Symptoms are often more visible in younger leaves and may occur in patches in the field.",
    ],
    possibleCauses: [
      "Rice tungro disease is associated with rice tungro viruses and is spread mainly by green leafhopper vectors.",
      "Vector activity and infected plants can contribute to field spread.",
    ],
    recommendedActions: [
      "Inspect nearby plants and check for green leafhopper activity.",
      "Remove or manage severely affected plants according to local extension recommendations where appropriate.",
      "Use locally recommended tungro and vector-management practices.",
    ],
    prevention: [
      "Use locally recommended tungro-tolerant varieties where available.",
      "Manage volunteer rice and alternate hosts according to local guidance.",
      "Monitor fields early for leafhopper populations and early disease symptoms.",
    ],
    precautions: [
      "Do not assume yellowing is tungro from an image alone; nutrient deficiency and other stresses can look similar.",
      "Use registered vector-management products only according to the product label and local guidance.",
    ],
  },
};

// ======================================================
// AYVAM RICE MODEL HELPERS
// ======================================================

function getRiceCropContext(farmContext) {
  const contexts =
    Array.isArray(farmContext)
      ? farmContext
      : farmContext && typeof farmContext === "object"
        ? [farmContext]
        : [];

  const cropText = contexts
    .map((item) =>
      [
        item?.crop,
        item?.cropName,
        item?.cropId,
        item?.name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
    )
    .join(" ");

  if (!cropText) {
    return "unknown";
  }

  if (
    cropText.includes("rice") ||
    cropText.includes("paddy")
  ) {
    return "rice";
  }

  return "other";
}

async function runAyvamRiceModel(imageBuffer, originalName) {
  if (!fs.existsSync(RICE_PYTHON)) {
    throw new Error(
      `AYVAM Rice Python runtime was not found: ${RICE_PYTHON}`
    );
  }

  if (!fs.existsSync(RICE_PREDICT_SCRIPT)) {
    throw new Error(
      `AYVAM Rice prediction script was not found: ${RICE_PREDICT_SCRIPT}`
    );
  }

  const originalExtension =
    path.extname(originalName || "")
      .toLowerCase();

  const safeExtension = [
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
  ].includes(originalExtension)
    ? originalExtension
    : ".jpg";

  const temporaryImagePath =
    path.join(
      os.tmpdir(),
      `ayvam-rice-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}${safeExtension}`
    );

  try {
    await fs.promises.writeFile(
      temporaryImagePath,
      imageBuffer
    );

    const { stdout } =
      await execFileAsync(
        RICE_PYTHON,
        [
          RICE_PREDICT_SCRIPT,
          temporaryImagePath,
        ],
        {
          cwd: AYVAM_ML_DIR,
          windowsHide: true,
          maxBuffer: 1024 * 1024,
        }
      );

    const output =
      String(stdout || "").trim();

    if (!output) {
      throw new Error(
        "AYVAM Rice model returned no output."
      );
    }

    let result;

    try {
      result = JSON.parse(output);
    } catch (parseError) {
      throw new Error(
        "AYVAM Rice model returned invalid JSON."
      );
    }

    if (!result?.success) {
      throw new Error(
        result?.message ||
          "AYVAM Rice model prediction failed."
      );
    }

    return result;
  } finally {
    await fs.promises
      .unlink(temporaryImagePath)
      .catch(() => {});
  }
}

function buildAyvamRiceDiseaseResult(
  prediction,
  language = "en"
) {
  const disease =
    prediction?.disease ||
    "Unable to determine";

  const confidence = Math.max(
    0,
    Math.min(
      100,
      Number(prediction?.confidence) || 0
    )
  );

  const knowledge =
    RICE_DISEASE_KNOWLEDGE[
      disease
    ];

  // The current Rice model has four disease classes and no healthy class.
  // Therefore it must never claim that a plant is healthy.
  const status =
    confidence >= 80 && knowledge
      ? "possible_disease"
      : "uncertain";

  if (!knowledge || status === "uncertain") {
    return normalizeDiseaseResult({
      status: "uncertain",
      disease,
      confidence,
      summary:
        "The AYVAM Rice model produced a low-confidence or unsupported result. Additional field inspection is recommended before taking treatment action.",
      symptoms: [],
      possibleCauses: [],
      recommendedActions: [
        "Take a clear close-up image of the affected leaf or plant part and inspect several plants in the field.",
        "Do not make a chemical treatment decision from this result alone.",
      ],
      prevention: [],
      precautions: [
        "The current AYVAM Rice model is trained on four rice disease classes and does not include a healthy class or every possible rice problem.",
      ],
    });
  }

  const normalizedResult =
    normalizeDiseaseResult({
      status,
      disease,
      confidence,
      summary:
        `The AYVAM Rice disease model identified ${disease} with ${confidence.toFixed(2)}% model confidence. This is an image-based screening result, not a laboratory diagnosis.`,
      symptoms: knowledge.symptoms,
      possibleCauses: knowledge.possibleCauses,
      recommendedActions: knowledge.recommendedActions,
      prevention: knowledge.prevention,
      precautions: knowledge.precautions,
    });

  return localizeAyvamRiceDiseaseResult(
    normalizedResult,
    language
  );
}

// ======================================================
// DISEASE DETECTION API
// ======================================================

app.post(
  "/api/disease-detection",
  diseaseDetectionRateLimiter,
  diseaseUpload.single(
    "image"
  ),
  async (req, res) => {
    try {
      // --------------------------------------------------
      // Validate image
      // --------------------------------------------------

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message:
            "Please upload a crop or plant image.",
        });
      }

      // --------------------------------------------------
      // Language
      // --------------------------------------------------

      const language =
        req.body?.language ||
        "en";

      // --------------------------------------------------
      // Farm context
      // --------------------------------------------------

      let farmContext = null;

      if (
        req.body?.farmContext
      ) {
        try {
          farmContext =
            JSON.parse(
              req.body
                .farmContext
            );
        } catch (
          parseError
        ) {
          farmContext = null;
        }
      }

      // --------------------------------------------------
      // Current AYVAM model scope
      // --------------------------------------------------

      const cropContext =
        getRiceCropContext(
          farmContext
        );

      if (cropContext === "other") {
        return res.json({
          success: true,

          result:
            normalizeDiseaseResult({
              status: "uncertain",
              disease:
                "Rice model not applicable",
              confidence: 0,
              summary:
                "The current AYVAM disease model supports rice diseases. A crop-specific model is not yet connected for the selected crop.",
              symptoms: [],
              possibleCauses: [],
              recommendedActions: [
                "Select or provide a rice crop image for the current Rice disease model.",
                "Do not use this Rice model result to diagnose another crop.",
              ],
              prevention: [],
              precautions: [
                "AYVAM is being expanded crop by crop. Cotton and other crop-specific models will be connected separately.",
              ],
            }),

          farmContextUsed:
            Boolean(farmContext),

          language,

          model:
            "AYVAM Rice MobileNetV2",
        });
      }

      // --------------------------------------------------
      // AYVAM Rice ML inference
      // --------------------------------------------------

      const prediction =
        await runAyvamRiceModel(
          req.file.buffer,
          req.file.originalname
        );

      // --------------------------------------------------
      // Build farmer-facing result
      // --------------------------------------------------

      const normalizedResult =
        buildAyvamRiceDiseaseResult(
          prediction,
          language
        );

      // --------------------------------------------------
      // Return result
      // --------------------------------------------------

      res.json({
        success: true,

        result:
          normalizedResult,

        farmContextUsed:
          Boolean(
            farmContext
          ),

        language,

        model:
          "AYVAM Rice MobileNetV2",
      });
    } catch (error) {
      console.error(
        "Disease Detection Error:",
        error
      );

      if (
        error &&
        error.code ===
          "LIMIT_FILE_SIZE"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Image size must be 10 MB or less.",
        });
      }

      if (
        error &&
        error.message &&
        error.message.includes(
          "Only JPG"
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            error.message,
        });
      }

      res.status(500).json({
        success: false,
        message:
          "Unable to analyze the crop image.",
      });
    }
  }
);

// ======================================================
// WEATHER SUMMARY HELPER
// ======================================================

function getDailyWeatherSummary(
  weather
) {
  if (!weather) {
    return {
      available: false,
      message:
        "Weather information is not available.",
    };
  }

  const current =
    weather.current || {};

  const daily =
    weather.daily || {};

  const temperature =
    Number(
      current.temperature_2m
    );

  const humidity =
    Number(
      current.relative_humidity_2m
    );

  const rain =
    Number(
      current.rain ??
        current.precipitation ??
        0
    );

  const wind =
    Number(
      current.wind_speed_10m
    );

  const rainProbability =
    Number(
      daily.precipitation_probability_max?.[0] ??
        0
    );

  const expectedRain =
    Number(
      daily.precipitation_sum?.[0] ??
        0
    );

  return {
    available: true,

    temperature:
      Number.isFinite(
        temperature
      )
        ? temperature
        : null,

    humidity:
      Number.isFinite(
        humidity
      )
        ? humidity
        : null,

    currentRain:
      Number.isFinite(rain)
        ? rain
        : 0,

    wind:
      Number.isFinite(wind)
        ? wind
        : null,

    rainProbability:
      Number.isFinite(
        rainProbability
      )
        ? rainProbability
        : 0,

    expectedRain:
      Number.isFinite(
        expectedRain
      )
        ? expectedRain
        : 0,

    source:
      weather.source ||
      "Open-Meteo",

    timezone:
      weather.timezone ||
      null,
  };
}

// ======================================================
// WEATHER RISK SIGNALS
// ======================================================

function createWeatherRiskSignals(
  weather
) {
  const summary =
    getDailyWeatherSummary(
      weather
    );

  if (!summary.available) {
    return [];
  }

  const signals = [];

  const {
    temperature,
    humidity,
    wind,
    rainProbability,
    expectedRain,
  } = summary;

  // ----------------------------------------------------
  // RAIN
  // ----------------------------------------------------

  if (
    rainProbability >= 70 ||
    expectedRain >= 10
  ) {
    signals.push({
      type: "rain",

      severity:
        expectedRain >= 25
          ? "high"
          : "medium",

      message:
        "Significant rainfall is expected. Avoid unnecessary irrigation and plan field operations around rainfall.",
    });
  } else if (
    rainProbability >= 40 ||
    expectedRain > 0
  ) {
    signals.push({
      type: "rain",

      severity: "low",

      message:
        "Rain is possible today. Check field moisture before irrigation and avoid unnecessary water application.",
    });
  }

  // ----------------------------------------------------
  // HIGH HUMIDITY
  // ----------------------------------------------------

  if (
    Number.isFinite(humidity) &&
    humidity >= 80
  ) {
    signals.push({
      type:
        "disease_risk",

      severity:
        "medium",

      message:
        "High humidity may increase the risk of fungal and moisture-related crop diseases. Inspect leaves and maintain appropriate drainage.",
    });
  }

  // ----------------------------------------------------
  // HIGH TEMPERATURE
  // ----------------------------------------------------

  if (
    Number.isFinite(temperature) &&
    temperature >= 38
  ) {
    signals.push({
      type: "heat",

      severity:
        "high",

      message:
        "High temperature may cause heat stress. Check soil moisture and crop condition.",
    });
  }

  // ----------------------------------------------------
  // LOW TEMPERATURE
  // ----------------------------------------------------

  if (
    Number.isFinite(temperature) &&
    temperature <= 10
  ) {
    signals.push({
      type: "cold",

      severity:
        "medium",

      message:
        "Low temperature may affect sensitive crops. Monitor crop condition.",
    });
  }

  // ----------------------------------------------------
  // STRONG WIND
  // ----------------------------------------------------

  if (
    Number.isFinite(wind) &&
    wind >= 35
  ) {
    signals.push({
      type: "wind",

      severity:
        "high",

      message:
        "Strong winds are possible. Check crop supports, irrigation equipment and vulnerable plants.",
    });
  }

  return signals;
}

// ======================================================
// SMART ALERT RULE ENGINE
// ======================================================

function buildSmartAlerts({
  farm,
  crop,
  weather,
}) {
  const alerts = [];

  if (!crop) {
    return alerts;
  }

  const summary =
    getDailyWeatherSummary(
      weather
    );

  // ----------------------------------------------------
  // WEATHER / RAIN
  // ----------------------------------------------------

  if (
    summary.available &&
    (
      summary.rainProbability >= 40 ||
      summary.expectedRain > 0
    )
  ) {
    alerts.push({
      id:
        "rain-alert",

      type:
        "weather",

      severity:
        summary.rainProbability >= 70 ||
        summary.expectedRain >= 10
          ? "medium"
          : "low",

      title:
        "Rain Expected",

      message:
        `Rain probability is ${summary.rainProbability}% with about ${summary.expectedRain} mm expected.`,

      action:
        "Check field conditions and avoid unnecessary irrigation.",
    });
  }

  // ----------------------------------------------------
  // IRRIGATION
  // ----------------------------------------------------

  if (
    summary.available &&
    (
      summary.rainProbability >= 40 ||
      summary.expectedRain > 0
    )
  ) {
    alerts.push({
      id:
        "irrigation-alert",

      type:
        "irrigation",

      severity:
        "medium",

      title:
        "Review Irrigation Timing",

      message:
        `${crop.name} requires appropriate moisture, but rainfall is possible today.`,

      action:
        "Check soil moisture before operating the irrigation system.",
    });
  }

  // ----------------------------------------------------
  // FERTILIZER
  // ----------------------------------------------------

  if (
    summary.available &&
    (
      summary.rainProbability >= 60 ||
      summary.expectedRain >= 5
    )
  ) {
    alerts.push({
      id:
        "fertilizer-weather-alert",

      type:
        "fertilizer",

      severity:
        "medium",

      title:
        "Delay Fertilizer Before Rain",

      message:
        "Rainfall may reduce nutrient-use efficiency if fertilizer is applied immediately beforehand.",

      action:
        "Postpone non-essential fertilizer application until conditions are suitable.",
    });
  }

  // ----------------------------------------------------
  // HIGH HUMIDITY / DISEASE
  // ----------------------------------------------------

  if (
    summary.available &&
    summary.humidity >= 75
  ) {
    alerts.push({
      id:
        "disease-risk-alert",

      type:
        "disease_risk",

      severity:
        "low",

      title:
        "Monitor Crop Diseases",

      message:
        `Humidity is ${summary.humidity}%, which can support moisture-related disease development.`,

      action:
        "Inspect leaves and lower plant parts for disease symptoms.",
    });
  }

  // ----------------------------------------------------
  // CROP MONITORING
  // ----------------------------------------------------

  alerts.push({
    id:
      "crop-monitoring-alert",

    type:
      "crop",

    severity:
      "low",

    title:
      "Crop Monitoring",

    message:
      `Regularly inspect ${crop.name} for early signs of pests and diseases.`,

    action:
      `Watch for common issues such as ${
        Array.isArray(
          crop.majorDiseases
        )
          ? crop.majorDiseases
              .slice(0, 3)
              .join(", ")
          : "crop diseases"
      }.`,
  });

  return alerts.slice(
    0,
    8
  );
}

// ======================================================
// SMART ALERT AI INSTRUCTIONS
// ======================================================

function buildSmartAlertsInstructions({
  farm,
  crop,
  weather,
  ruleAlerts,
  language,
}) {
  const languageName =
    languageNames[language] ||
    "English";

  return `
You are AYVAM AI.

Create practical smart alerts for a farmer.

Respond in ${languageName}.

Use the farm, crop and weather information supplied below.

IMPORTANT:

- Do not invent weather data.
- Do not invent soil test results.
- Do not claim a disease is confirmed.
- Do not recommend dangerous pesticide mixtures.
- Do not invent pesticide doses.
- Do not recommend fertilizer simply because it is a new day.
- Consider rainfall before irrigation.
- Consider rainfall before fertilizer application.
- Consider the crop's known water requirement.
- Consider the crop's known diseases and pests.
- Give simple farmer-friendly advice.
- Prioritize the most important alerts.
- Avoid duplicate alerts.
- Maximum 8 alerts.

Return ONLY valid JSON:

{
  "overallStatus": "normal | attention | urgent",
  "dailySummary": "string",
  "noUrgentAction": false,
  "alerts": [
    {
      "type": "weather | irrigation | fertilizer | disease_risk | crop | general",
      "severity": "low | medium | high",
      "title": "string",
      "message": "string",
      "action": "string"
    }
  ],
  "todayPriority": "string",
  "generalAdvice": [
    "string"
  ],
  "importantNote": "string"
}

Farm:
${JSON.stringify(
  farm || null,
  null,
  2
)}

Crop:
${JSON.stringify(
  crop || null,
  null,
  2
)}

Weather:
${JSON.stringify(
  getDailyWeatherSummary(
    weather
  ),
  null,
  2
)}

Rule-based alerts:
${JSON.stringify(
  ruleAlerts || [],
  null,
  2
)}
`;
}

// ======================================================
// SMART ALERTS API
// ======================================================

app.post(
  "/api/smart-alerts",
  aiEndpointRateLimiter,
  async (req, res) => {
    try {
      const {
        farm,
        crop,
        weatherContext,
        language = "en",
      } = req.body || {};

      if (!farm) {
        return res.status(400).json({
          success: false,
          message:
            "Farm information is required.",
        });
      }

      let cropInfo =
        crop;

      if (
        typeof crop === "string"
      ) {
        cropInfo =
          findCropByName(
            crop
          );
      }

      if (
        !cropInfo &&
        farm.crop
      ) {
        cropInfo =
          findCropByName(
            farm.crop
          );
      }

      if (!cropInfo) {
        return res.status(400).json({
          success: false,
          message:
            "Crop information is required for Smart Alerts.",
        });
      }

      let weather =
        weatherContext ||
        null;

      if (
        !weather &&
        farm.latitude !== null &&
        farm.latitude !== undefined &&
        farm.longitude !== null &&
        farm.longitude !== undefined
      ) {
        try {
          weather =
            await getWeatherForCoordinates(
              farm.latitude,
              farm.longitude
            );
        } catch (
          weatherError
        ) {
          console.error(
            "Smart Alerts weather error:",
            weatherError
          );
        }
      }

      const ruleAlerts =
        buildSmartAlerts({
          farm,
          crop: cropInfo,
          weather,
        });

      const instructions =
        buildSmartAlertsInstructions({
          farm,
          crop: cropInfo,
          weather,
          ruleAlerts,
          language,
        });

      const response =
        await openai.responses.create({
          model:
            "gpt-5.6-luna",

          instructions,

          input:
            "Create today's smart alerts and farm action summary.",
        });

      const aiResult =
        extractJsonFromText(
          response.output_text || ""
        ) || {};

      const aiAlerts =
        Array.isArray(
          aiResult.alerts
        )
          ? aiResult.alerts
              .slice(0, 8)
              .map(
                (
                  alert,
                  index
                ) => ({
                  id:
                    `ai-alert-${index + 1}`,

                  type:
                    alert.type ||
                    "general",

                  severity:
                    [
                      "low",
                      "medium",
                      "high",
                    ].includes(
                      alert.severity
                    )
                      ? alert.severity
                      : "low",

                  title:
                    alert.title ||
                    "Farm Alert",

                  message:
                    alert.message ||
                    "",

                  action:
                    alert.action ||
                    "Monitor the farm condition.",
                })
              )
          : [];

      res.json({
        success: true,

        alerts:
          aiAlerts,

        ruleAlerts,

        report: {
          overallStatus:
            [
              "normal",
              "attention",
              "urgent",
            ].includes(
              aiResult.overallStatus
            )
              ? aiResult.overallStatus
              : ruleAlerts.some(
                  (alert) =>
                    alert.severity ===
                    "high"
                )
              ? "urgent"
              : ruleAlerts.length > 0
              ? "attention"
              : "normal",

          dailySummary:
            aiResult.dailySummary ||
            "Daily farm conditions have been analyzed.",

          noUrgentAction:
            Boolean(
              aiResult.noUrgentAction
            ),

          alerts:
            aiAlerts,

          todayPriority:
            aiResult.todayPriority ||
            "Continue regular crop monitoring.",

          generalAdvice:
            Array.isArray(
              aiResult.generalAdvice
            )
              ? aiResult.generalAdvice
              : [],

          importantNote:
            aiResult.importantNote ||
            "Weather-based recommendations should be checked against actual field conditions.",
        },

        farm,

        crop:
          cropInfo,

        weather,

        language,

        generatedAt:
          new Date().toISOString(),

        aiEnhanced:
          true,
      });
    } catch (error) {
      console.error(
        "Smart Alerts Error:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to generate Smart Alerts.",
      });
    }
  }
);

// ======================================================
// DAILY FARM REPORT AI INSTRUCTIONS
// ======================================================

function buildDailyFarmReportInstructions({
  farm,
  crop,
  weather,
  language,
}) {
  const languageName =
    languageNames[language] ||
    "English";

  const weatherSummary =
    getDailyWeatherSummary(
      weather
    );

  const weatherRisks =
    createWeatherRiskSignals(
      weather
    );

  return `
You are AYVAM AI.

Create a DAILY FARM REPORT for the farmer.

Respond in ${languageName}.

The report must be practical, simple and agricultural.

Use:
1. Farm information
2. Crop information
3. Current weather
4. Today's forecast
5. Crop requirements
6. Irrigation method
7. Planting date if available

IMPORTANT:

- Do not invent weather data.
- Do not invent soil test results.
- Do not give dangerous pesticide mixtures.
- Do not invent pesticide doses.
- Do not recommend irrigation when significant rainfall is expected unless crop conditions clearly justify it.
- Do not recommend fertilizer simply because it is a daily report.
- If no action is required, explicitly say so.
- Recommendations should be prioritized.
- Distinguish between "monitor" and "action required".
- Weather information is advisory and should be confirmed with local conditions.
- For chemical products, tell farmers to follow registered product labels and local agricultural recommendations.

Return ONLY valid JSON:

{
  "reportTitle": "string",
  "weatherSummary": "string",
  "overallStatus": "normal | attention | urgent",
  "alerts": [
    {
      "type": "weather | irrigation | fertilizer | disease_risk | crop | general",
      "severity": "low | medium | high",
      "title": "string",
      "message": "string",
      "action": "string"
    }
  ],
  "todayActions": [
    "string"
  ],
  "irrigationAdvice": "string",
  "fertilizerAdvice": "string",
  "diseaseRiskAdvice": "string",
  "cropAdvice": "string",
  "monitoringAdvice": [
    "string"
  ],
  "noUrgentAction": false,
  "importantNote": "string"
}

Farm:
${JSON.stringify(
  farm || null,
  null,
  2
)}

Crop:
${JSON.stringify(
  crop || null,
  null,
  2
)}

Weather:
${JSON.stringify(
  weatherSummary,
  null,
  2
)}

Weather risk signals:
${JSON.stringify(
  weatherRisks,
  null,
  2
)}
`;
}

// ======================================================
// DAILY FARM REPORT API
// ======================================================

app.post(
  "/api/daily-farm-report",
  aiEndpointRateLimiter,
  async (req, res) => {
    try {
      const {
        farm,
        crop,
        weatherContext,
        language = "en",
      } = req.body || {};

      if (!farm) {
        return res.status(400).json({
          success: false,
          message:
            "Farm information is required.",
        });
      }

      let cropInfo =
        crop;

      if (
        typeof crop === "string"
      ) {
        cropInfo =
          findCropByName(
            crop
          );
      }

      if (
        !cropInfo &&
        farm.crop
      ) {
        cropInfo =
          findCropByName(
            farm.crop
          );
      }

      if (!cropInfo) {
        return res.status(400).json({
          success: false,
          message:
            "Crop information is required for the daily farm report.",
        });
      }

      let weather =
        weatherContext ||
        null;

      if (
        !weather &&
        farm.latitude !== null &&
        farm.latitude !== undefined &&
        farm.longitude !== null &&
        farm.longitude !== undefined
      ) {
        try {
          weather =
            await getWeatherForCoordinates(
              farm.latitude,
              farm.longitude
            );
        } catch (
          weatherError
        ) {
          console.error(
            "Daily report weather error:",
            weatherError
          );
        }
      }

      const instructions =
        buildDailyFarmReportInstructions({
          farm,
          crop: cropInfo,
          weather,
          language,
        });

      const response =
        await openai.responses.create({
          model:
            "gpt-5.6-luna",

          instructions,

          input:
            "Generate today's Daily Farm Report.",
        });

      const outputText =
        response.output_text ||
        "";

      const result =
        extractJsonFromText(
          outputText
        );

      if (!result) {
        return res.status(500).json({
          success: false,
          message:
            "The AI returned an invalid daily report format.",
        });
      }

      res.json({
        success: true,

        report:
          result,

        farm,

        crop:
          cropInfo,

        weather:
          weather || null,

        language,

        generatedAt:
          new Date().toISOString(),
      });
    } catch (error) {
      console.error(
        "Daily Farm Report Error:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to generate the daily farm report.",
      });
    }
  }
);

// ======================================================
// FARM INTELLIGENCE API
// ======================================================

app.post(
  "/api/farm-intelligence",
  aiEndpointRateLimiter,
  async (req, res) => {
    try {
      const {
        farm,
        language = "en",
      } = req.body || {};

      if (!farm) {
        return res.status(400).json({
          success: false,
          message:
            "Farm information is required.",
        });
      }

      const crop =
        findCropByName(
          farm.crop
        );

      if (!crop) {
        return res.status(400).json({
          success: false,
          message:
            "Crop was not found in the database.",
        });
      }

      let weather = null;

      if (
        farm.latitude !== null &&
        farm.latitude !== undefined &&
        farm.longitude !== null &&
        farm.longitude !== undefined
      ) {
        weather =
          await getWeatherForCoordinates(
            farm.latitude,
            farm.longitude
          );
      }

      const ruleAlerts =
        buildSmartAlerts({
          farm,
          crop,
          weather,
        });

      const instructions =
        buildSmartAlertsInstructions({
          farm,
          crop,
          weather,
          ruleAlerts,
          language,
        });

      const response =
        await openai.responses.create({
          model:
            "gpt-5.6-luna",

          instructions,

          input:
            "Create a complete daily farm intelligence report.",
        });

      const result =
        extractJsonFromText(
          response.output_text || ""
        );

      res.json({
        success: true,

        farm,

        crop,

        weather,

        alerts:
          ruleAlerts,

        intelligence:
          result || null,

        generatedAt:
          new Date().toISOString(),

        language,
      });
    } catch (error) {
      console.error(
        "Farm Intelligence Error:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to generate farm intelligence.",
      });
    }
  }
);

// ======================================================
// AI ASSISTANT
// ======================================================

function buildAssistantInstructions({
  language,
  farmContext,
  selectedFarm,
  selectedCrop,
  weatherContext,
}) {
  const languageName =
    languageNames[language] ||
    "English";

  // Keep the AI prompt compact. The previous version sent the complete
  // multi-farm object plus full crop/weather objects on every request,
  // which unnecessarily increased token usage.
  const farmSummary = selectedFarm
    ? {
        name: selectedFarm.name || null,
        location: selectedFarm.location || null,
        village: selectedFarm.village || null,
        mandal: selectedFarm.mandal || null,
        district: selectedFarm.district || null,
        state: selectedFarm.state || null,
        area: selectedFarm.area || null,
        crop: selectedFarm.crop || null,
        irrigation: selectedFarm.irrigation || null,
        plantingDate: selectedFarm.plantingDate || null,
        latitude: selectedFarm.latitude ?? null,
        longitude: selectedFarm.longitude ?? null,
      }
    : null;

  const cropSummary = selectedCrop
    ? {
        name: selectedCrop.name || null,
        scientificName: selectedCrop.scientificName || null,
        category: selectedCrop.category || null,
        seasons: selectedCrop.seasons || [],
        suitableSoil: selectedCrop.suitableSoil || [],
        temperature: selectedCrop.temperature || null,
        rainfall: selectedCrop.rainfall || null,
        waterRequirement: selectedCrop.waterRequirement || null,
        growthDuration: selectedCrop.growthDuration || null,
        irrigation: selectedCrop.irrigation || null,
        majorDiseases: selectedCrop.majorDiseases || [],
        majorPests: selectedCrop.majorPests || [],
      }
    : null;

  const weatherSummary = weatherContext
    ? getDailyWeatherSummary(weatherContext)
    : null;

  return `
You are AYVAM AI, a specialized agricultural assistant for farmers.

Respond in ${languageName}.

Give practical, simple, farmer-friendly answers.
Use the supplied farm, crop and weather information.
Never invent weather or soil data.
Do not claim a disease is confirmed without sufficient evidence.
Do not invent pesticide doses or dangerous chemical mixtures.
For chemical products, advise following the registered product label and local agricultural guidance.
For fertilizer advice, consider soil testing, crop stage and local recommendations.
If rainfall is expected, consider whether irrigation or fertilizer timing should be delayed.
If important information is missing, clearly state what is missing.
When asked what to do today, prioritize current weather and crop conditions.
Use short bullet points when useful.

Selected farm:
${JSON.stringify(farmSummary)}

Selected crop:
${JSON.stringify(cropSummary)}

Weather summary:
${JSON.stringify(weatherSummary)}

Answer the farmer's question directly and avoid unnecessary explanation.
`;
}

// ======================================================
// AI ASSISTANT LOCAL FALLBACK
// ======================================================

function buildLocalAssistantReply({
  message,
  language,
  selectedFarm,
  selectedCrop,
  weatherContext,
}) {
  const query = normalizeText(message);
  const weather = getDailyWeatherSummary(weatherContext);

  const isGreeting =
    /^(hi|hello|hey|namaste|good morning|good afternoon|good evening|good night)[!. ]*$/i.test(
      String(message || "").trim()
    );

  if (isGreeting) {
    if (language === "te") {
      return "నమస్కారం! నేను AYVAM AI. మీ పంట, నీటిపారుదల, వాతావరణం, ఎరువులు లేదా పురుగులు/వ్యాధుల గురించి అడగండి.";
    }

    if (language === "hi") {
      return "नमस्ते! मैं AYVAM AI हूँ। आप अपनी फसल, सिंचाई, मौसम, उर्वरक या कीट/रोग के बारे में पूछ सकते हैं।";
    }

    return "Hello! I am AYVAM AI. You can ask about your crop, irrigation, weather, fertilizer, pests or diseases.";
  }

  const farmName =
    selectedFarm?.name || "your farm";

  const cropName =
    selectedCrop?.name ||
    selectedFarm?.crop ||
    "your crop";

  const wantsWeather =
    query.includes("weather") ||
    query.includes("rain") ||
    query.includes("temperature") ||
    query.includes("humidity") ||
    query.includes("వాతావరణ") ||
    query.includes("వర్ష") ||
    query.includes("मौसम") ||
    query.includes("बारिश");

  const wantsIrrigation =
    query.includes("irrigat") ||
    query.includes("water") ||
    query.includes("నీరు") ||
    query.includes("పారుదల") ||
    query.includes("सिंचाई") ||
    query.includes("पानी");

  if (weather.available && (wantsWeather || wantsIrrigation)) {
    const temp =
      weather.temperature !== null
        ? `${weather.temperature}°C`
        : "not available";

    const rain =
      `${weather.rainProbability}%`;

    const expectedRain =
      `${weather.expectedRain} mm`;

    const irrigationAdvice =
      weather.rainProbability >= 70 ||
      weather.expectedRain >= 10
        ? "Avoid unnecessary irrigation and check soil moisture before watering."
        : weather.rainProbability >= 40 ||
          weather.expectedRain > 0
        ? "Check soil moisture before irrigation because rain is possible."
        : "Use soil moisture and crop stage to decide irrigation.";

    if (language === "te") {
      return `🌧️ ${farmName} కోసం ప్రస్తుత వాతావరణం:
- ఉష్ణోగ్రత: ${temp}
- వర్షం వచ్చే అవకాశం: ${rain}
- అంచనా వర్షపాతం: ${expectedRain}

🌾 ${cropName} నీటిపారుదల:
- ${irrigationAdvice}

ఫీల్డ్‌లోని నిజమైన నేల తేమను కూడా పరిశీలించండి.`;
    }

    if (language === "hi") {
      return `🌧️ ${farmName} का वर्तमान मौसम:
- तापमान: ${temp}
- बारिश की संभावना: ${rain}
- अनुमानित वर्षा: ${expectedRain}

🌾 ${cropName} की सिंचाई:
- ${irrigationAdvice}

सिंचाई से पहले खेत की वास्तविक मिट्टी की नमी भी जांचें।`;
    }

    return `🌧️ Current weather for ${farmName}:
- Temperature: ${temp}
- Rain probability: ${rain}
- Expected rainfall: ${expectedRain}

🌾 Irrigation for ${cropName}:
- ${irrigationAdvice}

Also check actual soil moisture in the field before irrigating.`;
  }

  // Farm status / today's actions.
  // This runs before the generic farm-context response so questions such as
  // "How is my farm today?" receive a useful overview even when OpenAI is rate-limited.
  const wantsFarmStatus =
    query.includes("how is my farm") ||
    query.includes("how is my field") ||
    query.includes("farm status") ||
    query.includes("farm condition") ||
    query.includes("condition of my farm") ||
    query.includes("farm today") ||
    query.includes("what should i do today") ||
    query.includes("what should i do today on my farm") ||
    query.includes("today's priorities") ||
    query.includes("todays priorities") ||
    query.includes("आज मेरे खेत") ||
    query.includes("मेरे खेत की स्थिति") ||
    query.includes("ఈరోజు నా పొలం") ||
    query.includes("నా పొలం పరిస్థితి") ||
    query.includes("ఈ రోజు నా పొలంలో");

  if (wantsFarmStatus && (selectedFarm || selectedCrop)) {
    const irrigationMethod =
      selectedFarm?.irrigation || "Not specified";

    const temperature =
      weather.temperature !== null
        ? `${weather.temperature}°C`
        : "not available";

    const rainProbability =
      weather.rainProbability !== null
        ? `${weather.rainProbability}%`
        : "not available";

    const expectedRain =
      weather.expectedRain !== null
        ? `${weather.expectedRain} mm`
        : "not available";

    const priorities = [];
    const watchItems = [];

    if (weather.available) {
      if (weather.rainProbability >= 70 || weather.expectedRain >= 10) {
        priorities.push(
          "Rain is likely. Check soil moisture and avoid unnecessary irrigation."
        );
        watchItems.push(
          "Heavy-rain risk: check drainage and standing water."
        );
      } else if (
        weather.rainProbability >= 40 ||
        weather.expectedRain > 0
      ) {
        priorities.push(
          "Rain is possible. Check soil moisture before irrigation."
        );
        watchItems.push(
          "Possible rainfall: monitor field moisture and drainage."
        );
      } else {
        priorities.push(
          "Check soil moisture and crop stage before deciding irrigation."
        );
      }

      if (weather.temperature >= 35) {
        watchItems.push(
          "High temperature: monitor crop condition and soil moisture."
        );
      }
    } else {
      priorities.push(
        "Weather data is not currently available. Check local field conditions before irrigation or other weather-sensitive work."
      );
    }

    priorities.push(
      "Monitor crop colour, growth, pests or disease symptoms, and standing water/drainage conditions."
    );

    if (watchItems.length === 0) {
      watchItems.push(
        "Continue monitoring soil moisture, crop growth, and pest or disease symptoms."
      );
    }

    if (language === "te") {
      return `🌾 ${farmName} — ఈరోజు పొలం పరిస్థితి:

🌱 పంట: ${cropName}
💧 నీటిపారుదల విధానం: ${irrigationMethod}

🌧️ వాతావరణం:
- ఉష్ణోగ్రత: ${temperature}
- వర్షం వచ్చే అవకాశం: ${rainProbability}
- అంచనా వర్షపాతం: ${expectedRain}

📋 ఈరోజు ప్రాధాన్యతలు:
${priorities.map((item) => `- ${item}`).join("\n")}

⚠️ గమనించాల్సినవి:
${watchItems.map((item) => `- ${item}`).join("\n")}

ఈ సమాచారం అందుబాటులో ఉన్న వాతావరణ అంచనా మరియు మీ పొలం వివరాలపై ఆధారపడి ఉంటుంది. చర్య తీసుకునే ముందు ఫీల్డ్ పరిస్థితులను కూడా పరిశీలించండి.`;
    }

    if (language === "hi") {
      return `🌾 ${farmName} — आज खेत की स्थिति:

🌱 फसल: ${cropName}
💧 सिंचाई विधि: ${irrigationMethod}

🌧️ मौसम:
- तापमान: ${temperature}
- बारिश की संभावना: ${rainProbability}
- अनुमानित वर्षा: ${expectedRain}

📋 आज की प्राथमिकताएं:
${priorities.map((item) => `- ${item}`).join("\n")}

⚠️ ध्यान दें:
${watchItems.map((item) => `- ${item}`).join("\n")}

यह स्थिति उपलब्ध मौसम पूर्वानुमान और आपके खेत की जानकारी पर आधारित है। कार्रवाई से पहले वास्तविक खेत की स्थिति भी जांचें।`;
    }

    return `🌾 ${farmName} — Farm Status Today:

🌱 Crop: ${cropName}
💧 Irrigation method: ${irrigationMethod}

🌧️ Weather:
- Temperature: ${temperature}
- Rain probability: ${rainProbability}
- Expected rainfall: ${expectedRain}

📋 Today's priorities:
${priorities.map((item) => `- ${item}`).join("\n")}

⚠️ Watch for:
${watchItems.map((item) => `- ${item}`).join("\n")}

This status uses the available weather forecast and your farm details. Also verify actual field conditions before taking action.`;
  }

  if (selectedFarm || selectedCrop) {
    if (language === "te") {
      return `మీ ${farmName}లో ${cropName} గురించి సహాయం చేయడానికి నేను సిద్ధంగా ఉన్నాను.

దయచేసి మీ సమస్యను కొంచెం వివరంగా చెప్పండి — ఉదాహరణకు:
- పంట ఎదుగుదల
- నీటిపారుదల
- ఎరువులు
- పురుగులు లేదా వ్యాధి లక్షణాలు
- వాతావరణ ప్రభావం`;
    }

    if (language === "hi") {
      return `मैं ${farmName} में ${cropName} के लिए सहायता कर सकता हूँ।

कृपया समस्या का थोड़ा विवरण दें, जैसे:
- फसल की वृद्धि
- सिंचाई
- उर्वरक
- कीट या रोग के लक्षण
- मौसम का प्रभाव`;
    }

    return `I can help with ${cropName} on ${farmName}.

Please describe the problem in a little more detail, for example:
- crop growth
- irrigation
- fertilizer
- pest or disease symptoms
- weather impact`;
  }

  return "I can help with crop management, irrigation, weather, fertilizer, pests and diseases. Please tell me your crop, location and the problem you are seeing.";
}

// ======================================================
// AI ASSISTANT API
// ======================================================

app.post(
  "/api/chat",
  aiEndpointRateLimiter,
  async (req, res) => {
    try {
      const {
        message,
        language = "en",
        farmContext = [],
        weatherContext = null,
      } = req.body || {};

      // --------------------------------------------------
      // Validate message
      // --------------------------------------------------

      if (
        !message ||
        !String(message).trim()
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Please enter a message.",
        });
      }

      // --------------------------------------------------
      // Detect farm and crop
      // --------------------------------------------------

      const {
        selectedFarm,
        selectedCrop,
        reason,
        needsFarmClarification,
      } =
        detectFarmAndCrop(
          message,
          farmContext
        );

      // --------------------------------------------------
      // LIVE WEATHER FOR SELECTED FARM
      // --------------------------------------------------

      let liveWeatherContext =
        weatherContext || null;

      if (
        !liveWeatherContext &&
        selectedFarm &&
        selectedFarm.latitude !== null &&
        selectedFarm.latitude !== undefined &&
        selectedFarm.longitude !== null &&
        selectedFarm.longitude !== undefined
      ) {
        try {
          liveWeatherContext =
            await getWeatherForCoordinates(
              selectedFarm.latitude,
              selectedFarm.longitude
            );

          console.log(
            `🌧️ Live weather loaded for ${selectedFarm.name || "selected farm"}`
          );
        } catch (weatherError) {
          console.error(
            "AI Assistant weather error:",
            weatherError
          );

          liveWeatherContext = null;
        }
      }

      // --------------------------------------------------
      // Multiple farm clarification
      // --------------------------------------------------

      if (
        needsFarmClarification &&
        Array.isArray(
          farmContext
        ) &&
        farmContext.length > 1
      ) {
        const farmNames =
          farmContext
            .map(
              (farm) =>
                farm.name
            )
            .filter(Boolean);

        return res.json({
          success: true,

          reply:
            language === "te"
              ? `మీకు ${farmNames.join(
                  ", "
                )} వంటి అనేక ఫారమ్‌లు ఉన్నాయి. దయచేసి ఏ ఫారమ్ గురించి అడుగుతున్నారో చెప్పండి.`
              : `You have multiple farms (${farmNames.join(
                  ", "
                )}). Please tell me which farm you are asking about.`,

          language,

          farmContextUsed:
            false,

          clarificationRequired:
            true,

          farms:
            farmNames,
        });
      }

      // --------------------------------------------------
      // Relevant crops
      // --------------------------------------------------

      const relevantCrops =
        findRelevantCrops(
          message
        );

      // --------------------------------------------------
      // Build AI instructions
      // --------------------------------------------------

      const instructions =
        buildAssistantInstructions({
          language,
          farmContext,
          selectedFarm,
          selectedCrop,
          weatherContext:
            liveWeatherContext,
        });

      const enhancedInput = `
Farmer's question:
${String(message).trim()}

Farm/crop detection reason:
${reason}

Relevant crops from the question:
${JSON.stringify(
  relevantCrops,
  null,
  2
)}

Answer the farmer's question using the available information.
`;

      // --------------------------------------------------
      // OpenAI Responses API
      // --------------------------------------------------

      let reply = "";

      try {
        const response =
          await openai.responses.create({
            model:
              process.env.OPENAI_CHAT_MODEL ||
              "gpt-5.6-luna",

            instructions,

            input:
              enhancedInput,

            max_output_tokens: 800,
          });

        reply =
          response.output_text ||
          "I could not generate a response right now.";
      } catch (aiError) {
        const isRateLimit =
          aiError?.status === 429 ||
          aiError?.statusCode === 429 ||
          aiError?.code === "rate_limit_exceeded";

        if (!isRateLimit) {
          throw aiError;
        }

        console.warn(
          "⚠️ OpenAI rate limit reached. Using local AYVAM AI fallback for this request."
        );

        reply =
          buildLocalAssistantReply({
            message,
            language,
            selectedFarm,
            selectedCrop,
            weatherContext:
              liveWeatherContext,
          });
      }

      // --------------------------------------------------
      // Return response
      // --------------------------------------------------

      res.json({
        success: true,

        reply,

        language,

        farmContextUsed:
          Boolean(
            selectedFarm
          ),

        selectedFarm:
          selectedFarm || null,

        selectedCrop:
          selectedCrop || null,

        relevantCrops,

        clarificationRequired:
          false,
      });
    } catch (error) {
      console.error("AI Assistant Error:", error);

      const errorDetails = {
        name: error?.name || "UnknownError",
        message: error?.message || String(error),
        status: error?.status || error?.statusCode || null,
        code: error?.code || null,
      };

      console.error(
        "AI Assistant Error Details:",
        JSON.stringify(errorDetails, null, 2)
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to generate an AI assistant response right now. Please try again later.",
      });
    }
  }
);

// ======================================================
// FARM INTELLIGENCE HEALTH CHECK
// ======================================================

app.get(
  "/api/farm-intelligence/health",
  (req, res) => {
    res.json({
      success: true,

      service:
        "AYVAM AI Farm Intelligence",

      status:
        "ready",

      features: [
        "Weather",
        "Irrigation",
        "Crop Monitoring",
        "Disease Risk",
        "Fertilizer Timing",
        "Smart Alerts",
        "Daily Farm Reports",
      ],
    });
  }
);

// ======================================================
// 404 HANDLER
// ======================================================

app.use(
  (req, res) => {
    res.status(404).json({
      success: false,

      message:
        "API endpoint not found.",

      path:
        req.originalUrl,
    });
  }
);

// ======================================================
// GLOBAL ERROR HANDLER
// ======================================================

app.use(
  (error, req, res, next) => {
    console.error(
      "Unhandled Backend Error:",
      error
    );

    if (
      error &&
      error.code ===
        "LIMIT_FILE_SIZE"
    ) {
      return res.status(400).json({
        success: false,

        message:
          "Uploaded file is too large. Maximum size is 10 MB.",
      });
    }

    if (
      error &&
      error.message &&
      error.message.includes(
        "Only JPG"
      )
    ) {
      return res.status(400).json({
        success: false,

        message:
          error.message,
      });
    }

    if (
      error &&
      error.status === 403 &&
      error.message === "Origin not allowed by CORS"
    ) {
      return res.status(403).json({
        success: false,
        message: "Origin not allowed by CORS.",
      });
    }

    res.status(500).json({
      success: false,

      message:
        "An unexpected server error occurred.",
    });
  }
);

// ======================================================
// START SERVER
// ======================================================

app.listen(
  PORT,
  "0.0.0.0",
  () => {
    console.log("");

    console.log(
      "=============================================="
    );

    console.log(
      "🌱 AYVAM AI Backend"
    );

    console.log(
      "=============================================="
    );

    console.log(
      `🚀 Server: http://localhost:${PORT}`
    );

    console.log(
      `📱 LAN test: [http://192.168.43.217](http://192.168.43.217):${PORT}`
    );

    console.log(
      `🌾 Crop database: ${cropData.length} crops`
    );

    console.log(
      "🌐 Multilingual AI: Enabled"
    );

    console.log(
      "🚜 Farm-aware AI: Enabled"
    );

    console.log(
      "🌱 Crop intelligence: Enabled"
    );

    console.log(
      "🏡 Multi-farm support: Enabled"
    );

    console.log(
      "🌧️ Weather intelligence: Enabled"
    );

    console.log(
      "🔬 Disease Detection: Enabled"
    );

    console.log(
      "🌿 Organic Fertilizer: Enabled"
    );

    console.log(
      "🧪 Inorganic Fertilizer: Enabled"
    );

    console.log(
      "⚠️ Fertilization Precautions: Enabled"
    );

    console.log(
      "🔔 Smart Alerts: Enabled"
    );

    console.log(
      "🌅 Daily Farm Report: Enabled"
    );

    console.log(
      "=============================================="
    );

    console.log("");
  }
);