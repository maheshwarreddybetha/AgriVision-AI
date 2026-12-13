const assert = require("node:assert/strict");
const { test } = require("node:test");
const { LANGUAGE_CODES } = require("./languageRegistry");
const {
  buildWelcomeText, buildFallbackWelcomeText, isWelcomeEnabled, isWelcomeOnEveryLogin,
  createWhatsAppWelcomeSender, WELCOME_TTL_MS,
} = require("./whatsappWelcome");

const META_ENV = { NODE_ENV: "test", WHATSAPP_ACCESS_TOKEN: "meta-token", WHATSAPP_PHONE_NUMBER_ID: "1234567890" };
const TWILIO_ENV = { NODE_ENV: "test", TWILIO_ACCOUNT_SID: "ACtest", TWILIO_AUTH_TOKEN: "token", TWILIO_WHATSAPP_FROM: "whatsapp:+14155238886" };

function fakeFetch(responseBody, ok = true, status = 200) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    return { ok, status, async json() { return responseBody; } };
  };
  return { calls, fetchImpl };
}

test("English welcome contains name, tips and helpline", () => {
  const text = buildWelcomeText({ name: "Ramesh Kumar", language: "en" });
  assert.match(text, /\*Namaste Ramesh Kumar!/);
  assert.match(text, /Welcome to AYVAM AI/);
  assert.match(text, /Send a leaf photo/);
  assert.match(text, /MANDI <crop>/);
  assert.match(text, /FERTILIZER <crop>/);
  assert.match(text, /APK/);
  assert.match(text, /\+91 93904 58793/);
  assert.match(text, /ayvamaiofficial@gmail\.com/);
});

test("Hindi and Telugu welcome are localized with name", () => {
  assert.match(buildWelcomeText({ name: "Ramesh", language: "hi" }), /नमस्ते Ramesh/);
  assert.match(buildWelcomeText({ name: "Ramesh", language: "te" }), /నమస్తే Ramesh/);
});

test("all 23 supported languages produce a welcome note", () => {
  assert.equal(LANGUAGE_CODES.length, 23);
  for (const code of LANGUAGE_CODES) {
    const text = buildWelcomeText({ name: "Demo Farmer", language: code });
    assert.match(text, /Demo Farmer/);
    assert.match(text, /AYVAM AI/);
    assert.match(text, /MANDI/);
    assert.match(text, /93904 58793/);
  }
});

test("fallback greeting used for regional language without full template", () => {
  const text = buildFallbackWelcomeText({ name: "Demo", language: "sat" });
  assert.match(text, /ᱡᱚᱦᱟᱨ Demo/);
  assert.match(text, /Farmer Helpline/);
});

test("feature flags default correctly", () => {
  assert.equal(isWelcomeEnabled({}), true);
  assert.equal(isWelcomeEnabled({ WHATSAPP_WELCOME_ENABLED: "false" }), false);
  assert.equal(isWelcomeOnEveryLogin({}), false);
  assert.equal(isWelcomeOnEveryLogin({ WHATSAPP_WELCOME_ON_EVERY_LOGIN: "true" }), true);

test("Meta text send succeeds and duplicate within 24h is skipped", async () => {
  const { calls, fetchImpl } = fakeFetch({ messages: [{ id: "wamid.1" }] });
  const sender = createWhatsAppWelcomeSender({ env: { ...META_ENV }, fetchImpl, logger: { info() {}, error() {} } });
  const first = await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh", language: "en" });
  assert.equal(first.sent, true);
  assert.equal(first.mode, "meta");
  assert.equal(first.messageId, "wamid.1");
  assert.equal(calls.length, 1);
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.type, "text");
  assert.match(body.text.body, /Ramesh/);
  const second = await sender.sendWhatsAppWelcomeNote({ phone: "+919876543210", name: "Ramesh", language: "en" });
  assert.equal(second.sent, false);
  assert.equal(second.reason, "duplicate");
  assert.equal(calls.length, 1);
});

test("welcome resends after 24h and when on-every-login is enabled", async () => {
  let time = 1000000;
  const { calls, fetchImpl } = fakeFetch({ messages: [{ id: "wamid.2" }] });
  const sender = createWhatsAppWelcomeSender({ env: { ...META_ENV }, fetchImpl, logger: { info() {}, error() {} }, now: () => time });
  await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh", language: "hi" });
  assert.match(JSON.parse(calls[0].options.body).text.body, /नमस्ते/);
  time += WELCOME_TTL_MS + 1;
  const again = await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh", language: "hi" });
  assert.equal(again.sent, true);
  assert.equal(calls.length, 2);
  const every = createWhatsAppWelcomeSender({
    env: { ...META_ENV, WHATSAPP_WELCOME_ON_EVERY_LOGIN: "true" },
    fetchImpl,
    logger: { info() {}, error() {} },
  });
  await every.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh" });
  const second = await every.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh" });
  assert.equal(second.sent, true);
});


test("Meta template is preferred when WHATSAPP_WELCOME_TEMPLATE_NAME is set", async () => {
  const { calls, fetchImpl } = fakeFetch({ messages: [{ id: "wamid.t" }] });
  const sender = createWhatsAppWelcomeSender({
    env: { ...META_ENV, WHATSAPP_WELCOME_TEMPLATE_NAME: "ayvam_welcome" },
    fetchImpl, logger: { info() {}, error() {} },
  });
  const result = await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh", language: "te" });
  assert.equal(result.mode, "meta-template");
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.type, "template");
  assert.equal(body.template.name, "ayvam_welcome");
  assert.equal(body.template.language.code, "te");
  assert.equal(body.template.components[0].parameters[0].text, "Ramesh");
});

test("Twilio fallback sends WhatsApp form", async () => {
  const { calls, fetchImpl } = fakeFetch({ sid: "SM-welcome" });
  const sender = createWhatsAppWelcomeSender({ env: { ...TWILIO_ENV }, fetchImpl, logger: { info() {}, error() {} } });
  const result = await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh", language: "kn" });
  assert.equal(result.mode, "twilio-whatsapp");
  const form = new URLSearchParams(calls[0].options.body);
  assert.equal(form.get("To"), "whatsapp:+919876543210");
  assert.match(form.get("Body"), /Ramesh/);
});

test("unconfigured production returns not-configured without throwing", async () => {
  const sender = createWhatsAppWelcomeSender({
    env: { NODE_ENV: "production" },
    fetchImpl: async () => { throw new Error("must not be called"); },
    logger: { info() {}, error() {} },
  });
  const result = await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh" });
  assert.equal(result.sent, false);
  assert.equal(result.reason, "not-configured");
});

test("disabled flag returns disabled without sending", async () => {
  const { calls, fetchImpl } = fakeFetch({ messages: [{ id: "x" }] });
  const sender = createWhatsAppWelcomeSender({
    env: { ...META_ENV, WHATSAPP_WELCOME_ENABLED: "false" },
    fetchImpl, logger: { info() {}, error() {} },
  });
  const result = await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh" });
  assert.equal(result.reason, "disabled");
  assert.equal(calls.length, 0);
});


test("trigger never rejects when provider fails", async () => {
  const sender = createWhatsAppWelcomeSender({
    env: { ...META_ENV },
    fetchImpl: async () => ({ ok: false, status: 500, async json() { return {}; } }),
    logger: { info() {}, error() {} },
  });
  const result = await sender.triggerWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh" });
  assert.equal(result.sent, false);
  assert.equal(result.reason, "error");
});

test("provider failure does not mark phone as welcomed (retry allowed)", async () => {
  let attempts = 0;
  const fetchImpl = async () => {
    attempts += 1;
    if (attempts === 1) return { ok: false, status: 500, async json() { return {}; } };
    return { ok: true, status: 200, async json() { return { messages: [{ id: "ok" }] }; } };
  };
  const sender = createWhatsAppWelcomeSender({ env: { ...META_ENV }, fetchImpl, logger: { info() {}, error() {} } });
  await assert.rejects(sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh" }));
  const retry = await sender.sendWhatsAppWelcomeNote({ phone: "9876543210", name: "Ramesh" });
  assert.equal(retry.sent, true);
});

test("invalid phone rejected", async () => {
  const sender = createWhatsAppWelcomeSender({ env: { ...META_ENV }, fetchImpl: async () => {}, logger: { info() {}, error() {} } });
  await assert.rejects(
    sender.sendWhatsAppWelcomeNote({ phone: "123", name: "Ramesh" }),
    (error) => error.code === "INVALID_PHONE"
  );
});

});
