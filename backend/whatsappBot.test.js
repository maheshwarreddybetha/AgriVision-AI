const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  BOT_PATH,
  DEFAULT_VERIFY_TOKEN,
  detectLanguageFromText,
  parseMetaMessages,
  parseTwilioMessage,
  resolveLanguageCode,
  truncateMessage,
  toWhatsAppMarkdown,
  formatDiseaseReply,
  registerWhatsAppBot,
} = require("./whatsappBot");

function createHarness(depsOverrides = {}) {
  const routes = new Map();
  const app = {
    get: (path, ...handlers) => routes.set(`GET ${path}`, handlers),
    post: (path, ...handlers) => routes.set(`POST ${path}`, handlers),
  };
  const sent = [];
  const fetchImpl =
    depsOverrides.fetchImpl ||
    (async (url, options = {}) => {
      const u = String(url);
      if (u.includes("graph.facebook.com") && u.includes("/messages")) {
        sent.push({ url: u, options });
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => ({ messages: [{ id: "wamid.out1" }] }),
          arrayBuffer: async () => new ArrayBuffer(0),
        };
      }
      if (u.includes("graph.facebook.com")) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => ({ url: "https://media.example/leaf.jpg", mime_type: "image/jpeg" }),
          arrayBuffer: async () => new ArrayBuffer(0),
        };
      }
      if (u.includes("media.example")) {
        return {
          ok: true,
          status: 200,
          headers: { get: () => "image/jpeg" },
          json: async () => ({}),
          arrayBuffer: async () => Buffer.from("fake-image-bytes").buffer,
        };
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({}),
        arrayBuffer: async () => new ArrayBuffer(0),
      };
    });

  let currentTime = 1000000;
  const bot = registerWhatsAppBot(app, {
    env: {
      WHATSAPP_VERIFY_TOKEN: "test-verify",
      WHATSAPP_ACCESS_TOKEN: "test-token",
      WHATSAPP_PHONE_NUMBER_ID: "1234567890",
      ANDROID_APP_URL: "https://example.com/ayvam.apk",
      AGRI_STORE_URL: "https://example.com/store",
      GOVT_FFS_URL: "https://example.com/ffs",
      ...(depsOverrides.env || {}),
    },
    fetchImpl,
    now: () => currentTime,
    logger: { info: () => {}, error: () => {} },
    ...(depsOverrides.botDeps || {}),
  });

  async function call(method, path, { query = {}, body = {} } = {}) {
    const handlers = routes.get(`${method} ${path}`);
    assert.ok(handlers, `Missing route ${method} ${path}`);
    let statusCode = 200;
    let payload;
    let textBody = "";
    const res = {
      status(code) { statusCode = code; return this; },
      json(value) { payload = value; return this; },
      send(value) { textBody = String(value); return this; },
      type() { return this; },
    };
    const req = { query, body };
    // Single-handler routes in this module.
    await handlers[handlers.length - 1](req, res);
    return { statusCode, payload, textBody };
  }

  return {
    bot,
    call,
    sent,
    setTime: (v) => { currentTime = v; },
    getTime: () => currentTime,
  };
}

function metaTextBody({ id = "wamid.1", from = "919876543210", text = "HELP" } = {}) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                { id, from, type: "text", text: { body: text } },
              ],
            },
          },
        ],
      },
    ],
  };
}

test("Meta verification succeeds with correct token and fails otherwise", async () => {
  const h = createHarness();
  const ok = await h.call("GET", BOT_PATH, {
    query: { "hub.mode": "subscribe", "hub.verify_token": "test-verify", "hub.challenge": "abc123" },
  });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.textBody, "abc123");

  const bad = await h.call("GET", BOT_PATH, {
    query: { "hub.mode": "subscribe", "hub.verify_token": "wrong", "hub.challenge": "abc123" },
  });
  assert.equal(bad.statusCode, 403);
});

test("default verify token matches the documented fallback", () => {
  assert.equal(DEFAULT_VERIFY_TOKEN, "ayvam_ai_verify_2026");
});

test("script detection maps common scripts to languages", () => {
  assert.equal(detectLanguageFromText("నమస్కారం రైతు సోదరుడా"), "te");
  assert.equal(detectLanguageFromText("नमस्ते किसान भाई"), "hi");
  assert.equal(detectLanguageFromText("வணக்கம் விவசாயி"), "ta");
  assert.equal(detectLanguageFromText("hello farmer"), "en");
  assert.equal(resolveLanguageCode("te"), "te");
  assert.equal(resolveLanguageCode("telugu"), "te");
  assert.equal(resolveLanguageCode("xx"), null);
});

test("Meta text parsing + HELP reply is sent via Graph API", async () => {
  const h = createHarness();
  const parsed = parseMetaMessages(metaTextBody({ text: "HELP" }));
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].from, "919876543210");
  assert.equal(parsed[0].text, "HELP");

  const res = await h.call("POST", BOT_PATH, { body: metaTextBody({ text: "HELP" }) });
  assert.equal(res.statusCode, 200);
  assert.equal(h.sent.length, 1);
  const payload = JSON.parse(h.sent[0].options.body);
  assert.equal(payload.to, "919876543210");
  assert.match(payload.text.body, /AYVAM AI/);
  assert.match(payload.text.body, /MANDI/);
});

test("Twilio form parsing returns TwiML text reply", async () => {
  const parsed = parseTwilioMessage({
    MessageSid: "SM123",
    From: "whatsapp:+919876543210",
    Body: "HELP",
    NumMedia: "0",
  });
  assert.equal(parsed.provider, "twilio");
  assert.equal(parsed.from, "919876543210");

  const h = createHarness();
  const res = await h.call("POST", BOT_PATH, {
    body: { MessageSid: "SMtw1", From: "whatsapp:+919876543210", Body: "HELP", NumMedia: "0" },
  });
  assert.equal(res.statusCode, 200);
  assert.match(res.textBody, /<Response>/);
  assert.match(res.textBody, /AYVAM AI/);
});

test("LANG command stores per-phone preference", async () => {
  const h = createHarness();
  const reply = await h.bot.processEvent({
    provider: "meta",
    id: "wamid.lang1",
    from: "919111111111",
    type: "text",
    text: "LANG te",
  });
  assert.match(reply, /తెలుగు|Telugu/);
  const again = await h.bot.processEvent({
    provider: "meta",
    id: "wamid.lang2",
    from: "919111111111",
    type: "text",
    text: "HELP",
  });
  assert.match(again, /ఎలా వాడాలి|మెనూ/);
});

test("duplicate Meta wamid is processed only once", async () => {
  const h = createHarness();
  const body = metaTextBody({ id: "wamid.dup1", text: "HELP" });
  await h.call("POST", BOT_PATH, { body });
  const firstCount = h.sent.length;
  await h.call("POST", BOT_PATH, { body });
  assert.equal(h.sent.length, firstCount);
});

test("APK command returns configured Android link", async () => {
  const h = createHarness();
  const reply = await h.bot.processEvent({
    provider: "meta",
    id: "wamid.apk1",
    from: "919222222222",
    type: "text",
    text: "APK",
  });
  assert.match(reply, /ayvam\.apk/);
});
test("MANDI command returns curated prices without API key", async () => {
  const h = createHarness();
  const reply = await h.bot.processEvent({
    provider: "meta",
    id: "wamid.mandi1",
    from: "919333333333",
    type: "text",
    text: "MANDI rice",
  });
  assert.match(reply, /mandi|మార్కెట్|मंडी/i);
  assert.match(reply, /Rice/);
});

test("FERTILIZER command returns guide for a known crop", async () => {
  const h = createHarness();
  const reply = await h.bot.processEvent({
    provider: "meta",
    id: "wamid.fert1",
    from: "919444444444",
    type: "text",
    text: "FERTILIZER rice",
  });
  assert.match(reply, /Rice|Organic|Soil/i);
});

test("disease formatter includes Disease, Confidence, Organic, Chemical and links", () => {
  const text = formatDiseaseReply({
    outcome: {
      result: {
        disease: "Leaf Blast",
        confidence: 82,
        summary: "Brown spots on leaves.",
        recommendedActions: [
          "Spray neem oil as organic option.",
          "Apply fungicide spray as per label.",
        ],
        prevention: ["Use resistant varieties."],
      },
    },
    language: "en",
    env: { AGRI_STORE_URL: "https://example.com/store", GOVT_FFS_URL: "https://example.com/ffs" },
    cropName: "Rice",
  });
  assert.match(text, /\*Disease/);
  assert.match(text, /82%/);
  assert.match(text, /Organic remedy/);
  assert.match(text, /Chemical treatment/);
  assert.match(text, /example\.com\/store/);
  assert.match(text, /example\.com\/ffs/);
});

test("truncateMessage caps at 1200 chars and markdown converts **bold**", () => {
  const long = "x".repeat(5000);
  assert.ok(truncateMessage(long).length <= 1200);
  assert.equal(toWhatsAppMarkdown("**Bold**\n- item"), "*Bold*\n• item");
});

test("Meta image with crop caption runs disease chain and replies", async () => {
  const h = createHarness();
  const body = {
    object: "whatsapp_business_account",
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  id: "wamid.img1",
                  from: "919555555555",
                  type: "image",
                  image: { id: "media123", mime_type: "image/jpeg", caption: "rice leaf disease" },
                },
              ],
            },
          },
        ],
      },
    ],
  };
  const res = await h.call("POST", BOT_PATH, { body });
  assert.equal(res.statusCode, 200);
  assert.ok(h.sent.length >= 1, "expected at least the Graph send call");
  const last = h.sent[h.sent.length - 1];
  const payload = JSON.parse(last.options.body);
  assert.match(payload.text.body, /Disease|Confidence|Organic/i);
});