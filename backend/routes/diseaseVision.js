/**
 * Cloud-vision fallback chain for crop disease detection.
 *
 * Used only when the AYVAM Python MobileNetV2 model cannot run (missing
 * venv/script, model error). Order: Gemini (GEMINI_API_KEY) -> OpenAI
 * (OPENAI_API_KEY) -> deterministic rule-based symptom guidance. The chain
 * (analyzeImageWithFallbackChain) never throws: if every provider is
 * unconfigured or fails, it returns an `uncertain` rule-based screening
 * result with the exact reasons, so the API returns a useful 200 instead
 * of a bare 500. Pure helpers are exported for unit tests; network calls
 * are injectable so tests never hit a provider.
 */

// Google retired gemini-2.0-flash (the API now directs callers to
// gemini-3.8-flash); GEMINI_VISION_MODEL in the environment overrides this.
const { buildLanguageInstruction, getLanguageInfo } = require("../languageRegistry");

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
const GEMINI_ENDPOINT_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Appends the native-script reply instruction after the pinned
 * "language code:\n<code>" marker (tests assert that exact substring).
 */
function languageReplySuffix(language) {
  const info = getLanguageInfo(language);
  return `\n${buildLanguageInstruction(info.code)} Write every JSON string value (disease, summary, symptoms, possibleCauses, recommendedActions, prevention, precautions) in ${info.englishName} (${info.nativeName}) only. Keep JSON keys and status values in English.`;
}

function getGeminiConfig(env = process.env) {
  const apiKey = String(env.GEMINI_API_KEY || "").trim();
  const model =
    String(env.GEMINI_VISION_MODEL || env.GEMINI_MODEL || "").trim() ||
    DEFAULT_GEMINI_MODEL;
  return { apiKey, model, configured: Boolean(apiKey) };
}

function buildGeminiVisionRequest({ imageBuffer, mimeType, language, crop }) {
  const cropLabel = crop || "the uploaded crop";
  return {
    contents: [
      {
        parts: [
          {
            text: [
              "You are AYVAM AI, a cautious agricultural screening assistant.",
              `Analyze this ${cropLabel} crop/leaf image and respond with ONLY valid JSON (no markdown fences) in this exact shape:`,
              '{"status":"healthy|possible_disease|possible_pest|possible_deficiency|uncertain","disease":"short disease or finding name","confidence":0-100,"summary":"one cautious sentence","symptoms":["..."],"possibleCauses":["..."],"recommendedActions":["..."],"prevention":["..."],"precautions":["..."]}',
              "Rules: confidence is your estimated screening confidence (0-100). If the image is unclear, not a leaf, or you are unsure, use status uncertain with low confidence. Never present this as a laboratory diagnosis. Reply in language code:",
              String(language || "en"),
              languageReplySuffix(language),
            ].join("\n"),
          },
          {
            inline_data: {
              mime_type: mimeType || "image/jpeg",
              data: Buffer.from(imageBuffer || []).toString("base64"),
            },
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
  };
}

function extractJsonObject(text) {
  const raw = String(text || "").trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

function parseGeminiVisionResponse(payload) {
  const text =
    payload?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text || "")
      .join("") || "";
  const parsed = extractJsonObject(text);
  if (!parsed || typeof parsed !== "object") return null;

  const allowedStatuses = [
    "healthy",
    "possible_disease",
    "possible_pest",
    "possible_deficiency",
    "uncertain",
  ];
  const status = allowedStatuses.includes(parsed.status)
    ? parsed.status
    : "uncertain";
  const asStringList = (value) =>
    Array.isArray(value)
      ? value.filter(Boolean).map((item) => String(item)).slice(0, 8)
      : value
        ? [String(value)]
        : [];
  const confidence = Math.max(
    0,
    Math.min(100, Number(parsed.confidence) || 0)
  );

  return {
    status,
    disease: String(parsed.disease || "Unable to determine"),
    confidence,
    summary: String(parsed.summary || "Cloud vision screening result."),
    symptoms: asStringList(parsed.symptoms),
    possibleCauses: asStringList(parsed.possibleCauses),
    recommendedActions: asStringList(parsed.recommendedActions),
    prevention: asStringList(parsed.prevention),
    precautions: [
      ...asStringList(parsed.precautions),
      "Cloud vision screening only — confirm in the field before treatment.",
    ],
  };
}

async function analyzeImageWithGemini(
  { imageBuffer, mimeType, language, crop },
  { env = process.env, fetchImpl = globalThis.fetch } = {}
) {
  const { apiKey, model, configured } = getGeminiConfig(env);
  if (!configured) {
    const error = new Error(
      "GEMINI_API_KEY is not configured on the backend, so cloud vision fallback is unavailable."
    );
    error.code = "GEMINI_API_KEY_MISSING";
    throw error;
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("No fetch implementation is available for Gemini vision calls.");
  }

  const endpoint = `${GEMINI_ENDPOINT_BASE}/${encodeURIComponent(model)}:generateContent`;
  const response = await fetchImpl(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(
      buildGeminiVisionRequest({ imageBuffer, mimeType, language, crop })
    ),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const providerMessage =
      payload?.error?.message || `Gemini API returned HTTP ${response.status}`;
    const error = new Error(`Cloud vision request failed: ${providerMessage}`);
    error.code = "GEMINI_REQUEST_FAILED";
    error.status = response.status;
    throw error;
  }

  const result = parseGeminiVisionResponse(payload);
  if (!result) {
    const error = new Error(
      "Cloud vision returned an unreadable response; field inspection is recommended."
    );
    error.code = "GEMINI_RESPONSE_INVALID";
    throw error;
  }
  return { result, model: `Cloud Vision AI (Gemini ${model})` };
}

// ======================================================
// OPENAI VISION FALLBACK (second provider in the chain)
// ======================================================

const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const OPENAI_CHAT_ENDPOINT = "https://api.openai.com/v1/chat/completions";

function getOpenAIConfig(env = process.env) {
  const apiKey = String(env.OPENAI_API_KEY || "").trim();
  const model =
    String(env.OPENAI_VISION_MODEL || env.OPENAI_MODEL || "").trim() ||
    DEFAULT_OPENAI_MODEL;
  return { apiKey, model, configured: Boolean(apiKey) };
}

const VISION_PROMPT_SHAPE =
  '{"status":"healthy|possible_disease|possible_pest|possible_deficiency|uncertain","disease":"short disease or finding name","confidence":0-100,"summary":"one cautious sentence","symptoms":["..."],"possibleCauses":["..."],"recommendedActions":["..."],"prevention":["..."],"precautions":["..."]}';

function buildVisionPrompt({ language, crop }) {
  const cropLabel = crop || "the uploaded crop";
  return [
    "You are AYVAM AI, a cautious agricultural screening assistant.",
    `Analyze this ${cropLabel} crop/leaf image and respond with ONLY valid JSON (no markdown fences) in this exact shape:`,
    VISION_PROMPT_SHAPE,
    "Rules: confidence is your estimated screening confidence (0-100). If the image is unclear, not a leaf, or you are unsure, use status uncertain with low confidence. Never present this as a laboratory diagnosis. Reply in language code:",
    String(language || "en") + languageReplySuffix(language),
  ].join("\n");
}

function buildOpenAIVisionRequest({ imageBuffer, mimeType, language, crop }) {
  const dataUrl = `data:${mimeType || "image/jpeg"};base64,${Buffer.from(
    imageBuffer || [],
  ).toString("base64")}`;
  return {
    model: getOpenAIConfig().model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: buildVisionPrompt({ language, crop }) },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
  };
}

function parseVisionJsonObject(parsed) {
  if (!parsed || typeof parsed !== "object") return null;
  const allowedStatuses = [
    "healthy",
    "possible_disease",
    "possible_pest",
    "possible_deficiency",
    "uncertain",
  ];
  const status = allowedStatuses.includes(parsed.status)
    ? parsed.status
    : "uncertain";
  const asStringList = (value) =>
    Array.isArray(value)
      ? value.filter(Boolean).map((item) => String(item)).slice(0, 8)
      : value
        ? [String(value)]
        : [];
  const confidence = Math.max(
    0,
    Math.min(100, Number(parsed.confidence) || 0),
  );
  return {
    status,
    disease: String(parsed.disease || "Unable to determine"),
    confidence,
    summary: String(parsed.summary || "Cloud vision screening result."),
    symptoms: asStringList(parsed.symptoms),
    possibleCauses: asStringList(parsed.possibleCauses),
    recommendedActions: asStringList(parsed.recommendedActions),
    prevention: asStringList(parsed.prevention),
    precautions: [
      ...asStringList(parsed.precautions),
      "Cloud vision screening only — confirm in the field before treatment.",
    ],
  };
}

function parseOpenAIVisionResponse(payload) {
  const text = payload?.choices?.[0]?.message?.content || "";
  return parseVisionJsonObject(extractJsonObject(text));
}

async function analyzeImageWithOpenAI(
  { imageBuffer, mimeType, language, crop },
  { env = process.env, fetchImpl = globalThis.fetch } = {},
) {
  const { apiKey, model, configured } = getOpenAIConfig(env);
  if (!configured) {
    const error = new Error(
      "OPENAI_API_KEY is not configured on the backend, so OpenAI vision fallback is unavailable.",
    );
    error.code = "OPENAI_API_KEY_MISSING";
    throw error;
  }
  if (typeof fetchImpl !== "function") {
    throw new Error("No fetch implementation is available for OpenAI vision calls.");
  }

  const request = buildOpenAIVisionRequest({ imageBuffer, mimeType, language, crop });
  request.model = model;

  const response = await fetchImpl(OPENAI_CHAT_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(request),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const providerMessage =
      payload?.error?.message || `OpenAI API returned HTTP ${response.status}`;
    const error = new Error(`OpenAI vision request failed: ${providerMessage}`);
    error.code = "OPENAI_REQUEST_FAILED";
    error.status = response.status;
    throw error;
  }

  const result = parseOpenAIVisionResponse(payload);
  if (!result) {
    const error = new Error(
      "OpenAI vision returned an unreadable response; field inspection is recommended.",
    );
    error.code = "OPENAI_RESPONSE_INVALID";
    throw error;
  }
  return { result, model: `Cloud Vision AI (OpenAI ${model})` };
}

module.exports = {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  getGeminiConfig,
  getOpenAIConfig,
  languageReplySuffix,
  buildGeminiVisionRequest,
  buildOpenAIVisionRequest,
  buildVisionPrompt,
  parseGeminiVisionResponse,
  parseOpenAIVisionResponse,
  analyzeImageWithGemini,
  analyzeImageWithOpenAI,
};

// ======================================================
// RULE-BASED SYMPTOM FALLBACK (always available, no keys)
// ======================================================

const RULE_BASED_KNOWLEDGE = {
  rice: {
    disease: "Possible rice leaf disease (field check needed)",
    possibleCauses: [
      "Fungal/bacterial leaf disease, nutrient deficiency, or pest stress can look similar in a photo.",
    ],
  },
  cotton: {
    disease: "Possible cotton leaf disease (field check needed)",
    possibleCauses: [
      "Bacterial blight, leaf curl virus, nutrient deficiency, or pest stress can look similar in a photo.",
    ],
  },
  chilli: {
    disease: "Possible chilli leaf disease (field check needed)",
    possibleCauses: [
      "Leaf spot, mite/thrips damage, or nutrient deficiency can look similar in a photo.",
    ],
  },
};

/**
 * Deterministic, key-free screening guidance. Deliberately `uncertain` with
 * low confidence: without a working model/vision provider we cannot name a
 * disease responsibly, but we can still give the farmer safe next steps —
 * which is far better than a 500 error or a dead-end screen.
 */
function buildRuleBasedDiseaseResult({ crop, reasons = [] } = {}) {
  const cropKey = String(crop || "").toLowerCase();
  const knowledge = RULE_BASED_KNOWLEDGE[cropKey] || {
    disease: "Crop leaf problem (field check needed)",
    possibleCauses: [
      "Disease, pest stress, nutrient deficiency, or environmental stress can look similar in a photo.",
    ],
  };
  const failureNotes = (Array.isArray(reasons) ? reasons : [reasons])
    .filter(Boolean)
    .map((reason) => String(reason));

  return {
    status: "uncertain",
    disease: knowledge.disease,
    confidence: 20,
    summary:
      "Automated image analysis is temporarily unavailable, so this is rule-based screening guidance only. Inspect several plants in the field and confirm with local agricultural advice before treatment.",
    symptoms: [
      "Leaf discoloration, spots, curling, or wilting visible in the photo (exact cause needs field inspection).",
    ],
    possibleCauses: knowledge.possibleCauses,
    recommendedActions: [
      "Inspect several affected and healthy plants; note whether symptoms are spreading.",
      "Compare the pattern with local agriculture-department guidance for this crop.",
      "Avoid any pesticide or fertilizer decision based only on this photo.",
      "Retry later: the AI model may be warming up or temporarily unavailable.",
    ],
    prevention: [
      "Use locally recommended integrated pest and crop management practices.",
    ],
    precautions: [
      "Rule-based screening only — not a laboratory diagnosis.",
      "Model score is not a calibrated probability; verify important decisions in the field.",
      ...(failureNotes.length
        ? [`Why automated analysis was unavailable: ${failureNotes.join(" ")}`]
        : []),
    ],
  };
}

// ======================================================
// FALLBACK CHAIN: Gemini -> OpenAI -> rule-based (never throws)
// ======================================================

/**
 * Try Gemini, then OpenAI, then rule-based guidance. Always resolves with
 * `{ result, model, diagnosisSource, provider, fallbackReason, failures }`
 * so callers can return a useful screening result instead of a 500.
 */
async function analyzeImageWithFallbackChain(input, deps = {}) {
  const failures = [];
  const providers = [
    {
      name: "gemini",
      isConfigured: () => getGeminiConfig(deps.env).configured,
      notConfiguredReason: "GEMINI_API_KEY is not configured on the backend.",
      run: () => analyzeImageWithGemini(input, deps),
    },
    {
      name: "openai",
      isConfigured: () => getOpenAIConfig(deps.env).configured,
      notConfiguredReason: "OPENAI_API_KEY is not configured on the backend.",
      run: () => analyzeImageWithOpenAI(input, deps),
    },
  ];

  for (const provider of providers) {
    if (!provider.isConfigured()) {
      failures.push(provider.notConfiguredReason);
      continue;
    }
    try {
      const { result, model } = await provider.run();
      return {
        result,
        model,
        diagnosisSource: "cloud-vision",
        provider: provider.name,
        fallbackReason: failures.length ? failures.join(" ") : "",
        failures,
      };
    } catch (error) {
      failures.push(
        `${provider.name} vision failed: ${error?.message || String(error)}`,
      );
    }
  }

  return {
    result: buildRuleBasedDiseaseResult({
      crop: input?.crop,
      reasons: failures,
    }),
    model: "AYVAM rule-based symptom guidance",
    diagnosisSource: "rule-based",
    provider: "rule-based",
    fallbackReason: failures.join(" "),
    failures,
  };
}

module.exports.buildRuleBasedDiseaseResult = buildRuleBasedDiseaseResult;
module.exports.analyzeImageWithFallbackChain = analyzeImageWithFallbackChain;
