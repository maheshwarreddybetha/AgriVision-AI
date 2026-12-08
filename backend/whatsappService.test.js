const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  WhatsAppServiceError,
  createDailyFarmSummary,
  createDiseaseRiskAlert,
  createFarmReminder,
  createWeatherAlert,
  createWhatsAppService,
} = require("./whatsappService");

test("local mock mode logs a message and reports mock delivery", async () => {
  const entries = [];
  const service = createWhatsAppService({
    env: { NODE_ENV: "development" },
    logger: { info: (message) => entries.push(message) },
  });

  const result = await service.sendMessage("+919876543210", "Test message");

  assert.deepEqual(result, { mode: "mock", messageId: null });
  assert.match(entries[0], /\[WhatsApp mock\] to=\*\*\*3210/);
  assert.doesNotMatch(entries[0], /\+919876543210/);
  assert.match(entries[0], /Test message/);
});

test("missing credentials never fall back to mock in production", async () => {
  const service = createWhatsAppService({
    env: { NODE_ENV: "production" },
    logger: { info() {} },
  });

  await assert.rejects(
    service.sendMessage("+919876543210", "Test message"),
    (error) =>
      error instanceof WhatsAppServiceError &&
      error.code === "WHATSAPP_NOT_CONFIGURED"
  );
});

test("partial Twilio configuration is reported instead of using mock mode", async () => {
  const service = createWhatsAppService({
    env: {
      NODE_ENV: "development",
      TWILIO_ACCOUNT_SID: "AC123",
    },
    logger: { info() {} },
  });

  await assert.rejects(
    service.sendMessage("+919876543210", "Test message"),
    (error) =>
      error instanceof WhatsAppServiceError &&
      error.code === "TWILIO_CONFIG_INCOMPLETE"
  );
});

test("Twilio requests use WhatsApp addressing and return the provider message ID", async () => {
  let requestUrl;
  let request;
  const service = createWhatsAppService({
    env: {
      TWILIO_ACCOUNT_SID: "AC123",
      TWILIO_AUTH_TOKEN: "secret-token",
      TWILIO_WHATSAPP_NUMBER: "whatsapp:+14155238886",
    },
    fetchImpl: async (url, options) => {
      requestUrl = url;
      request = options;
      return { ok: true, json: async () => ({ sid: "SM123" }) };
    },
  });

  const result = await service.sendMessage("+919876543210", "Farm update");

  assert.equal(result.mode, "twilio");
  assert.equal(result.messageId, "SM123");
  assert.equal(
    requestUrl,
    "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json"
  );
  assert.equal(
    request.headers.Authorization,
    `Basic ${Buffer.from("AC123:secret-token").toString("base64")}`
  );
  const form = new URLSearchParams(request.body);
  assert.equal(form.get("To"), "whatsapp:+919876543210");
  assert.equal(form.get("From"), "whatsapp:+14155238886");
  assert.equal(form.get("Body"), "Farm update");
});

test("message send rejects invalid numbers and failed provider responses", async () => {
  const service = createWhatsAppService({
    env: { NODE_ENV: "development" },
    logger: { info() {} },
  });
  await assert.rejects(
    service.sendMessage("9876543210", "Test"),
    { code: "INVALID_RECIPIENT" }
  );
  await assert.rejects(
    service.sendMessage("+919876543210", ""),
    { code: "INVALID_MESSAGE" }
  );

  const failingService = createWhatsAppService({
    env: {
      TWILIO_ACCOUNT_SID: "AC123",
      TWILIO_AUTH_TOKEN: "secret-token",
      TWILIO_WHATSAPP_NUMBER: "+14155238886",
    },
    fetchImpl: async () => ({ ok: false, status: 400 }),
  });
  await assert.rejects(
    failingService.sendMessage("+919876543210", "Farm update"),
    { code: "WHATSAPP_PROVIDER_ERROR" }
  );
});

test("alert templates cover weather, disease, daily summary, and farm reminders", () => {
  assert.match(
    createWeatherAlert({
      location: "Warangal",
      condition: "Heavy rainfall",
      recommendation: "Check drainage.",
    }),
    /Heavy rainfall/
  );
  assert.match(
    createDiseaseRiskAlert({
      crop: "Rice",
      disease: "Blast risk",
      humidity: 90,
    }),
    /Humidity: 90%/
  );
  assert.doesNotMatch(
    createDiseaseRiskAlert({ crop: "Rice", humidity: null }),
    /Humidity: 0%/
  );
  assert.match(
    createDailyFarmSummary({ farmerName: "Ramesh", summary: "Irrigate today." }),
    /Irrigate today/
  );
  assert.match(
    createFarmReminder({ activity: "Irrigation", dueAt: "Today" }),
    /Irrigation/
  );
});
