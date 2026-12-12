/**
 * Gemini vision fallback for crop disease detection.
 *
 * Used only when the AYVAM Python MobileNetV2 model cannot run (missing
 * venv/script, model error) but the device is online and GEMINI_API_KEY is
 * configured. Pure helpers are exported for unit tests; the network call is
 * injectable so tests never hit Google.
 */

const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";
const GEMINI_ENDPOINT_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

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

module.exports = {
  DEFAULT_GEMINI_MODEL,
  getGeminiConfig,
  buildGeminiVisionRequest,
  parseGeminiVisionResponse,
  analyzeImageWithGemini,
};
