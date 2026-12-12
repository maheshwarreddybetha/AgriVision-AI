const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  getGeminiConfig,
  buildGeminiVisionRequest,
  parseGeminiVisionResponse,
  analyzeImageWithGemini,
} = require("./diseaseVision");

test("Gemini config reports missing key clearly instead of failing silently", () => {
  const config = getGeminiConfig({});
  assert.equal(config.configured, false);
  assert.equal(config.apiKey, "");
  assert.ok(config.model.length > 0);
});

test("Gemini vision request embeds the image and asks for strict JSON", () => {
  const request = buildGeminiVisionRequest({
    imageBuffer: Buffer.from("fake-image"),
    mimeType: "image/png",
    language: "te",
    crop: "rice",
  });
  const parts = request.contents[0].parts;
  assert.match(parts[0].text, /valid JSON/);
  assert.match(parts[0].text, /language code:\nte/);
  assert.equal(parts[1].inline_data.mime_type, "image/png");
  assert.equal(
    parts[1].inline_data.data,
    Buffer.from("fake-image").toString("base64")
  );
});

test("Gemini response parser validates status and clamps confidence", () => {
  const parsed = parseGeminiVisionResponse({
    candidates: [
      {
        content: {
          parts: [
            {
              text: JSON.stringify({
                status: "possible_disease",
                disease: "Blast",
                confidence: 140,
                summary: "Likely blast lesions.",
                symptoms: ["Spindle-shaped spots"],
                recommendedActions: ["Inspect nearby plants"],
              }),
            },
          ],
        },
      },
    ],
  });
  assert.equal(parsed.status, "possible_disease");
  assert.equal(parsed.disease, "Blast");
  assert.equal(parsed.confidence, 100);
  assert.deepEqual(parsed.symptoms, ["Spindle-shaped spots"]);
});

test("Gemini response parser rejects unreadable payloads and unknown statuses", () => {
  assert.equal(parseGeminiVisionResponse({ candidates: [] }), null);
  const parsed = parseGeminiVisionResponse({
    candidates: [
      { content: { parts: [{ text: '{"status":"bogus","disease":"X","confidence":10}' }] } },
    ],
  });
  assert.equal(parsed.status, "uncertain");
});

test("analyzeImageWithGemini fails with an actionable code when the key is missing", async () => {
  await assert.rejects(
    () =>
      analyzeImageWithGemini(
        { imageBuffer: Buffer.from("x"), mimeType: "image/jpeg", language: "en", crop: "rice" },
        { env: {}, fetchImpl: async () => { throw new Error("should not be called"); } }
      ),
    (error) => error.code === "GEMINI_API_KEY_MISSING" && /GEMINI_API_KEY/.test(error.message)
  );
});

test("analyzeImageWithGemini surfaces provider HTTP errors with their message", async () => {
  await assert.rejects(
    () =>
      analyzeImageWithGemini(
        { imageBuffer: Buffer.from("x"), mimeType: "image/jpeg", language: "en", crop: "rice" },
        {
          env: { GEMINI_API_KEY: "test-key" },
          fetchImpl: async () => ({
            ok: false,
            status: 403,
            json: async () => ({ error: { message: "API key invalid" } }),
          }),
        }
      ),
    (error) => error.code === "GEMINI_REQUEST_FAILED" && /API key invalid/.test(error.message)
  );
});
