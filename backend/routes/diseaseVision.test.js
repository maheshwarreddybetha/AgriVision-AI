const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  getGeminiConfig,
  getOpenAIConfig,
  buildGeminiVisionRequest,
  buildOpenAIVisionRequest,
  parseGeminiVisionResponse,
  parseOpenAIVisionResponse,
  analyzeImageWithGemini,
  analyzeImageWithOpenAI,
  buildRuleBasedDiseaseResult,
  analyzeImageWithFallbackChain,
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

test("OpenAI config reports missing key clearly and defaults the model", () => {
  const missing = getOpenAIConfig({});
  assert.equal(missing.configured, false);
  assert.equal(missing.apiKey, "");
  assert.equal(missing.model, "gpt-4o-mini");

  const configured = getOpenAIConfig({ OPENAI_API_KEY: "sk-test" });
  assert.equal(configured.configured, true);
  assert.equal(configured.apiKey, "sk-test");
});

test("OpenAI vision request embeds a data URL image and strict JSON mode", () => {
  const request = buildOpenAIVisionRequest({
    imageBuffer: Buffer.from("fake-image"),
    mimeType: "image/png",
    language: "hi",
    crop: "cotton",
  });
  assert.equal(request.response_format.type, "json_object");
  const [textPart, imagePart] = request.messages[0].content;
  assert.match(textPart.text, /valid JSON/);
  assert.match(textPart.text, /language code:\nhi/);
  assert.ok(
    imagePart.image_url.url.startsWith(
      `data:image/png;base64,${Buffer.from("fake-image").toString("base64")}`,
    ),
  );
});

test("OpenAI response parser validates status and clamps confidence", () => {
  const parsed = parseOpenAIVisionResponse({
    choices: [
      {
        message: {
          content: JSON.stringify({
            status: "possible_disease",
            disease: "Bacterial Blight",
            confidence: 999,
            summary: "Lesions look bacterial.",
            symptoms: ["Angular lesions"],
          }),
        },
      },
    ],
  });
  assert.equal(parsed.status, "possible_disease");
  assert.equal(parsed.disease, "Bacterial Blight");
  assert.equal(parsed.confidence, 100);
  assert.equal(parseOpenAIVisionResponse({ choices: [] }), null);
});

test("analyzeImageWithOpenAI fails with an actionable code when the key is missing", async () => {
  await assert.rejects(
    () =>
      analyzeImageWithOpenAI(
        { imageBuffer: Buffer.from("x"), mimeType: "image/jpeg", language: "en", crop: "rice" },
        { env: {}, fetchImpl: async () => { throw new Error("should not be called"); } },
      ),
    (error) => error.code === "OPENAI_API_KEY_MISSING" && /OPENAI_API_KEY/.test(error.message),
  );
});

test("rule-based result is uncertain, crop-aware, and explains unavailable automation", () => {
  const rice = buildRuleBasedDiseaseResult({
    crop: "rice",
    reasons: ["GEMINI_API_KEY is not configured on the backend."],
  });
  assert.equal(rice.status, "uncertain");
  assert.match(rice.disease, /rice/i);
  assert.ok(rice.confidence <= 20);
  assert.ok(rice.recommendedActions.length >= 3);
  assert.ok(rice.precautions.some((item) => /unavailable/i.test(item)));

  const generic = buildRuleBasedDiseaseResult({ crop: "wheat" });
  assert.equal(generic.status, "uncertain");
  assert.match(generic.disease, /field check/i);
});

test("fallback chain falls through to rule-based guidance when no keys are set (never throws)", async () => {
  const outcome = await analyzeImageWithFallbackChain(
    { imageBuffer: Buffer.from("x"), mimeType: "image/jpeg", language: "en", crop: "rice" },
    {
      env: {},
      fetchImpl: async () => { throw new Error("network must not be called"); },
    },
  );
  assert.equal(outcome.provider, "rule-based");
  assert.equal(outcome.diagnosisSource, "rule-based");
  assert.equal(outcome.result.status, "uncertain");
  assert.ok(outcome.failures.length >= 2);
});

test("fallback chain uses OpenAI when Gemini is unconfigured", async () => {
  let calls = 0;
  const outcome = await analyzeImageWithFallbackChain(
    { imageBuffer: Buffer.from("x"), mimeType: "image/jpeg", language: "en", crop: "chilli" },
    {
      env: { OPENAI_API_KEY: "sk-test" },
      fetchImpl: async (url) => {
        calls += 1;
        assert.match(String(url), /openai\.com/);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    status: "possible_disease",
                    disease: "cercospora",
                    confidence: 72,
                    summary: "Circular leaf spots.",
                    symptoms: ["Circular spots"],
                  }),
                },
              },
            ],
          }),
        };
      },
    },
  );
  assert.equal(calls, 1);
  assert.equal(outcome.provider, "openai");
  assert.equal(outcome.diagnosisSource, "cloud-vision");
  assert.equal(outcome.result.disease, "cercospora");
});

test("fallback chain survives a failing Gemini call and still returns a result", async () => {
  const outcome = await analyzeImageWithFallbackChain(
    { imageBuffer: Buffer.from("x"), mimeType: "image/jpeg", language: "en", crop: "cotton" },
    {
      env: { GEMINI_API_KEY: "test-key" },
      fetchImpl: async () => ({
        ok: false,
        status: 500,
        json: async () => ({ error: { message: "provider exploded" } }),
      }),
    },
  );
  assert.equal(outcome.provider, "rule-based");
  assert.equal(outcome.result.status, "uncertain");
  assert.match(outcome.result.disease, /cotton/i);
  assert.ok(outcome.failures.some((item) => /gemini/i.test(item)));
});

});
