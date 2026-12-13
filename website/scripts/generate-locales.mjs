// Generates offline locale bundles for the 19 Scheduled Languages that do not
// have fully hand-written UI strings yet (en/te/hi/ta stay hand-written in the
// *UiText.ts modules). Reads GEMINI_API_KEY from backend/.env and translates
// the canonical English strings (imported live from the existing modules, plus
// App.tsx's English table) with Gemini, writing src/i18n/generatedLocales.ts.
//
// Usage:  npm run i18n:generate          (all 19 languages)
//         node scripts/generate-locales.mjs kn,ur   (selected languages)
// Re-running is safe: existing complete bundles are skipped unless a language
// is named explicitly or its bundle is missing keys.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const websiteDir = resolve(here, "..");
const srcDir = join(websiteDir, "src");
const i18nDir = join(srcDir, "i18n");
const GENERATED_FILE = join(i18nDir, "generatedLocales.ts");

function loadEnvKey(path) {
  if (!existsSync(path)) return "";
  const text = readFileSync(path, "utf8");
  const match = text.match(/^GEMINI_API_KEY\s*=\s*(.+)$/m);
  return match ? match[1].trim().replace(/^["']|["']$/g, "") : "";
}

const apiKey =
  process.env.GEMINI_API_KEY || loadEnvKey(resolve(websiteDir, "..", "backend", ".env"));
if (!apiKey) {
  console.error("GEMINI_API_KEY not found (env or ../backend/.env). Aborting.");
  process.exit(1);
}

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

// Canonical English source strings, imported live from the existing modules.
// Function-valued fields are sampled and stored as templates with {0}/{1}/{2}.
async function loadCanonicalStrings() {
  const [agri, cropAiUi, spray, profit, mandi, calendar, library, community, disease, cropLoc] =
    await Promise.all([
      import(pathToFileURL(join(srcDir, "agriStoreUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "cropAiUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "sprayAdvisorUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "profitCalculatorUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "mandiPricesUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "cropCalendarUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "cropLibraryUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "communityForumUiText.ts")).href),
      import(pathToFileURL(join(srcDir, "diseaseLocalization.ts")).href),
      import(pathToFileURL(join(srcDir, "cropAiLocalization.ts")).href),
    ]);

  const appSource = readFileSync(join(srcDir, "App.tsx"), "utf8");
  const appMatch = appSource.match(
    /const translations: Record<Language, Record<string, string>> = \{\s*en: \{([\s\S]*?)\n {2}\},/
  );
  const app = {};
  if (appMatch) {
    const entryRe = /^\s*(\w+):\s*"((?:\\.|[^"\\])*)"/gm;
    let m;
    while ((m = entryRe.exec(appMatch[1])) !== null) {
      app[m[1]] = JSON.parse(`"${m[2]}"`);
    }
  }

  const bundle = {
    app,
    agriStore: agri.getAgriStoreUiStrings("en"),
    cropAiUi: cropAiUi.getCropAiUiStrings("en"),
    spray: spray.getSprayUiStrings("en"),
    profit: profit.getProfitUiStrings("en"),
    mandi: mandi.getMandiUiStrings("en"),
    calendar: calendar.getUiStrings("en"),
    library: library.getLibraryUiStrings("en"),
    community: community.getCommunityUiStrings("en"),
    disease: disease.getDiseaseLabels("en"),
    cameraGuide: disease.getCameraGuideLabels("en"),
    auth: {
      welcome: "Welcome to AYVAM AI",
      farmerAccountSetup: "Farmer account setup",
      stepOf: "Step {0} of 4",
      chooseLanguage: "Choose your language",
      chooseLanguageHint: "Select the language you're most comfortable using.",
      back: "← Back",
      next: "Next →",
      maybeLater: "Maybe later",
      continueToFarmDetails: "Continue to farm details →",
      finishAndOpenDashboard: "Finish and open dashboard →",
      savingProfile: "Saving profile…",
      loadingLocations: "Loading location options…",
      whatsappOtpTab: "Mobile Number",
      whatsappOtpBadge: "WhatsApp OTP",
      whatsappOtpTitle: "Login with your mobile number",
      whatsappOtpHint:
        "We will send a 6-digit OTP to your WhatsApp. Please enter your 10-digit mobile number.",
      whatsappOtpSend: "Send OTP via WhatsApp",
      whatsappOtpResend: "Resend WhatsApp OTP",
      whatsappOtpSending: "Sending code…",
      whatsappOtpSent: "OTP sent on WhatsApp. Check your WhatsApp messages.",
      emailOtpTab: "Email OTP",
      guestLabel: "Continue as Guest",
    },
    cropDicts: {
      names: Object.fromEntries(
        Object.keys(cropLoc.CROP_NAMES?.te || cropLoc.CROP_NAMES?.en || {}).map((k) => [
          k,
          k,
        ])
      ),
      soils: Object.fromEntries(
        Object.keys(cropLoc.SOIL_NAMES?.te || cropLoc.SOIL_NAMES?.en || {}).map((k) => [
          k,
          k,
        ])
      ),
      seasons: Object.fromEntries(
        Object.keys(cropLoc.SEASON_NAMES?.te || cropLoc.SEASON_NAMES?.en || {}).map((k) => [
          k,
          k,
        ])
      ),
      waterClasses: Object.fromEntries(
        Object.keys(
          cropLoc.WATER_CLASS_NAMES?.te || cropLoc.WATER_CLASS_NAMES?.en || {}
        ).map((k) => [k, k])
      ),
      diseases: Object.fromEntries(
        Object.keys(cropLoc.DISEASE_NAMES?.te || cropLoc.DISEASE_NAMES?.en || {}).map(
          (k) => [k, k]
        )
      ),
      pests: Object.fromEntries(
        Object.keys(cropLoc.PEST_NAMES?.te || cropLoc.PEST_NAMES?.en || {}).map((k) => [
          k,
          k,
        ])
      ),
      categories: Object.fromEntries(
        Object.keys(cropLoc.CATEGORY_NAMES?.te || cropLoc.CATEGORY_NAMES?.en || {}).map(
          (k) => [k, k]
        )
      ),
    },
    cropAiReasons: cropLoc.REASON_TEMPLATES?.en || {},
    cropAiWaterImpacts: cropLoc.WATER_IMPACT_TEMPLATES?.en || {},
    cropAiNextSteps: cropLoc.NEXT_STEPS?.en || [],
    cropAiDurationUnits: { months: "months", years: "years", days: "days" },
    cropAiAdvice: {
      overallTop:
        "Based on the available farm, season, weather, water availability and crop-database information, {0} has the highest calculated suitability score among the evaluated crops.",
      overallNone: "No crops were available for the selected category.",
      scoringModel: "Weighted crop suitability model with explicit water-stress handling.",
      soilAdviceWithNpk:
        "NPK information was provided. Final crop selection should also consider soil type, crop history and local agricultural guidance.",
      soilAdviceNoNpk:
        "Soil NPK values were not provided. Soil testing is recommended before making a final crop selection.",
      weatherAvailable:
        "Current weather information was available and was considered in the suitability calculation.",
      weatherUnavailable:
        "Weather information was unavailable. Check the local forecast before final planting decisions.",
      importantNote:
        "This is an agricultural decision-support recommendation based on the AYVAM AI crop database and supplied farm information. It should be combined with local agricultural guidance before final planting decisions.",
      suitableSoils: "Suitable soils: {0}.",
      suitableSeasons: "Suitable seasons: {0}.",
      soilInfoUnavailable: "Soil suitability information is not available.",
      seasonInfoUnavailable: "Season information is not available.",
      waterInfoUnavailable: "Water requirement information is not available.",
      notSpecified: "Not specified",
      followCropIrrigation: "Follow crop-specific irrigation requirements.",
      currentTemp: "Current temperature: {0}°C.",
      rainProbToday: "Rain probability today: {0}%.",
      rainProbUnavailable: "Rain probability is not available.",
      currentTempUnavailable: "Current weather temperature is not available.",
      reasonFallback: "This crop matches the available crop database information.",
    },
    whatsapp: {
      weatherRain:
        "AYVAM AI weather guard for {0}:\nRain amount or probability is elevated within 6 hours. Delay spraying and check the product label and local forecast.",
      weatherHumidity:
        "AYVAM AI weather guard for {0}:\nHumidity and temperature conditions favor some crop diseases. Monitor crops and confirm symptoms before treatment.",
      outbreak:
        "AYVAM AI community disease warning:\n{2} recent reports of {1} in {0} farms within 30 km. Inspect your crop and confirm symptoms with local agricultural guidance.",
      test:
        "AYVAM AI WhatsApp test: your farm alerts are set up. You can manage alert categories and language preference in Settings.",
    },
  };

  const fnSamples = {
    shoppingListLabel: [7],
    soilHintReady: ["FARM", "CROP"],
    soilLoaded: [7],
    repliesLabel: [7],
    resultsLabel: [7],
    weekLabel: [7],
    windowText: ["START", "END", 9],
    mandiLoadedText: [7],
  };
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "function") {
        const args = fnSamples[key] || [7];
        let out = "";
        try {
          out = String(value(...args));
        } catch {
          out = "";
        }
        node[key] = out
          .replaceAll("FARM", "{0}")
          .replaceAll("CROP", "{1}")
          .replaceAll("START", "{0}")
          .replaceAll("END", "{1}")
          .replaceAll("7", "{0}")
          .replaceAll("9", "{2}");
      } else {
        walk(value);
      }
    }
  };
  walk(bundle);
  return bundle;
}

// Mirror of src/i18n/languages.ts (script runs standalone; keep in sync).
const TARGET_LANGUAGES = [
  { code: "as", name: "Assamese", script: "Assamese (Bengali-Assamese) script" },
  { code: "bn", name: "Bengali", script: "Bengali script" },
  { code: "brx", name: "Bodo", script: "Devanagari script" },
  { code: "doi", name: "Dogri", script: "Devanagari script" },
  { code: "gu", name: "Gujarati", script: "Gujarati script" },
  { code: "kn", name: "Kannada", script: "Kannada script" },
  { code: "ks", name: "Kashmiri", script: "Arabic (Nastaliq) script, right-to-left" },
  { code: "kok", name: "Konkani", script: "Devanagari script" },
  { code: "mai", name: "Maithili", script: "Devanagari script" },
  { code: "ml", name: "Malayalam", script: "Malayalam script" },
  { code: "mni", name: "Manipuri", script: "Meetei Mayek script (not Bengali script)" },
  { code: "mr", name: "Marathi", script: "Devanagari script" },
  { code: "ne", name: "Nepali", script: "Devanagari script" },
  { code: "or", name: "Odia", script: "Odia script" },
  { code: "pa", name: "Punjabi", script: "Gurmukhi script" },
  { code: "sa", name: "Sanskrit", script: "Devanagari script" },
  { code: "sat", name: "Santali", script: "Ol Chiki script (not Devanagari)" },
  { code: "sd", name: "Sindhi", script: "Arabic script, right-to-left" },
  { code: "ur", name: "Urdu", script: "Arabic (Nastaliq) script, right-to-left" },
];

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

async function translateBundle(bundle, lang, attempt = 1) {
  const prompt = [
    "You are a professional localizer for the AYVAM AI farming app.",
    `Translate the JSON object below from English into ${lang.name} using its native ${lang.script}.`,
    "Rules:",
    "- Return ONLY a valid JSON object with exactly the same keys and structure.",
    "- Keep every placeholder like {0}, {1}, {2} exactly as-is and in the same position.",
    "- Keep brand names (AYVAM AI, Amazon, Flipkart, BigHaat, AgroStar, UPI, NPK, FCO, e-PoS) untranslated.",
    "- Use simple, farmer-friendly wording. Do not add or remove keys.",
    "- For arrays of strings, translate each element and keep the same length and order.",
    "",
    JSON.stringify(bundle),
  ].join("\n");

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 65536,
        responseMimeType: "application/json",
      },
    }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = `HTTP ${response.status}: ${payload?.error?.message || "request failed"}`;
    // Transient provider overload (503) — retry with backoff up to 3 times.
    if ((response.status === 503 || response.status === 429) && attempt < 4) {
      await sleep(3000 * attempt);
      return translateBundle(bundle, lang, attempt + 1);
    }
    throw new Error(message);
  }
  const text =
    payload?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  const json = text.match(/\{[\s\S]*\}/)?.[0];
  if (!json) throw new Error("Model returned no JSON object.");
  return JSON.parse(json);
}

function countStrings(node) {
  if (typeof node === "string") return node.trim() ? 1 : 0;
  if (Array.isArray(node)) return node.reduce((s, v) => s + countStrings(v), 0);
  if (node && typeof node === "object")
    return Object.values(node).reduce((s, v) => s + countStrings(v), 0);
  return 0;
}

function readExistingBundles() {
  if (!existsSync(GENERATED_FILE)) return {};
  try {
    const text = readFileSync(GENERATED_FILE, "utf8");
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return {};
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return {};
  }
}

function writeBundles(bundles) {
  mkdirSync(i18nDir, { recursive: true });
  const header = [
    "// AUTO-GENERATED by scripts/generate-locales.mjs â€” do not edit by hand.",
    "// Offline locale bundles for the 19 Scheduled Languages without fully",
    "// hand-written UI strings. Regenerate with: npm run i18n:generate",
    `// Generated: ${new Date().toISOString()}`,
    "",
    "export const GENERATED_LOCALES: Record<string, Record<string, unknown>> = ",
    "",
  ].join("\n");
  writeFileSync(GENERATED_FILE, `${header}${JSON.stringify(bundles, null, 2)};\n`, "utf8");
}

async function main() {
  const requested = process.argv[2]
    ? process.argv[2].split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    : null;
  const targets = TARGET_LANGUAGES.filter((l) => !requested || requested.includes(l.code));
  if (!targets.length) {
    console.error("No matching target languages.");
    process.exit(1);
  }

  const bundle = await loadCanonicalStrings();
  const expected = countStrings(bundle);
  console.log(`Canonical English strings: ${expected} (model: ${MODEL})`);

  const bundles = readExistingBundles();
  for (const lang of targets) {
    const existingCount = bundles[lang.code] ? countStrings(bundles[lang.code]) : 0;
    if (!requested && existingCount >= expected) {
      console.log(`skip ${lang.code} (bundle complete: ${existingCount} strings)`);
      continue;
    }
    process.stdout.write(`translating ${lang.code} (${lang.name})... `);
    try {
      const translated = await translateBundle(bundle, lang);
      const count = countStrings(translated);
      bundles[lang.code] = translated;
      console.log(`done (${count} strings)`);
      // Checkpoint after every success so a later quota/API failure never
      // loses already-translated bundles (write-once-at-end lost progress
      // when the daily Gemini quota was hit mid-run).
      writeBundles(bundles);
      if (count < expected) {
        console.warn(
          `  WARNING: ${lang.code} has ${count}/${expected} strings; missing keys fall back to English at runtime.`
        );
      }
    } catch (error) {
      console.log(`FAILED: ${error.message}`);
      console.error(`  Re-run with: node scripts/generate-locales.mjs ${lang.code}`);
    }
  }
  writeBundles(bundles);
  console.log(`Wrote ${Object.keys(bundles).length} bundles to src/i18n/generatedLocales.ts`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
})