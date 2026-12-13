"use strict";

// Phone OTP challenge store for WhatsApp/SMS login. Mirrors the email OTP
// service (emailOtp.js): hashed codes, 5-minute expiry, resend cooldown,
// hourly caps, max verify attempts, and one-time verification tickets.
// The `deliver` callback owns channel selection (WhatsApp vs SMS).

const crypto = require("node:crypto");

const CODE_TTL_MS = 5 * 60 * 1000;
const TICKET_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const REQUEST_WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_HOUR = 5;
const MAX_REQUESTS_PER_IP_PER_HOUR = 10;
const MAX_VERIFY_ATTEMPTS = 5;

class PhoneOtpError extends Error {
  constructor(code, message, providerCode = null, providerMessage = null) {
    super(message);
    this.code = code;
    this.providerCode = providerCode;
    this.providerMessage = providerMessage;
  }
}

function createPhoneOtpService({
  deliver,
  now = () => Date.now(),
  generateCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0"),
} = {}) {
  const challenges = new Map();
  const requestHistory = new Map();
  const tickets = new Map();

  function hashCode(salt, code) {
    return crypto.createHash("sha256").update(salt).update(code).digest();
  }

  async function request(phone, requester, language = "en") {
    const sentAt = now();
    for (const [key, timestamps] of requestHistory.entries()) {
      const recent = timestamps.filter((t) => sentAt - t < REQUEST_WINDOW_MS);
      if (recent.length) requestHistory.set(key, recent);
      else requestHistory.delete(key);
    }
    for (const [ticketHash, record] of tickets.entries()) {
      if (record.expiresAt <= sentAt) tickets.delete(ticketHash);
    }

    const history = (requestHistory.get(phone) || []).filter(
      (t) => sentAt - t < REQUEST_WINDOW_MS
    );
    const requesterKey = `requester:${requester}`;
    const requesterHistory = (requestHistory.get(requesterKey) || []).filter(
      (t) => sentAt - t < REQUEST_WINDOW_MS
    );
    if (history.length > 0 && sentAt - history[history.length - 1] < RESEND_COOLDOWN_MS) {
      throw new PhoneOtpError(
        "OTP_COOLDOWN",
        "Wait one minute before requesting another verification code."
      );
    }
    if (history.length >= MAX_REQUESTS_PER_HOUR) {
      throw new PhoneOtpError("OTP_RATE_LIMITED", "Too many verification requests. Try again later.");
    }
    if (requesterHistory.length >= MAX_REQUESTS_PER_IP_PER_HOUR) {
      throw new PhoneOtpError("OTP_RATE_LIMITED", "Too many verification requests. Try again later.");
    }

    history.push(sentAt);
    requestHistory.set(phone, history);
    requesterHistory.push(sentAt);
    requestHistory.set(requesterKey, requesterHistory);

    const code = generateCode();
    const salt = crypto.randomBytes(16);
    challenges.set(phone, {
      salt,
      codeHash: hashCode(salt, code),
      expiresAt: sentAt + CODE_TTL_MS,
      attempts: 0,
    });

    try {
      await deliver(phone, code, language);
    } catch (error) {
      challenges.delete(phone);
      // Preserve clear "not configured" guidance instead of masking it.
      if (error && (error.code === "WHATSAPP_OTP_NOT_CONFIGURED" || error.code === "SMS_OTP_NOT_CONFIGURED")) {
        throw new PhoneOtpError(error.code, error.message);
      }
      throw new PhoneOtpError(
        "OTP_DELIVERY_FAILED",
        "We could not send the verification code. Please try again in a moment.",
        error?.providerCode ?? error?.code ?? null,
        error?.providerMessage ?? null
      );
    }
    return code;
  }

  function verify(phone, code) {
    const challenge = challenges.get(phone);
    if (!challenge || challenge.expiresAt <= now()) {
      challenges.delete(phone);
      throw new PhoneOtpError("OTP_EXPIRED", "That verification code expired. Request a new one.");
    }
    if (!/^\d{6}$/.test(code)) {
      throw new PhoneOtpError("OTP_INVALID", "Enter the 6-digit verification code.");
    }
    if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
      challenges.delete(phone);
      throw new PhoneOtpError(
        "OTP_ATTEMPTS_EXCEEDED",
        "Too many incorrect codes. Request a new verification code."
      );
    }
    challenge.attempts += 1;
    const candidate = hashCode(challenge.salt, code);
    if (!crypto.timingSafeEqual(candidate, challenge.codeHash)) {
      throw new PhoneOtpError("OTP_INVALID", "That verification code is incorrect.");
    }
    challenges.delete(phone);
    const ticket = crypto.randomBytes(32).toString("base64url");
    tickets.set(crypto.createHash("sha256").update(ticket).digest("hex"), {
      phone,
      expiresAt: now() + TICKET_TTL_MS,
    });
    return ticket;
  }

  function consumeTicket(ticket, phone) {
    const ticketHash = crypto.createHash("sha256").update(String(ticket || "")).digest("hex");
    const record = tickets.get(ticketHash);
    if (!record) return false;
    tickets.delete(ticketHash);
    return record.expiresAt > now() && record.phone === phone;
  }

  return { request, verify, consumeTicket };
}

module.exports = {
  createPhoneOtpService,
  PhoneOtpError,
  CODE_TTL_MS,
  TICKET_TTL_MS,
};
