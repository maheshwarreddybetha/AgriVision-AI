// Gemini-backed chat replies in the farmer's selected language (native
// script). Used by POST /api/chat: when GEMINI_API_KEY is configured the
// model answers directly in the target language; any failure falls back to
// the deterministic local assistant reply (en/te/hi/ta) or the localized
// static fallback (other languages), so chat never hard-fails on language.

const { getGeminiConfig } = require("./routes/diseaseVision");
const { buildLanguageInstruction, getLanguageInfo } = require("./languageRegistry");

const GEMINI_ENDPOINT_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

function buildChatPrompt({ message, language, selectedFarm, selectedCrop, weatherContext }) {
  const info = getLanguageInfo(language);
  const farmLine = selectedFarm
    ? `Selected farm: ${JSON.stringify({
        name: selectedFarm.name || null,
        crop: selectedFarm.crop || null,
        location: selectedFarm.location || null,
        soilType: selectedFarm.soilType || null,
        irrigation: selectedFarm.irrigation || null,
      })}`
    : "Selected farm: none";
  const cropLine = selectedCrop
    ? `Selected crop: ${selectedCrop.name || selectedCrop}`
    : "Selected crop: none";
  const weatherLine = weatherContext
    ? `Weather context: ${JSON.stringify(weatherContext)}`
    : "Weather context: not provided";

  return [
    "You are AYVAM AI, a helpful agricultural assistant for Indian farmers.",
    buildLanguageInstruction(language),
    farmLine,
    cropLine,
    weatherLine,
    "",
    "Farmer message:",
    String(message || ""),
    "",
    `Answer helpfully and concisely in ${info.englishName} only.`,
  ].join("\n");
}

function parseGeminiChatResponse(payload) {
  const text =
    payload?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text || "")
      .join("") || "";
  return text.trim();
}

/**
 * Returns { reply, model } or null when Gemini is unconfigured/fails.
 * Never throws — callers fall back to local replies.
 */
async function generateChatReplyWithGemini(
  input,
  { env = process.env, fetchImpl = globalThis.fetch } = {}
) {
  const { apiKey, model, configured } = getGeminiConfig(env);
  if (!configured || typeof fetchImpl !== "function") return null;

  try {
    const endpoint = `${GEMINI_ENDPOINT_BASE}/${encodeURIComponent(model)}:generateContent`;
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildChatPrompt(input) }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
      }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) return null;
    const reply = parseGeminiChatResponse(payload);
    return reply ? { reply, model: `Gemini ${model}` } : null;
  } catch {
    return null;
  }
}

module.exports = {
  buildChatPrompt,
  parseGeminiChatResponse,
  generateChatReplyWithGemini,
};
