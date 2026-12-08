const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  createAlertWhatsAppService,
  createLocalizedAlertMessage,
} = require("./whatsappService");

test("localized weather and community warning templates support four languages", () => {
  assert.match(
    createLocalizedAlertMessage({
      language: "te",
      type: "weather",
      details: { farm: "వారంగల్", alertType: "pre_spray_rain" },
    }),
    /వర్షం పరిమాణం/
  );
  assert.match(
    createLocalizedAlertMessage({
      language: "hi",
      type: "outbreak",
      details: { crop: "Rice", disease: "Blast", count: 3 },
    }),
    /30 किमी/
  );
  assert.match(
    createLocalizedAlertMessage({
      language: "te",
      type: "outbreak",
      details: { crop: "Rice", disease: "Blast", count: 3 },
    }),
    /వరి.*బ్లాస్ట్/s
  );
  assert.match(
    createLocalizedAlertMessage({
      language: "ta",
      type: "test",
    }),
    /WhatsApp சோதனை/
  );
  assert.match(
    createLocalizedAlertMessage({ language: "en", type: "test" }),
    /WhatsApp test/
  );
});

test("alert dispatcher logs a mock in production when Twilio is not configured", async () => {
  const entries = [];
  const service = createAlertWhatsAppService({
    env: { NODE_ENV: "production" },
    logger: { info: (message) => entries.push(message) },
  });
  const result = await service.sendAlert({
    to: "+919876543210",
    language: "te",
    type: "test",
  });
  assert.deepEqual(result, { mode: "mock", messageId: null });
  assert.match(entries[0], /AYVAM AI WhatsApp పరీక్ష/);
});
