"use strict";

// WhatsApp (and SMS fallback) OTP delivery for mobile-number login.
//
// Provider order for channel "whatsapp":
//   1. Meta WhatsApp Cloud API — Authentication template message
//      (WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID), or a localized
//      text message when WHATSAPP_OTP_USE_TEMPLATE=false.
//   2. Twilio WhatsApp API (TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN +
//      TWILIO_WHATSAPP_FROM, legacy TWILIO_WHATSAPP_NUMBER also accepted).
//   3. Console fallback for local testing when ALLOW_CONSOLE_OTP=true
//      (never in production).
// If nothing is configured, throws WhatsAppOtpError with code
// WHATSAPP_OTP_NOT_CONFIGURED and a user-friendly message pointing at
// Email OTP / Guest Mode. For channel "sms" (Normal SMS OTP) delivery uses
// Fast2SMS (FAST2SMS_API_KEY) when configured, otherwise Twilio Programmable
// SMS with TWILIO_SMS_FROM (or the legacy SMS_OTP_FROM_NUMBER setting), then
// the console fallback for local testing.

const { normalizePhoneNumber } = require("./authValidation");
const { normalizeLanguageCode } = require("./languageRegistry");

const GRAPH_VERSION = "v21.0";
const DEFAULT_TEMPLATE_NAME = "ayvam_otp_auth";
const WHATSAPP_NOT_CONFIGURED_MESSAGE =
  "WhatsApp OTP is not configured yet. Please sign in with Email OTP or continue as Guest.";
const SMS_NOT_CONFIGURED_MESSAGE =
  "Normal SMS OTP is not configured yet. Please choose WhatsApp OTP, Email OTP, or Guest mode.";

class WhatsAppOtpError extends Error {
  constructor(code, message, providerCode = null, providerMessage = null) {
    super(message);
    this.code = code;
    this.providerCode = providerCode;
    this.providerMessage = providerMessage;
  }
}

// Extract provider error details from Twilio/Meta/Fast2SMS JSON bodies without
// keeping the raw payload (which must never reach the HTTP client or logs with secrets/OTPs).
function extractProviderError(errBody) {
  if (!errBody || typeof errBody !== "object") return { providerCode: null, providerMessage: null };
  const codeRaw = errBody?.code ?? errBody?.error?.code ?? errBody?.status_code ?? errBody?.statusCode ?? null;
  const providerCode = codeRaw == null || codeRaw === "" ? null : String(codeRaw).slice(0, 64);
  const msgRaw = errBody?.message ?? errBody?.error?.message ?? null;
  const providerMessage = typeof msgRaw === "string" && msgRaw.trim() ? msgRaw.trim().slice(0, 500) : null;
  return { providerCode, providerMessage };
}

async function providerError(response, code, fallbackMessage) {
  const errBody = await response.json().catch(() => null);
  const { providerCode, providerMessage } = extractProviderError(errBody);
  return new WhatsAppOtpError(code, fallbackMessage, providerCode, providerMessage);
}

// Short localized OTP texts for the core languages; other scheduled
// languages reuse the English text (the Meta template carries its own
// translations, and Twilio sends whatever text we pass here).
const OTP_TEXTS = {
  en: (otp) => `Your AYVAM AI login OTP is *${otp}*. Valid for 5 minutes.`,
  hi: (otp) => `आपका AYVAM AI लॉगिन OTP *${otp}* है। 5 मिनट के लिए वैध है।`,
  te: (otp) => `మీ AYVAM AI లాగిన్ OTP *${otp}*. 5 నిమిషాలు చెల్లుతుంది.`,
  ta: (otp) => `உங்கள் AYVAM AI உள்நுழைவு OTP *${otp}*. 5 நிமிடங்களுக்கு செல்லுபடியாகும்.`,
};

function createOtpText(language, otp) {
  const code = normalizeLanguageCode(language);
  return (OTP_TEXTS[code] || OTP_TEXTS.en)(otp);
}

/** Plain SMS body required for Normal SMS OTP (no WhatsApp `*bold*` markers). */
function createSmsOtpText(otp) {
  return `Your AYVAM AI verification code is ${otp}. Valid for 5 minutes.`;
}

function fast2SmsConfig(env) {
  const apiKey = String(env.FAST2SMS_API_KEY || "").trim();
  if (!apiKey) return null;
  return {
    apiKey,
    senderId: String(env.FAST2SMS_SENDER_ID || "").trim(),
  };
}

function buildFast2SmsPayload({ phone, otp, senderId = "" }) {
  const digits = String(normalizePhoneNumber(phone) || phone).replace(/\D/g, "");
  const recipient = digits.startsWith("91") && digits.length > 10 ? digits.slice(2) : digits;
  return {
    route: "v3",
    ...(senderId ? { sender_id: senderId } : {}),
    message: createSmsOtpText(otp),
    language: "english",
    flash: 0,
    numbers: recipient,
  };
}

function isConsoleOtpEnabled(env) {
  return env.ALLOW_CONSOLE_OTP === "true" && env.NODE_ENV !== "production";
}

function metaConfig(env) {
  const accessToken = String(env.WHATSAPP_ACCESS_TOKEN || "").trim();
  const phoneNumberId = String(env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  if (!accessToken || !phoneNumberId) return null;
  return {
    accessToken,
    phoneNumberId,
    templateName:
      String(env.WHATSAPP_OTP_TEMPLATE_NAME || "").trim() || DEFAULT_TEMPLATE_NAME,
    useTemplate: String(env.WHATSAPP_OTP_USE_TEMPLATE || "true").toLowerCase() !== "false",
  };
}

function twilioConfig(env) {
  const accountSid = String(env.TWILIO_ACCOUNT_SID || "").trim();
  const authToken = String(env.TWILIO_AUTH_TOKEN || "").trim();
  if (!accountSid || !authToken) return null;
  return { accountSid, authToken };
}

const E164_RE = /^\+[1-9]\d{7,14}$/;
function cleanFromRaw(value) {
  return String(value || "").trim().replace(/^['"]+|['"]+$/g, "").trim().replace(/^whatsapp:/i, "").trim();
}
function whatsappFrom(env) {
  const raw = cleanFromRaw(env.TWILIO_WHATSAPP_FROM || env.TWILIO_WHATSAPP_NUMBER || "");
  if (!raw || !E164_RE.test(raw)) return "";
  if (!raw) return "";
  return raw.startsWith("whatsapp:") ? raw : `whatsapp:${raw}`;
}

function smsFrom(env) {
  const raw = cleanFromRaw(env.TWILIO_SMS_FROM || env.SMS_OTP_FROM_NUMBER || "");
  return E164_RE.test(raw) ? raw : "";
}

function buildMetaTemplatePayload({ phone, otp, language, templateName }) {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: String(phone).replace(/\D/g, ""),
    type: "template",
    template: {
      name: templateName,
      language: { code: normalizeLanguageCode(language), policy: "deterministic" },
      components: [
        { type: "body", parameters: [{ type: "text", text: String(otp) }] },
        {
          type: "buttons",
          sub_type: "url",
          index: "0",
          parameters: [{ type: "text", text: String(otp) }],
        },
      ],
    },
  };
}

function buildMetaTextPayload({ phone, otp, language }) {
  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: String(phone).replace(/\D/g, ""),
    type: "text",
    text: { body: createOtpText(language, otp) },
  };
}

function buildTwilioForm({ phone, otp, language, from, whatsapp = true }) {
  const target = normalizePhoneNumber(phone) || String(phone);
  return new URLSearchParams({
    To: whatsapp ? `whatsapp:${target}` : target,
    From: from,
    // Normal SMS OTP uses plain text; WhatsApp keeps the localized message.
    Body: whatsapp ? createOtpText(language, otp) : createSmsOtpText(otp),
  });
}

// POSTs one Twilio Programmable SMS to
// POST https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json
// with From=TWILIO_SMS_FROM and To=<E.164> (no `whatsapp:` prefix).
async function postTwilioSms(fetchImpl, { accountSid, authToken, from, phone, otp }) {
  const e164 = normalizePhoneNumber(phone) || String(phone);
  const form = new URLSearchParams({
    To: e164,
    From: from,
    Body: createSmsOtpText(otp),
  });
  const auth = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
  const response = await fetchImpl(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!response.ok) {
    throw await providerError(response, "SMS_PROVIDER_ERROR", `SMS provider rejected the message (HTTP ${response.status}).`);
  }
  const result = await response.json().catch(() => null);
  return result?.sid || null;
}

async function postFast2Sms(fetchImpl, { apiKey, senderId, phone, otp }) {
  const response = await fetchImpl("https://api.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: { authorization: apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(buildFast2SmsPayload({ phone, otp, senderId })),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw await providerError(response, "SMS_PROVIDER_ERROR", `SMS provider rejected the message (HTTP ${response.status}).`);
  }
  const result = await response.json().catch(() => null);
  return result?.request_id || null;
}

async function postJson(fetchImpl, url, payload, headers) {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw await providerError(response, "WHATSAPP_PROVIDER_ERROR", `WhatsApp provider rejected the message (HTTP ${response.status}).`);
  }
  const result = await response.json().catch(() => null);
  return result?.messages?.[0]?.id || result?.sid || null;
}

async function postForm(fetchImpl, url, form, headers) {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers },
    body: form.toString(),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw await providerError(response, "WHATSAPP_PROVIDER_ERROR", `WhatsApp provider rejected the message (HTTP ${response.status}).`);
  }
  const result = await response.json().catch(() => null);
  return result?.sid || null;
}

function createWhatsAppOtpSender({
  env = process.env,
  fetchImpl = globalThis.fetch,
  logger = console,
} = {}) {
  const messagesUrl = (sid) =>
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;

  async function sendViaMeta(e164, otp, language) {
    const config = metaConfig(env);
    const payload = config.useTemplate
      ? buildMetaTemplatePayload({ phone: e164, otp, language, templateName: config.templateName })
      : buildMetaTextPayload({ phone: e164, otp, language });
    const messageId = await postJson(
      fetchImpl,
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(config.phoneNumberId)}/messages`,
      payload,
      { Authorization: `Bearer ${config.accessToken}` }
    );
    return { mode: "meta", messageId };
  }

  async function sendViaTwilio(e164, otp, language, { whatsapp = true } = {}) {
    const config = twilioConfig(env);
    const from = whatsapp ? whatsappFrom(env) : smsFrom(env);
    const auth = `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`;
    const messageId = await postForm(
      fetchImpl,
      messagesUrl(config.accountSid),
      buildTwilioForm({ phone: e164, otp, language, from, whatsapp }),
      { Authorization: auth }
    );
    return { mode: whatsapp ? "twilio-whatsapp" : "twilio-sms", messageId };
  }

  async function sendViaFast2Sms(e164, otp) {
    const config = fast2SmsConfig(env);
    const messageId = await postFast2Sms(fetchImpl, {
      apiKey: config.apiKey,
      senderId: config.senderId,
      phone: e164,
      otp: String(otp),
    });
    return { mode: "fast2sms-sms", messageId };
  }

  /** True when at least one real delivery provider is configured. */
  function isConfigured(channel = "whatsapp") {
    if (channel === "sms") {
      return Boolean(
        fast2SmsConfig(env) || (twilioConfig(env) && smsFrom(env))
      );
    }
    return Boolean(metaConfig(env) || (twilioConfig(env) && whatsappFrom(env)));
  }

  function assertSendable(e164, otp) {
    if (!e164) {
      throw new WhatsAppOtpError("INVALID_PHONE", "Enter a valid mobile number, such as +91 9876543210.");
    }
    if (!/^\d{6}$/.test(String(otp || ""))) {
      throw new WhatsAppOtpError("INVALID_OTP", "A 6-digit OTP is required.");
    }
  }

  async function sendWhatsAppOtp({ phone, otp, language = "en" } = {}) {
    const e164 = normalizePhoneNumber(phone);
    assertSendable(e164, otp);
    let lastError = null;
    if (metaConfig(env)) {
      try {
        return await sendViaMeta(e164, String(otp), language);
      } catch (error) {
        lastError = error;
      }
    }
    if (twilioConfig(env) && whatsappFrom(env)) {
      try {
        return await sendViaTwilio(e164, String(otp), language, { whatsapp: true });
      } catch (error) {
        lastError = error;
      }
    }
    if (lastError) throw lastError;
    if (isConsoleOtpEnabled(env)) {
      logger.info(`[WhatsApp OTP][console] to=***${e164.slice(-4)} otp=${otp} (ALLOW_CONSOLE_OTP)`);
      return { mode: "console", messageId: null };
    }
    throw new WhatsAppOtpError("WHATSAPP_OTP_NOT_CONFIGURED", WHATSAPP_NOT_CONFIGURED_MESSAGE);
  }

  async function sendSmsOtp({ phone, otp, language = "en" } = {}) {
    const e164 = normalizePhoneNumber(phone);
    assertSendable(e164, otp);
    let lastError = null;
    // Fast2SMS / MSG91-style provider first when FAST2SMS_API_KEY is set.
    if (fast2SmsConfig(env)) {
      try {
        return await sendViaFast2Sms(e164, String(otp));
      } catch (error) {
        lastError = error;
      }
    }
    // Twilio Programmable SMS (To = E.164 without the `whatsapp:` prefix).
    if (twilioConfig(env) && smsFrom(env)) {
      try {
        const config = twilioConfig(env);
        const messageId = await postTwilioSms(fetchImpl, {
          accountSid: config.accountSid,
          authToken: config.authToken,
          from: smsFrom(env),
          phone: e164,
          otp: String(otp),
        });
        return { mode: "twilio-sms", messageId };
      } catch (error) {
        lastError = error;
      }
    }
    if (lastError) throw lastError;
    if (isConsoleOtpEnabled(env)) {
      logger.info(`[SMS OTP][console] to=***${e164.slice(-4)} otp=${otp} (ALLOW_CONSOLE_OTP)`);
      return { mode: "console", messageId: null };
    }
    throw new WhatsAppOtpError("SMS_OTP_NOT_CONFIGURED", SMS_NOT_CONFIGURED_MESSAGE);
  }

  return {
    sendWhatsAppOtp,
    sendSmsOtp,
    isConfigured,
    isConsoleOtpEnabled: () => isConsoleOtpEnabled(env),
  };
}

module.exports = {
  GRAPH_VERSION,
  DEFAULT_TEMPLATE_NAME,
  WHATSAPP_NOT_CONFIGURED_MESSAGE,
  SMS_NOT_CONFIGURED_MESSAGE,
  WhatsAppOtpError,
  createOtpText,
  createSmsOtpText,
  fast2SmsConfig,
  buildFast2SmsPayload,
  postTwilioSms,
  postFast2Sms,
  isConsoleOtpEnabled,
  metaConfig,
  twilioConfig,
  smsFrom,
  whatsappFrom,
  buildMetaTemplatePayload,
  buildMetaTextPayload,
  buildTwilioForm,
  extractProviderError,
  createWhatsAppOtpSender,
};

