const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");
const {
  analyzeImageWithGemini,
  analyzeImageWithFallbackChain,
  getGeminiConfig,
  getOpenAIConfig,
} = require("./routes/diseaseVision");
const cropData = require("./cropData");
const {
  normalizeCropLanguage,
  localizeRecommendation,
  localizeAdvice,
} = require("./cropAiLocalization");
const { generateChatReplyWithGemini } = require("./chatGemini");
const { createFertilizerGuide } = require("./fertilizerEngine");
const { logDiseaseScan } = require("./services/heatmapService");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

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

const AYVAM_PYTHON =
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

const CROP_PREDICT_SCRIPT =
  path.join(
    AYVAM_ML_DIR,
    "inference",
    "predict_crop.py"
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
  // Native-shell origins (Capacitor Android serves the app from
  // http://localhost with androidScheme:"http"; iOS/Ionic use these).
  "http://localhost",
  "capacitor://localhost",
  "ionic://localhost",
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
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ limit: "15mb", extended: true }));

const backendStatus = {
  success: true,
  message: "AYVAM AI Backend is running",
};

app.get("/", (_req, res) => res.json(backendStatus));
app.get("/api/health", (_req, res) => res.json(backendStatus));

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
const requireFarmer = require("./authRoutes")(app);
require("./locationRoutes")(app);
require("./routes/whatsappRoutes").registerWhatsAppRoutes(app, {
  requireFarmer,
});
require("./routes/alertRoutes").registerAlertRoutes(app, {
  requireFarmer,
  rateLimiter: aiEndpointRateLimiter,
});
require("./routes/diseaseOfflineRoutes").registerDiseaseOfflineRoutes(app, {
  requireFarmer,
});
require("./routes/schemeRoutes").registerSchemeRoutes(app, { requireFarmer });
require("./routes/storeRoutes").registerStoreRoutes(app, { requireFarmer });
require("./routes/communityRoutes").registerCommunityRoutes(app);
require("./routes/mandiRoutes").registerMandiRoutes(app);
require("./whatsappBot").registerWhatsAppBot(app);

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

const localizedChatFallbacks = {
  as: "আপোনাৰ শস্য আৰু খেতিত দেখা সমস্যাটোৰ বিষয়ে কওক। মই পানী, সাৰ, কীট-পতংগ আৰু ৰোগৰ বিষয়ে সহায় কৰিম।",
  bn: "আপনার ফসল এবং ক্ষেতে দেখা সমস্যাটি সম্পর্কে বলুন। আমি পানি, সার, পোকামাকড় ও রোগ নিয়ে সাহায্য করব।",
  brx: "नोंथांनि फसल आरो खेताव नुनाय जेंनानि सोमोन्दै बुं। आं दै, सार, गोरोब आरो रोगनि सोमोन्दै हेफाजाब होगोन।",
  doi: "अपनी फसल ते खेत च दिखदी समस्या दे बारे च दस्सो। मैं पानी, खाद, कीड़े ते रोग बारे मदद करगा।",
  gu: "તમારા પાક અને ખેતરમાં દેખાતી સમસ્યા વિશે જણાવો. હું પાણી, ખાતર, જીવાત અને રોગ વિશે મદદ કરીશ.",
  kn: "ನಿಮ್ಮ ಬೆಳೆ ಮತ್ತು ಹೊಲದಲ್ಲಿ ಕಾಣುತ್ತಿರುವ ಸಮಸ್ಯೆಯನ್ನು ತಿಳಿಸಿ. ನೀರು, ಗೊಬ್ಬರ, ಕೀಟಗಳು ಮತ್ತು ರೋಗಗಳ ಕುರಿತು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.",
  ks: "پنٛنہِ فصل تہٕ کھیتس منز نظر گژھان والی مسلہٕ متعلق وُچھِو۔ مےٚ آب، کھاد، کیڑن تہٕ بیماریو متعلق مدد کرِ۔",
  kok: "तुमच्या पिकाची आनी शेतांत दिसपी समस्येची माहिती दिवची. उदक, खत, कीड आनी रोगांविशीं हांव मदत करतलों.",
  mai: "अपन फसल आ खेतमे देखाइत समस्याक बारेमे बताउ। हम पानि, खाद, कीट आ रोगक विषयमे सहायता करब।",
  ml: "നിങ്ങളുടെ വിളയും വയലിൽ കാണുന്ന പ്രശ്നവും പറയുക. വെള്ളം, വളം, കീടങ്ങൾ, രോഗങ്ങൾ എന്നിവയിൽ സഹായിക്കാം.",
  mni: "ꯅꯍꯥꯛꯀꯤ ꯀꯣꯔꯞ ꯑꯃꯁꯨꯡ ꯂꯩꯐꯝꯗ ꯎꯕ ꯄ꯭ꯔꯣꯕ꯭ꯂꯦꯝ ꯄꯤꯌꯨ। ꯏꯁꯤꯡ, ꯃꯈꯣꯡ, ꯄꯨꯡꯁꯤ ꯑꯃꯁꯨꯡ ꯂꯥꯏꯕ ꯃꯇꯥꯡꯗ ꯃꯇꯦꯡ ꯄꯤꯒꯅꯤ।",
  mr: "तुमचे पीक आणि शेतात दिसणाऱ्या समस्येबद्दल सांगा. पाणी, खत, कीड आणि रोगांविषयी मदत करेन.",
  ne: "आफ्नो बाली र खेतमा देखिएको समस्याबारे बताउनुहोस्। पानी, मल, कीरा र रोगबारे सहयोग गर्छु।",
  or: "ଆପଣଙ୍କ ଫସଲ ଏବଂ କ୍ଷେତରେ ଦେଖାଯାଉଥିବା ସମସ୍ୟା ବିଷୟରେ କୁହନ୍ତୁ। ପାଣି, ସାର, କୀଟ ଓ ରୋଗ ବିଷୟରେ ସହାୟତା କରିବି।",
  pa: "ਆਪਣੀ ਫ਼ਸਲ ਅਤੇ ਖੇਤ ਵਿੱਚ ਦਿਖ ਰਹੀ ਸਮੱਸਿਆ ਬਾਰੇ ਦੱਸੋ। ਮੈਂ ਪਾਣੀ, ਖਾਦ, ਕੀੜਿਆਂ ਅਤੇ ਬਿਮਾਰੀਆਂ ਬਾਰੇ ਮਦਦ ਕਰਾਂਗਾ।",
  sa: "स्वकीयस्य सस्यस्य क्षेत्रे दृश्यायाः समस्यायाः च विषये वदतु। जलस्य, उर्वरकस्य, कीटानां रोगाणां च विषये सहायं करिष्यामि।",
  sat: "ᱟᱢᱟᱜ ᱥᱟᱥᱭ ᱟᱨ ᱵᱟᱦᱟᱞᱤ ᱨᱮ ᱧᱮᱞᱚᱜ ᱜᱟᱞᱛᱤ ᱵᱟᱵᱚᱛ ᱵᱟᱲᱟᱭ ᱢᱮ। ᱫᱟᱜ, ᱠᱷᱟᱫ, ᱠᱤᱴᱟᱹ ᱟᱨ ᱨᱚᱜ ᱵᱟᱵᱚᱛ ᱜᱚᱲᱚᱣᱟ।",
  sd: "پنهنجي فصل ۽ ٻنيءَ ۾ نظر ايندڙ مسئلي بابت ٻڌايو. مان پاڻي، ڀاڻ، جيتن ۽ بيمارين بابت مدد ڪندس۔",
  ur: "اپنی فصل اور کھیت میں نظر آنے والے مسئلے کے بارے میں بتائیں۔ میں پانی، کھاد، کیڑوں اور بیماریوں کے بارے میں مدد کروں گا۔",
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
  language = "en",
}) {
  const selectedCategory = normalizeCropText(preferredCategory);
  const langCode = String(language || "en").trim().toLowerCase().split("-")[0];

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
    const enItem = {
      ...item,
      rank: index + 1,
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
    return localizeRecommendation(enItem, crop, langCode);
  });

  const hasNPK =
    soilN !== undefined && soilN !== null && soilN !== "" &&
    soilP !== undefined && soilP !== null && soilP !== "" &&
    soilK !== undefined && soilK !== null && soilK !== "";

  const advice = localizeAdvice(
    {
      hasNpk: hasNPK,
      weatherAvailable: !!weather,
      topCropName: recommendations.length > 0 ? recommendations[0].cropName : "",
      hasRecommendations: recommendations.length > 0,
    },
    langCode
  );
  return {
    recommendations,
    ...advice,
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
        language,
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
  const targetLanguageCode =
    Object.prototype.hasOwnProperty.call(languageNames, language)
      ? language
      : "en";
  const languageName = languageNames[targetLanguageCode];
  const languageInstruction =
    `CRITICAL REQUIREMENT: You MUST generate the entire output (including disease identification, causes, organic/chemical treatment steps, preventative care, and dosage guidelines) strictly in the target language: ${languageName} (${targetLanguageCode}). Do NOT default to English.`;

  return `
You are AYVAM AI, a specialized agricultural image-analysis assistant.

Analyze the uploaded crop or plant image and provide a cautious agricultural assessment.

${languageInstruction}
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
// AYVAM CROP MODEL HELPERS
// ======================================================

function getDiseaseCropContext(farmContext) {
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

  if (cropText.includes("cotton")) {
    return "cotton";
  }

  if (
    cropText.includes("chilli") ||
    cropText.includes("chili")
  ) {
    return "chilli";
  }

  return "other";
}

async function runAyvamModel(
  scriptPath,
  cropName,
  imageBuffer,
  originalName,
  scriptArgs = []
) {
  if (!fs.existsSync(AYVAM_PYTHON)) {
    throw new Error(
      `AYVAM ${cropName} Python runtime was not found: ${AYVAM_PYTHON}`
    );
  }

  if (!fs.existsSync(scriptPath)) {
    throw new Error(
      `AYVAM ${cropName} prediction script was not found: ${scriptPath}`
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
        AYVAM_PYTHON,
        [
          scriptPath,
          ...scriptArgs,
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
        `AYVAM ${cropName} model returned no output.`
      );
    }

    let result;

    try {
      result = JSON.parse(output);
    } catch (parseError) {
      throw new Error(
        `AYVAM ${cropName} model returned invalid JSON.`
      );
    }

    if (!result?.success) {
      throw new Error(
        result?.message ||
          `AYVAM ${cropName} model prediction failed.`
      );
    }

    return result;
  } finally {
    await fs.promises
      .unlink(temporaryImagePath)
      .catch(() => {});
  }
}

async function runAyvamRiceModel(imageBuffer, originalName) {
  return runAyvamModel(
    RICE_PREDICT_SCRIPT,
    "Rice",
    imageBuffer,
    originalName
  );
}

async function runAyvamCropModel(
  crop,
  imageBuffer,
  originalName
) {
  return runAyvamModel(
    CROP_PREDICT_SCRIPT,
    crop,
    imageBuffer,
    originalName,
    [crop]
  );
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

function buildAyvamCropDiseaseResult(
  prediction,
  crop
) {
  const disease =
    String(prediction?.disease || "Unable to determine");
  const confidence = Math.max(
    0,
    Math.min(
      100,
      Number(prediction?.confidence) || 0
    )
  );
  const normalizedDisease = disease.toLowerCase();
  const isHealthy = normalizedDisease.includes("healthy");
  const isPest =
    normalizedDisease.includes("mite") ||
    normalizedDisease.includes("thrip") ||
    normalizedDisease.includes("jassid");
  const isDeficiency =
    normalizedDisease.includes("nutritional");
  const isKnownDisease =
    normalizedDisease.includes("bacterial blight") ||
    normalizedDisease.includes("curl virus") ||
    normalizedDisease.includes("cercospora") ||
    normalizedDisease.includes("powdery mildew");
  const status =
    confidence < 80
      ? "uncertain"
      : isHealthy
        ? "healthy"
        : isPest
          ? "possible_pest"
          : isDeficiency
            ? "possible_deficiency"
            : isKnownDisease
              ? "possible_disease"
              : "uncertain";
  const cropLabel =
    crop === "chilli" ? "Chilli" : "Cotton";

  return normalizeDiseaseResult({
    status,
    disease,
    confidence,
    summary:
      status === "uncertain"
        ? `The AYVAM ${cropLabel} model's closest known class is ${disease}. This result is uncertain and needs field inspection.`
        : `The AYVAM ${cropLabel} image-screening model matched the image to ${disease} with ${confidence.toFixed(2)}% model confidence. This is not a laboratory diagnosis.`,
    symptoms: [],
    possibleCauses: [],
    recommendedActions: [
      "Inspect several plants and compare symptoms across the field before taking action.",
      "For serious or spreading symptoms, confirm with a local agricultural extension specialist.",
      "Do not make a pesticide or fertilizer decision from this image result alone.",
    ],
    prevention: [
      "Use locally recommended crop-management and integrated pest-management practices.",
    ],
    precautions: [
      `The ${cropLabel} model only recognizes its listed training classes and may not recognize other diseases, pests, nutrient problems, or image types.`,
      "Model confidence is not a calibrated probability; verify important decisions with local agricultural guidance.",
    ],
  });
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
        getDiseaseCropContext(
          farmContext
        );

      if (!["rice", "cotton", "chilli"].includes(cropContext)) {
        const cropRequired =
          cropContext === "unknown";

        return res.json({
          success: true,

          result:
            normalizeDiseaseResult({
              status: "uncertain",
              disease:
                cropRequired
                  ? "Crop selection required"
                  : "Crop model not available",
              confidence: 0,
              summary:
                cropRequired
                  ? "Select a crop before using image screening."
                  : "AYVAM image screening currently supports Rice, Cotton, and Chilli only. A model for the selected crop is not available.",
              symptoms: [],
              possibleCauses: [],
              recommendedActions: [
                cropRequired
                  ? "Select Rice, Cotton, or Chilli to use the available crop-specific model."
                  : "Do not use another crop's model to assess this image.",
              ],
              prevention: [],
              precautions: [
                "Only the selected crop-specific model may be used for image screening.",
              ],
            }),

          farmContextUsed:
            Boolean(farmContext),

          language,

          model:
            "AYVAM crop-specific MobileNetV2",
        });
      }

      // --------------------------------------------------
      // AYVAM crop-specific ML inference (guest-friendly: no auth
      // middleware on this route, so pre-login scans work online too).
      // If the local Python model cannot run, fall back to Gemini cloud
      // vision when GEMINI_API_KEY is configured, and always report the
      // exact underlying reason instead of a generic failure.
      // --------------------------------------------------

      let prediction = null;
      let modelFailureReason = "";
      try {
        prediction =
          cropContext === "rice"
            ? await runAyvamRiceModel(
                req.file.buffer,
                req.file.originalname
              )
            : await runAyvamCropModel(
                cropContext,
                req.file.buffer,
                req.file.originalname
              );
      } catch (modelError) {
        // Keep only the first meaningful line: TensorFlow/Python stderr can
        // be dozens of lines of platform warnings that would otherwise bloat
        // every fallbackReason we return.
        const rawFailure = String(
          modelError?.message || modelError || "AYVAM model inference failed."
        );
        const meaningfulLines = rawFailure
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(
            (line) =>
              line &&
              !/^(I|W)\d{4}\s/.test(line) &&
              !/^WARNING:/.test(line) &&
              !/oneDNN|TensorFlow binary is optimized|enable the following instructions|rebuild TensorFlow/.test(
                line,
              ),
          );
        modelFailureReason = (
          meaningfulLines[0] || "AYVAM model inference failed."
        ).slice(0, 300);
        console.error(
          `AYVAM ${cropContext} model failed; trying cloud vision fallback. Reason: ${modelFailureReason}`
        );

        // Graceful provider chain: Gemini -> OpenAI -> rule-based symptom
        // guidance. analyzeImageWithFallbackChain never throws, so the
        // farmer always gets a screening result instead of a bare 500.
        const cloud = await analyzeImageWithFallbackChain({
          imageBuffer: req.file.buffer,
          mimeType: req.file.mimetype,
          language,
          crop: cropContext,
        });
        const cloudFailureReason = cloud.failures?.length
          ? ` ${cloud.failures.join(" ")}`
          : "";
        return res.json({
          success: true,
          result: {
            ...normalizeDiseaseResult(cloud.result),
            diagnosisSource: cloud.diagnosisSource,
            fallbackReason: `Backend ML model unavailable (${modelFailureReason}); used ${cloud.model} instead.${cloudFailureReason}`,
          },
          farmContextUsed: Boolean(farmContext),
          language,
          model: cloud.model,
          diagnosisSource: cloud.diagnosisSource,
          provider: cloud.provider,
          fallbackReason: `Backend ML model unavailable (${modelFailureReason}); used ${cloud.model} instead.${cloudFailureReason}`,
        });
      }

      // --------------------------------------------------
      // Build farmer-facing result
      // --------------------------------------------------

      const normalizedResult =
        cropContext === "rice"
          ? buildAyvamRiceDiseaseResult(
              prediction,
              language
            )
          : buildAyvamCropDiseaseResult(
              prediction,
              cropContext
            );

      if (
        ["possible_disease", "possible_pest"].includes(
          normalizedResult.status
        ) &&
        farmContext
      ) {
        try {
          logDiseaseScan({
            crop: cropContext,
            diseaseId: prediction.disease,
            lat: farmContext.latitude ?? farmContext.lat,
            lng:
              farmContext.longitude ??
              farmContext.lng ??
              farmContext.lon,
          });
        } catch (heatmapError) {
          console.error(
            "Could not record anonymized disease scan:",
            heatmapError.message
          );
        }
      }

      // --------------------------------------------------
      // Return result
      // --------------------------------------------------

      res.json({
        success: true,

        result: {
          ...normalizedResult,
          diagnosisSource: "backend-model",
        },

        farmContextUsed:
          Boolean(
            farmContext
          ),

        language,

        model:
          prediction.model ||
          "AYVAM crop-specific MobileNetV2 (backend)",

        diagnosisSource: "backend-model",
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

      const reason =
        error && error.cause
          ? String(error.cause)
          : error && error.message
            ? String(error.message)
            : "Unknown server error while running the crop model.";
      const geminiConfigured = getGeminiConfig().configured;
      const openaiConfigured = getOpenAIConfig().configured;
      return res.status(500).json({
        success: false,
        code:
          (error && error.code) || "DISEASE_ANALYSIS_FAILED",
        message: `Unable to analyze the crop image on the server. Reason: ${reason}`,
        reason,
        geminiConfigured,
        openaiConfigured,
        hint:
          "If the Python model is unavailable, set GEMINI_API_KEY or OPENAI_API_KEY on the backend to enable cloud vision; otherwise the rule-based/offline analyzer is used automatically.",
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

function buildLocalFarmReport({ farm, crop, weather, alerts }) {
  const summary = getDailyWeatherSummary(weather);
  const overallStatus = alerts.some(
    (alert) => alert.severity === "high"
  )
    ? "urgent"
    : alerts.some((alert) => alert.severity === "medium")
      ? "attention"
      : "normal";
  const weatherSummary = summary.available
    ? `Temperature: ${summary.temperature ?? "not available"}°C. Humidity: ${summary.humidity ?? "not available"}%. Rain probability: ${summary.rainProbability}%. Expected rain: ${summary.expectedRain} mm.`
    : "Live weather data is unavailable. Check local conditions before weather-sensitive farm work.";
  const priorityAlert = alerts.find(
    (alert) =>
      alert.severity === "high" ||
      alert.severity === "medium"
  );
  const cropName = crop?.name || farm?.crop || "your crop";

  return {
    reportTitle: `${farm?.name || "Farm"} Daily Farm Report`,
    weatherSummary,
    overallStatus,
    alerts,
    todayActions: alerts.map((alert) => ({
      title: alert.title,
      description: alert.action,
    })),
    irrigationAdvice: summary.available
      ? summary.rainProbability >= 70 || summary.expectedRain >= 10
        ? "Rain is likely. Check soil moisture and avoid unnecessary irrigation."
        : "Check soil moisture and crop stage before irrigating."
      : "Weather data is unavailable. Check field soil moisture before irrigating.",
    fertilizerAdvice: summary.available &&
      (summary.rainProbability >= 60 || summary.expectedRain >= 5)
        ? "Rain may reduce fertilizer-use efficiency. Delay non-essential fertilizer application until conditions are suitable."
        : "Base fertilizer decisions on soil-test results, crop stage and local recommendations.",
    diseaseRiskAdvice: summary.available && summary.humidity >= 75
      ? "High humidity can increase moisture-related disease risk. Inspect leaves and maintain field drainage."
      : "Inspect crops regularly for symptoms; this weather summary alone cannot diagnose disease.",
    cropAdvice: `Monitor ${cropName} growth and follow locally recommended crop-management practices.`,
    monitoringAdvice: [
      `Inspect ${cropName} for changes in leaf colour, pests or disease symptoms.`,
      "Check soil moisture and drainage before irrigation or other field work.",
    ],
    noUrgentAction: !alerts.some(
      (alert) => alert.severity === "high"
    ),
    todayPriority:
      priorityAlert?.action ||
      `Continue regular monitoring of ${cropName}.`,
    dailySummary:
      `${overallStatus === "normal" ? "No urgent rule-based alerts" : "Farm conditions need attention"} for ${farm?.name || "your farm"}. ${weatherSummary}`,
    generalAdvice: [
      "Verify field conditions before acting on weather-based guidance.",
      "Use soil tests and local agricultural recommendations for fertilizer decisions.",
      "The AYVAM rice disease model supports rice only and does not replace field diagnosis.",
    ],
    importantNote:
      "These recommendations are generated from AYVAM crop data and farm rules, not a generative AI model. Confirm important decisions with local agricultural guidance.",
  };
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

      const report = buildLocalFarmReport({
        farm,
        crop: cropInfo,
        weather,
        alerts: ruleAlerts,
      });

      res.json({
        success: true,

        alerts: ruleAlerts,

        ruleAlerts,

        report,

        farm,

        crop:
          cropInfo,

        weather,

        language,

        generatedAt:
          new Date().toISOString(),

        aiEnhanced:
          false,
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

      const alerts = buildSmartAlerts({
        farm,
        crop: cropInfo,
        weather,
      });
      const report = buildLocalFarmReport({
        farm,
        crop: cropInfo,
        weather,
        alerts,
      });

      res.json({
        success: true,

        report,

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

      const intelligence = buildLocalFarmReport({
        farm,
        crop,
        weather,
        alerts: ruleAlerts,
      });

      res.json({
        success: true,

        farm,

        crop,

        weather,

        alerts:
          ruleAlerts,

        intelligence,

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
// LOCAL FARM ASSISTANT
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

    if (language === "ta") {
      return "வணக்கம்! நான் AYVAM AI. உங்கள் பயிர், பாசனம், வானிலை, உரம் அல்லது பூச்சி/நோய் குறித்து கேளுங்கள்.";
    }

    return "Hello! I am AYVAM AI. You can ask about your crop, irrigation, weather, fertilizer, pests or diseases.";
  }

  const farmName =
    selectedFarm?.name ||
    (language === "te"
      ? "మీ పొలం"
      : language === "hi"
        ? "आपका खेत"
        : language === "ta"
          ? "உங்கள் பண்ணை"
          : "your farm");

  const cropName =
    selectedCrop?.name ||
    selectedFarm?.crop ||
    (language === "te"
      ? "మీ పంట"
      : language === "hi"
        ? "आपकी फसल"
        : language === "ta"
          ? "உங்கள் பயிர்"
          : "your crop");

  const wantsCropRecommendation =
    query.includes("best crop") ||
    query.includes("which crop") ||
    query.includes("what crop") ||
    query.includes("crop recommendation") ||
    query.includes("recommend a crop") ||
    query.includes("what should i grow") ||
    query.includes("what should i plant") ||
    query.includes("ఏ పంట") ||
    query.includes("எந்த பயிர்") ||
    query.includes("कौन सी फसल");

  if (wantsCropRecommendation) {
    if (!selectedFarm) {
      if (language === "te") {
        return "తగిన పంటలను పోల్చడానికి ముందుగా ప్రదేశం, నేల మరియు నీటి వివరాలతో ఒక పొలాన్ని జోడించండి లేదా ఎంచుకోండి.";
      }
      if (language === "hi") {
        return "उपयुक्त फसलों की तुलना के लिए पहले स्थान, मिट्टी और पानी की जानकारी सहित खेत जोड़ें या चुनें।";
      }
      if (language === "ta") {
        return "பொருத்தமான பயிர்களை ஒப்பிடுவதற்கு முன் இடம், மண் மற்றும் நீர் விவரங்களுடன் ஒரு பண்ணையைச் சேர்க்கவும் அல்லது தேர்ந்தெடுக்கவும்.";
      }
      return "Add or select a farm first, including its location, soil and water availability, so AYVAM can compare suitable crops.";
    }

    const recommendation = buildLocalCropRecommendation({
      farm: selectedFarm,
      weather: weatherContext,
      season: selectedFarm.season,
      waterAvailability: selectedFarm.waterAvailability,
      language,
    });
    const options = recommendation.recommendations
      .slice(0, 3)
      .map(
        (item) =>
          `${item.rank}. ${item.cropName} (${item.suitabilityScore}/100): ${item.reason}`
      )
      .join("\n");

    if (language === "te" || language === "hi" || language === "ta") {
      const localizedOptions = recommendation.recommendations
        .slice(0, 3)
        .map(
          (item) =>
            `${item.rank}. ${item.cropName} (${item.suitabilityScore}/100)`
        )
        .join("\n");
      if (language === "te") {
        return `మీ పొలం మరియు అందుబాటులో ఉన్న వివరాల ఆధారంగా పంటల అనుకూలత స్కోర్లు:\n${localizedOptions}\n\nఇవి స్థానిక అనుకూలత స్కోర్లు మాత్రమే; దిగుబడి హామీ కావు. మరింత సరైన పోలిక కోసం నేల మరియు నీటి వివరాలను జోడించండి.`;
      }
      if (language === "hi") {
        return `आपके खेत और उपलब्ध जानकारी के आधार पर फसलों के उपयुक्तता स्कोर:\n${localizedOptions}\n\nये स्थानीय उपयुक्तता स्कोर हैं, उपज की गारंटी नहीं। बेहतर तुलना के लिए मिट्टी और पानी की जानकारी जोड़ें।`;
      }
      return `உங்கள் பண்ணை மற்றும் கிடைத்த தகவல்களின் அடிப்படையில் பயிர்களின் பொருத்த மதிப்பெண்கள்:\n${localizedOptions}\n\nஇவை உள்ளூர் பொருத்த மதிப்பெண்கள் மட்டுமே; மகசூல் உறுதி அல்ல. சிறந்த ஒப்பீட்டிற்கு மண் மற்றும் நீர் விவரங்களைச் சேர்க்கவும்.`;
    }

    return `${recommendation.overallAdvice}\n\n${options}\n\n${recommendation.soilTestingAdvice} These are local suitability scores, not yield guarantees. Add soil and water details for a more tailored comparison.`;
  }

  const wantsWeather =
    query.includes("weather") ||
    query.includes("rain") ||
    query.includes("temperature") ||
    query.includes("humidity") ||
    query.includes("వాతావరణ") ||
    query.includes("వర్ష") ||
    query.includes("मौसम") ||
    query.includes("बारिश") ||
    query.includes("வானிலை") ||
    query.includes("மழை");

  const wantsIrrigation =
    query.includes("irrigat") ||
    query.includes("water") ||
    query.includes("నీరు") ||
    query.includes("పారుదల") ||
    query.includes("सिंचाई") ||
    query.includes("पानी") ||
    query.includes("பாசனம்") ||
    query.includes("நீர்");

  if (weather.available && (wantsWeather || wantsIrrigation)) {
    const notAvailable =
      language === "te"
        ? "అందుబాటులో లేదు"
        : language === "hi"
          ? "उपलब्ध नहीं"
          : language === "ta"
            ? "கிடைக்கவில்லை"
            : "not available";
    const temp =
      weather.temperature !== null
        ? `${weather.temperature}°C`
        : notAvailable;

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
      const localizedAdvice =
        weather.rainProbability >= 70 || weather.expectedRain >= 10
          ? "అవసరం లేని నీటిపారుదలను నివారించి, నీరు పెట్టే ముందు నేల తేమను పరిశీలించండి."
          : weather.rainProbability >= 40 || weather.expectedRain > 0
            ? "వర్షం వచ్చే అవకాశం ఉన్నందున నీటిపారుదలకు ముందు నేల తేమను పరిశీలించండి."
            : "నేల తేమ మరియు పంట దశను బట్టి నీటిపారుదల నిర్ణయించండి.";
      return `🌧️ ${farmName} కోసం ప్రస్తుత వాతావరణం:\n- ఉష్ణోగ్రత: ${temp}\n- వర్షం వచ్చే అవకాశం: ${rain}\n- అంచనా వర్షపాతం: ${expectedRain}\n\n🌾 ${cropName} నీటిపారుదల:\n- ${localizedAdvice}\n\nపొలంలోని నిజమైన నేల తేమను కూడా పరిశీలించండి.`;
    }

    if (language === "hi") {
      const localizedAdvice =
        weather.rainProbability >= 70 || weather.expectedRain >= 10
          ? "अनावश्यक सिंचाई से बचें और पानी देने से पहले मिट्टी की नमी जांचें।"
          : weather.rainProbability >= 40 || weather.expectedRain > 0
            ? "बारिश की संभावना है, इसलिए सिंचाई से पहले मिट्टी की नमी जांचें।"
            : "मिट्टी की नमी और फसल की अवस्था देखकर सिंचाई तय करें।";
      return `🌧️ ${farmName} का वर्तमान मौसम:\n- तापमान: ${temp}\n- बारिश की संभावना: ${rain}\n- अनुमानित वर्षा: ${expectedRain}\n\n🌾 ${cropName} की सिंचाई:\n- ${localizedAdvice}\n\nसिंचाई से पहले खेत की वास्तविक मिट्टी की नमी भी जांचें।`;
    }

    if (language === "ta") {
      const localizedAdvice =
        weather.rainProbability >= 70 || weather.expectedRain >= 10
          ? "தேவையற்ற பாசனத்தைத் தவிர்த்து, நீர் பாய்ச்சுவதற்கு முன் மண்ணின் ஈரப்பதத்தைச் சரிபார்க்கவும்."
          : weather.rainProbability >= 40 || weather.expectedRain > 0
            ? "மழைக்கு வாய்ப்பு இருப்பதால் பாசனத்திற்கு முன் மண்ணின் ஈரப்பதத்தைச் சரிபார்க்கவும்."
            : "மண்ணின் ஈரப்பதம் மற்றும் பயிரின் வளர்ச்சி நிலையைப் பார்த்து பாசனத்தைத் தீர்மானிக்கவும்.";
      return `🌧️ ${farmName} தற்போதைய வானிலை:\n- வெப்பநிலை: ${temp}\n- மழை வாய்ப்பு: ${rain}\n- எதிர்பார்க்கப்படும் மழை: ${expectedRain}\n\n🌾 ${cropName} பாசனம்:\n- ${localizedAdvice}\n\nபாசனத்திற்கு முன் வயலின் உண்மையான மண் ஈரப்பதத்தையும் சரிபார்க்கவும்.`;
    }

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
  // This runs before the generic farm-context response so status questions
  // receive a useful answer without a remote language model.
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
    query.includes("ఈ రోజు నా పొలంలో") ||
    query.includes("என் பண்ணை நிலை");

  if (wantsFarmStatus && (selectedFarm || selectedCrop)) {
    const statusUnavailable =
      language === "te"
        ? "అందుబాటులో లేదు"
        : language === "hi"
          ? "उपलब्ध नहीं"
          : language === "ta"
            ? "கிடைக்கவில்லை"
            : "not available";
    const irrigationMethod =
      selectedFarm?.irrigation ||
      (language === "te"
        ? "పేర్కొనలేదు"
        : language === "hi"
          ? "उल्लेख नहीं किया गया"
          : language === "ta"
            ? "குறிப்பிடப்படவில்லை"
            : "Not specified");

    const temperature =
      weather.temperature !== null
        ? `${weather.temperature}°C`
        : statusUnavailable;

    const rainProbability =
      weather.rainProbability !== null
        ? `${weather.rainProbability}%`
        : statusUnavailable;

    const expectedRain =
      weather.expectedRain !== null
        ? `${weather.expectedRain} mm`
        : statusUnavailable;

    const priorities = [];
    const watchItems = [];
    const localizedStatusLines = {
      te: {
        "Rain is likely. Check soil moisture and avoid unnecessary irrigation.": "వర్షం వచ్చే అవకాశం ఉంది. నేల తేమను పరిశీలించి, అవసరం లేని నీటిపారుదలను నివారించండి.",
        "Heavy-rain risk: check drainage and standing water.": "భారీ వర్షం ప్రమాదం ఉంది: నీటి పారుదల మరియు నిలిచిన నీటిని పరిశీలించండి.",
        "Rain is possible. Check soil moisture before irrigation.": "వర్షం పడవచ్చు. నీటిపారుదలకు ముందు నేల తేమను పరిశీలించండి.",
        "Possible rainfall: monitor field moisture and drainage.": "వర్షం వచ్చే అవకాశం ఉంది: పొలంలోని తేమ మరియు నీటి పారుదలను గమనించండి.",
        "Check soil moisture and crop stage before deciding irrigation.": "నీటిపారుదల నిర్ణయించే ముందు నేల తేమ మరియు పంట దశను పరిశీలించండి.",
        "High temperature: monitor crop condition and soil moisture.": "అధిక ఉష్ణోగ్రత: పంట స్థితి మరియు నేల తేమను గమనించండి.",
        "Weather data is not currently available. Check local field conditions before irrigation or other weather-sensitive work.": "ప్రస్తుతం వాతావరణ సమాచారం అందుబాటులో లేదు. నీటిపారుదల లేదా వాతావరణంపై ఆధారపడే పనులకు ముందు పొలం పరిస్థితిని పరిశీలించండి.",
        "Monitor crop colour, growth, pests or disease symptoms, and standing water/drainage conditions.": "పంట రంగు, ఎదుగుదల, పురుగు లేదా వ్యాధి లక్షణాలు, నిలిచిన నీరు మరియు నీటి పారుదలను గమనించండి.",
        "Continue monitoring soil moisture, crop growth, and pest or disease symptoms.": "నేల తేమ, పంట ఎదుగుదల, పురుగు లేదా వ్యాధి లక్షణాలను గమనిస్తూ ఉండండి.",
      },
      hi: {
        "Rain is likely. Check soil moisture and avoid unnecessary irrigation.": "बारिश की संभावना है। मिट्टी की नमी जांचें और अनावश्यक सिंचाई से बचें।",
        "Heavy-rain risk: check drainage and standing water.": "भारी बारिश का जोखिम: जल निकासी और खेत में जमा पानी जांचें।",
        "Rain is possible. Check soil moisture before irrigation.": "बारिश हो सकती है। सिंचाई से पहले मिट्टी की नमी जांचें।",
        "Possible rainfall: monitor field moisture and drainage.": "बारिश की संभावना है: खेत की नमी और जल निकासी पर नज़र रखें।",
        "Check soil moisture and crop stage before deciding irrigation.": "सिंचाई तय करने से पहले मिट्टी की नमी और फसल की अवस्था जांचें।",
        "High temperature: monitor crop condition and soil moisture.": "तापमान अधिक है: फसल की स्थिति और मिट्टी की नमी पर नज़र रखें।",
        "Weather data is not currently available. Check local field conditions before irrigation or other weather-sensitive work.": "मौसम की जानकारी अभी उपलब्ध नहीं है। सिंचाई या मौसम पर निर्भर काम से पहले खेत की स्थिति जांचें।",
        "Monitor crop colour, growth, pests or disease symptoms, and standing water/drainage conditions.": "फसल का रंग, वृद्धि, कीट या रोग के लक्षण, जमा पानी और जल निकासी जांचें।",
        "Continue monitoring soil moisture, crop growth, and pest or disease symptoms.": "मिट्टी की नमी, फसल की वृद्धि और कीट या रोग के लक्षणों पर नज़र रखें।",
      },
      ta: {
        "Rain is likely. Check soil moisture and avoid unnecessary irrigation.": "மழைக்கு வாய்ப்பு உள்ளது. மண்ணின் ஈரப்பதத்தைச் சரிபார்த்து தேவையற்ற பாசனத்தைத் தவிர்க்கவும்.",
        "Heavy-rain risk: check drainage and standing water.": "கனமழை அபாயம்: நீர் வடிகால் மற்றும் தேங்கிய நீரைச் சரிபார்க்கவும்.",
        "Rain is possible. Check soil moisture before irrigation.": "மழை பெய்யக்கூடும். பாசனத்திற்கு முன் மண்ணின் ஈரப்பதத்தைச் சரிபார்க்கவும்.",
        "Possible rainfall: monitor field moisture and drainage.": "மழைக்கு வாய்ப்புள்ளது: வயல் ஈரப்பதம் மற்றும் நீர் வடிகாலைக் கண்காணிக்கவும்.",
        "Check soil moisture and crop stage before deciding irrigation.": "பாசனத்தைத் தீர்மானிக்கும் முன் மண்ணின் ஈரப்பதம் மற்றும் பயிரின் வளர்ச்சி நிலையைச் சரிபார்க்கவும்.",
        "High temperature: monitor crop condition and soil moisture.": "வெப்பநிலை அதிகம்: பயிரின் நிலை மற்றும் மண்ணின் ஈரப்பதத்தைக் கண்காணிக்கவும்.",
        "Weather data is not currently available. Check local field conditions before irrigation or other weather-sensitive work.": "வானிலைத் தகவல் தற்போது கிடைக்கவில்லை. பாசனம் அல்லது வானிலையைச் சார்ந்த பணிக்கு முன் வயல் நிலையைச் சரிபார்க்கவும்.",
        "Monitor crop colour, growth, pests or disease symptoms, and standing water/drainage conditions.": "பயிரின் நிறம், வளர்ச்சி, பூச்சி அல்லது நோய் அறிகுறிகள், தேங்கிய நீர் மற்றும் வடிகால் நிலையை கவனிக்கவும்.",
        "Continue monitoring soil moisture, crop growth, and pest or disease symptoms.": "மண்ணின் ஈரப்பதம், பயிரின் வளர்ச்சி, பூச்சி அல்லது நோய் அறிகுறிகளைக் கண்காணிக்கவும்.",
      },
    };
    const localizeStatusLine = (line) =>
      localizedStatusLines[language]?.[line] || line;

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
${priorities.map((item) => `- ${localizeStatusLine(item)}`).join("\n")}

⚠️ గమనించాల్సినవి:
${watchItems.map((item) => `- ${localizeStatusLine(item)}`).join("\n")}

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
${priorities.map((item) => `- ${localizeStatusLine(item)}`).join("\n")}

⚠️ ध्यान दें:
${watchItems.map((item) => `- ${localizeStatusLine(item)}`).join("\n")}

यह स्थिति उपलब्ध मौसम पूर्वानुमान और आपके खेत की जानकारी पर आधारित है। कार्रवाई से पहले वास्तविक खेत की स्थिति भी जांचें।`;
    }

    if (language === "ta") {
      return `🌾 ${farmName} — இன்றைய பண்ணை நிலை:\n\n🌱 பயிர்: ${cropName}\n💧 பாசன முறை: ${irrigationMethod}\n\n🌧️ வானிலை:\n- வெப்பநிலை: ${temperature}\n- மழை வாய்ப்பு: ${rainProbability}\n- எதிர்பார்க்கப்படும் மழை: ${expectedRain}\n\n📋 இன்றைய முன்னுரிமைகள்:\n${priorities.map((item) => `- ${localizeStatusLine(item)}`).join("\n")}\n\n⚠️ கவனிக்க வேண்டியவை:\n${watchItems.map((item) => `- ${localizeStatusLine(item)}`).join("\n")}\n\nஇந்த நிலை கிடைத்துள்ள வானிலை முன்னறிவிப்பு மற்றும் உங்கள் பண்ணைத் தகவல்களின் அடிப்படையில் அமைந்தது. நடவடிக்கை எடுப்பதற்கு முன் வயலின் உண்மையான நிலையைச் சரிபார்க்கவும்.`;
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

    if (language === "ta") {
      return `${farmName} பண்ணையில் ${cropName} பற்றிய உதவிக்கு நான் தயாராக இருக்கிறேன்.\n\nஉங்கள் பிரச்சினையைச் சற்றே விரிவாகக் கூறுங்கள், உதாரணமாக:\n- பயிர் வளர்ச்சி\n- பாசனம்\n- உரம்\n- பூச்சி அல்லது நோய் அறிகுறிகள்\n- வானிலை தாக்கம்`;
    }

    return `I can help with ${cropName} on ${farmName}.

Please describe the problem in a little more detail, for example:
- crop growth
- irrigation
- fertilizer
- pest or disease symptoms
- weather impact`;
  }

  if (language === "te") {
    return "పంట నిర్వహణ, నీటిపారుదల, వాతావరణం, ఎరువులు, పురుగులు మరియు వ్యాధుల గురించి సహాయం చేయగలను. మీ పంట, ప్రదేశం మరియు మీరు గమనించిన సమస్యను చెప్పండి.";
  }
  if (language === "hi") {
    return "मैं फसल प्रबंधन, सिंचाई, मौसम, उर्वरक, कीट और रोगों में सहायता कर सकता हूँ। अपनी फसल, स्थान और दिखाई दे रही समस्या बताएं।";
  }
  if (language === "ta") {
    return "பயிர் மேலாண்மை, பாசனம், வானிலை, உரம், பூச்சிகள் மற்றும் நோய்கள் குறித்து உதவ முடியும். உங்கள் பயிர், இடம் மற்றும் நீங்கள் கவனித்த பிரச்சினையைத் தெரிவிக்கவும்.";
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
        userLanguage,
        language: legacyLanguage = "en",
        farmContext = [],
        weatherContext = null,
      } = req.body || {};
      const requestedLanguage = String(
        userLanguage || legacyLanguage || "en"
      ).trim().toLowerCase().split("-")[0];
      const language = Object.prototype.hasOwnProperty.call(
        languageNames,
        requestedLanguage
      )
        ? requestedLanguage
        : "en";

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

      const isCoreLanguage = ["en", "hi", "ta", "te"].includes(language);
      if (!isCoreLanguage) {
        const { selectedFarm, selectedCrop, needsFarmClarification } =
          detectFarmAndCrop(message, farmContext);
        let liveWeatherContext = weatherContext || null;
        if (
          !liveWeatherContext &&
          selectedFarm &&
          selectedFarm.latitude !== null &&
          selectedFarm.latitude !== undefined &&
          selectedFarm.longitude !== null &&
          selectedFarm.longitude !== undefined
        ) {
          try {
            liveWeatherContext = await getWeatherForCoordinates(
              selectedFarm.latitude,
              selectedFarm.longitude
            );
          } catch {
            liveWeatherContext = null;
          }
        }
        const gemini = await generateChatReplyWithGemini({
          message,
          language,
          selectedFarm,
          selectedCrop,
          weatherContext: liveWeatherContext,
        });
        const reply =
          (gemini && gemini.reply) ||
          localizedChatFallbacks[language] ||
          buildLocalAssistantReply({
            message,
            language,
            selectedFarm,
            selectedCrop,
            weatherContext: liveWeatherContext,
          }) ||
          localizedChatFallbacks.en ||
          "I can help with crop management, irrigation, weather, fertilizer, pests and diseases.";
        return res.json({
          success: true,
          reply,
          language,
          farmContextUsed: Boolean(selectedFarm),
          clarificationRequired: Boolean(needsFarmClarification),
          ...(needsFarmClarification ? { selectedFarm: selectedFarm || null, selectedCrop: selectedCrop || null } : {}),
        });
      }

      // --------------------------------------------------
      // Detect farm and crop
      // --------------------------------------------------

      const {
        selectedFarm,
        selectedCrop,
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
              : language === "hi"
                ? `आपके कई खेत हैं (${farmNames.join(", ")}). कृपया बताएं कि आप किस खेत के बारे में पूछ रहे हैं।`
                : language === "ta"
                  ? `உங்களிடம் பல பண்ணைகள் உள்ளன (${farmNames.join(", ")}). எந்தப் பண்ணையைப் பற்றி கேட்கிறீர்கள் என்று தெரிவிக்கவும்.`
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

      const geminiCore = await generateChatReplyWithGemini({
        message,
        language,
        selectedFarm,
        selectedCrop,
        weatherContext: liveWeatherContext,
      });
      const reply =
        (geminiCore && geminiCore.reply) ||
        buildLocalAssistantReply({
          message,
          language,
          selectedFarm,
          selectedCrop,
          weatherContext: liveWeatherContext,
        });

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