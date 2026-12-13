const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  normalizePhoneNumber,
  isValidPhoneNumber,
} = require("./authValidation");
const {
  buildMetaTemplatePayload,
  buildMetaTextPayload,
  buildTwilioForm,
  createOtpText,
  createWhatsAppOtpSender,
} = require("./whatsappOtp");
const { createPhoneOtpService } = require("./phoneOtp");

test("E.164 normalization defaults 10-digit Indian numbers to +91", () => {
  assert.equal(normalizePhoneNumber("9876543210"), "+919876543210");
  assert.equal(normalizePhoneNumber("8765432109"), "+918765432109");
  assert.equal(normalizePhoneNumber("+91 98765 43210"), "+919876543210");
  assert.equal(normalizePhoneNumber("919876543210"), "+919876543210");
  assert.equal(normalizePhoneNumber("09876543210"), "+919876543210");
  assert.equal(normalizePhoneNumber("+1 (415) 555-2671"), "+14155552671");
  assert.equal(normalizePhoneNumber("whatsapp:+919876543210"), "+919876543210");
});

test("E.164 normalization rejects invalid numbers", () => {
  assert.equal(normalizePhoneNumber(""), "");
  assert.equal(normalizePhoneNumber("12345"), "");
  assert.equal(normalizePhoneNumber("5876543210"), "");
  assert.equal(normalizePhoneNumber("abcdefghij"), "");
  assert.equal(normalizePhoneNumber("+919876543210123456"), "");
  assert.equal(isValidPhoneNumber("9876543210"), true);
  assert.equal(isValidPhoneNumber("123"), false);
});

test("Meta authentication template payload carries the OTP code", () => {
  const payload = buildMetaTemplatePayload({
    phone: "+919876543210",
    otp: "123456",
    language: "te",
    templateName: "ayvam_otp_auth",
  });
  assert.equal(payload.type, "template");
  assert.equal(payload.to, "919876543210");
  assert.equal(payload.template.name, "ayvam_otp_auth");
  assert.equal(payload.template.language.code, "te");
  assert.equal(payload.template.components[0].parameters[0].text, "123456");
  assert.equal(payload.template.components[1].parameters[0].text, "123456");
});

test("Meta text fallback payload is localized and includes the OTP", () => {
  const payload = buildMetaTextPayload({
    phone: "+919876543210",
    otp: "123456",
    language: "en",
  });
  assert.equal(payload.type, "text");
  assert.match(payload.text.body, /Your AYVAM AI login OTP is \*123456\*/);
  assert.match(payload.text.body, /Valid for 5 minutes/);
});

test("Twilio WhatsApp form targets whatsapp:<phone> with the OTP message", () => {
  const form = buildTwilioForm({
    phone: "9876543210",
    otp: "123456",
    language: "en",
    from: "whatsapp:+14155238886",
  });
  assert.equal(form.get("To"), "whatsapp:+919876543210");
  assert.equal(form.get("From"), "whatsapp:+14155238886");
  assert.equal(form.get("Body"), "Your AYVAM AI login OTP is *123456*. Valid for 5 minutes.");
});

test("localized OTP text falls back to English for other languages", () => {
  assert.match(createOtpText("te", "123456"), /\*123456\*/);
  assert.match(createOtpText("hi", "123456"), /\*123456\*/);
  assert.match(createOtpText("kn", "123456"), /Your AYVAM AI login OTP/);
});

function fakeFetch(responseBody, ok = true, status = 200) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    return {
      ok,
      status,
      async json() {
        return responseBody;
      },
    };
  };
  return { calls, fetchImpl };
}

test("sendWhatsAppOtp prefers Meta Cloud API template delivery", async () => {
  const { calls, fetchImpl } = fakeFetch({ messages: [{ id: "wamid.1" }] });
  const sender = createWhatsAppOtpSender({
    env: {
      WHATSAPP_ACCESS_TOKEN: "meta-token",
      WHATSAPP_PHONE_NUMBER_ID: "1234567890",
      NODE_ENV: "test",
    },
    fetchImpl,
    logger: { info() {} },
  });
  const result = await sender.sendWhatsAppOtp({ phone: "9876543210", otp: "123456", language: "en" });
  assert.equal(result.mode, "meta");
  assert.equal(result.messageId, "wamid.1");
  assert.match(calls[0].url, /graph\.facebook\.com\/v21\.0\/1234567890\/messages/);
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.type, "template");
  assert.equal(body.template.name, "ayvam_otp_auth");
  assert.equal(calls[0].options.headers.Authorization, "Bearer meta-token");

test("sendWhatsAppOtp sends Meta text when template mode is disabled", async () => {
  const { calls, fetchImpl } = fakeFetch({ messages: [{ id: "wamid.2" }] });
  const sender = createWhatsAppOtpSender({
    env: {
      WHATSAPP_ACCESS_TOKEN: "meta-token",
      WHATSAPP_PHONE_NUMBER_ID: "1234567890",
      WHATSAPP_OTP_USE_TEMPLATE: "false",
      NODE_ENV: "test",
    },
    fetchImpl,
    logger: { info() {} },
  });
  const result = await sender.sendWhatsAppOtp({ phone: "+919876543210", otp: "654321", language: "en" });
  assert.equal(result.mode, "meta");
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.type, "text");
  assert.match(body.text.body, /\*654321\*/);
});

test("sendWhatsAppOtp falls back to Twilio WhatsApp when Meta fails", async () => {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes("graph.facebook.com")) {
      return { ok: false, status: 400, async json() { return {}; } };
    }
    return { ok: true, status: 201, async json() { return { sid: "SM123" }; } };
  };
  const sender = createWhatsAppOtpSender({
    env: {
      WHATSAPP_ACCESS_TOKEN: "meta-token",
      WHATSAPP_PHONE_NUMBER_ID: "1234567890",
      TWILIO_ACCOUNT_SID: "ACtest",
      TWILIO_AUTH_TOKEN: "token",
      TWILIO_WHATSAPP_FROM: "whatsapp:+14155238886",
      NODE_ENV: "test",
    },
    fetchImpl,
    logger: { info() {} },
  });
  const result = await sender.sendWhatsAppOtp({ phone: "9876543210", otp: "123456", language: "en" });
  assert.equal(result.mode, "twilio-whatsapp");
  assert.equal(result.messageId, "SM123");
  assert.equal(calls.length, 2);
  const form = new URLSearchParams(calls[1].options.body);
  assert.equal(form.get("To"), "whatsapp:+919876543210");
});

test("sendWhatsAppOtp returns a clear not-configured error without providers", async () => {
  const sender = createWhatsAppOtpSender({
    env: { NODE_ENV: "test" },
    fetchImpl: async () => { throw new Error("must not be called"); },
    logger: { info() {} },
  });
  await assert.rejects(
    sender.sendWhatsAppOtp({ phone: "9876543210", otp: "123456" }),
    (error) => {
      assert.equal(error.code, "WHATSAPP_OTP_NOT_CONFIGURED");
      assert.match(error.message, /WhatsApp OTP is not configured yet/);
      assert.match(error.message, /Email OTP|Guest/);
      return true;
    }
  );
});

test("sendWhatsAppOtp logs the OTP when ALLOW_CONSOLE_OTP=true (non-production)", async () => {
  const entries = [];
  const sender = createWhatsAppOtpSender({
    env: { NODE_ENV: "development", ALLOW_CONSOLE_OTP: "true" },
    fetchImpl: async () => { throw new Error("must not be called"); },
    logger: { info: (message) => entries.push(message) },
  });
  const result = await sender.sendWhatsAppOtp({ phone: "9876543210", otp: "123456" });
  assert.equal(result.mode, "console");
  assert.match(entries.join("\n"), /123456/);
});

test("console OTP stays disabled in production", async () => {
  const sender = createWhatsAppOtpSender({
    env: { NODE_ENV: "production", ALLOW_CONSOLE_OTP: "true" },
    fetchImpl: async () => { throw new Error("must not be called"); },
    logger: { info() {} },
  });
  await assert.rejects(
    sender.sendWhatsAppOtp({ phone: "9876543210", otp: "123456" }),
    /not configured yet/
  );
});

test("phone OTP service verifies and issues a one-time ticket", async () => {
  let sentCode = "";
  const service = createPhoneOtpService({
    generateCode: () => "123456",
    deliver: async (_phone, code) => { sentCode = code; },
  });
  await service.request("+919876543210", "127.0.0.1", "en");
  assert.equal(sentCode, "123456");
  const ticket = service.verify("+919876543210", "123456");
  assert.equal(typeof ticket, "string");
  assert.equal(service.consumeTicket(ticket, "+919876543210"), true);
  assert.equal(service.consumeTicket(ticket, "+919876543210"), false);
});

test("phone OTP service rejects wrong codes, expires, and throttles resends", async () => {
  let time = 1000000;
  const service = createPhoneOtpService({
    now: () => time,
    generateCode: () => "123456",
    deliver: async () => {},
  });
  await service.request("+919876543210", "127.0.0.1", "en");
  assert.throws(() => service.verify("+919876543210", "000000"), /incorrect/);
  await assert.rejects(service.request("+919876543210", "127.0.0.1", "en"), /one minute/);
  time += 5 * 60 * 1000;
  assert.throws(() => service.verify("+919876543210", "123456"), /expired/);
});

test("phone OTP service preserves not-configured delivery errors", async () => {
  const service = createPhoneOtpService({
    generateCode: () => "123456",
    deliver: async () => {
      const error = new Error("WhatsApp OTP is not configured yet.");
      error.code = "WHATSAPP_OTP_NOT_CONFIGURED";
      throw error;
    },
  });
  await assert.rejects(service.request("+919876543210", "127.0.0.1", "en"), (error) => {
    assert.equal(error.code, "WHATSAPP_OTP_NOT_CONFIGURED");
    return true;
  });
});

});
