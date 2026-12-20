const crypto = require("node:crypto");

const CODE_TTL_MS = 10 * 60 * 1000;
const TICKET_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const REQUEST_WINDOW_MS = 60 * 60 * 1000;
const MAX_REQUESTS_PER_HOUR = 5;
const MAX_REQUESTS_PER_IP_PER_HOUR = 10;
const MAX_VERIFY_ATTEMPTS = 5;

class EmailOtpError extends Error {
  constructor(code, message, providerCode = null) {
    super(message);
    this.code = code;
    this.providerCode = providerCode;
  }
}

function isDevelopmentOtpEnabled(nodeEnv, setting) {
  return nodeEnv !== "production" && setting === "true";
}

function createEmailOtpService({
  deliver,
  now = () => Date.now(),
  generateCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, "0"),
}) {
  const challenges = new Map();
  const requestHistory = new Map();
  const tickets = new Map();

  function hashCode(salt, code) {
    return crypto.createHash("sha256").update(salt).update(code).digest();
  }

  async function request(email, requester) {
    const sentAt = now();
    // Clean up old entries in request history and tickets
    for (const [key, timestamps] of requestHistory.entries()) {
      const recent = timestamps.filter(
        (timestamp) => sentAt - timestamp < REQUEST_WINDOW_MS
      );
      if (recent.length) requestHistory.set(key, recent);
      else requestHistory.delete(key);
    }
    for (const [ticketHash, record] of tickets.entries()) {
      if (record.expiresAt <= sentAt) tickets.delete(ticketHash);
    }

    // Check rate limits (hourly window) BEFORE generating OTP
    const history = (requestHistory.get(email) || []).filter(
      (timestamp) => sentAt - timestamp < REQUEST_WINDOW_MS
    );
    const requesterKey = `requester:${requester}`;
    const requesterHistory = (requestHistory.get(requesterKey) || []).filter(
      (timestamp) => sentAt - timestamp < REQUEST_WINDOW_MS
    );
    if (history.length >= MAX_REQUESTS_PER_HOUR) {
      throw new EmailOtpError(
        "OTP_RATE_LIMITED",
        "Too many verification requests. Try again later."
      );
    }
    if (requesterHistory.length >= MAX_REQUESTS_PER_IP_PER_HOUR) {
      throw new EmailOtpError(
        "OTP_RATE_LIMITED",
        "Too many verification requests. Try again later."
      );
    }

    // Cooldown check: if last successful request was within RESEND_COOLDOWN_MS
    if (
      history.length > 0 &&
      sentAt - history[history.length - 1] < RESEND_COOLDOWN_MS
    ) {
      throw new EmailOtpError(
        "OTP_COOLDOWN",
        "Wait one minute before requesting another verification code."
      );
    }

    // Generate OTP and store challenge
    const code = generateCode();
    const salt = crypto.randomBytes(16);
    challenges.set(email, {
      salt,
      codeHash: hashCode(salt, code),
      expiresAt: sentAt + CODE_TTL_MS,
      attempts: 0,
    });

    // Attempt delivery first
    try {
      await deliver(email, code, requester);
    } catch (error) {
      // Delivery failed: remove challenge, do NOT record cooldown
      challenges.delete(email);
      throw new EmailOtpError(
        "EMAIL_SEND_FAILED",
        "We could not send the verification email. Check the email service configuration.",
        error?.code || null
      );
    }

    // Delivery succeeded: NOW record the request in history (cooldown & rate limit)
    history.push(sentAt);
    requestHistory.set(email, history);
    requesterHistory.push(sentAt);
    requestHistory.set(requesterKey, requesterHistory);

    return code;
  }

  function verify(email, code) {
    const challenge = challenges.get(email);
    if (!challenge || challenge.expiresAt <= now()) {
      challenges.delete(email);
      throw new EmailOtpError(
        "OTP_EXPIRED",
        "That verification code expired. Request a new one."
      );
    }
    if (!/^\d{6}$/.test(code)) {
      throw new EmailOtpError(
        "OTP_INVALID",
        "Enter the 6-digit verification code."
      );
    }
    if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
      challenges.delete(email);
      throw new EmailOtpError(
        "OTP_ATTEMPTS_EXCEEDED",
        "Too many incorrect codes. Request a new verification email."
      );
    }

    challenge.attempts += 1;
    const candidate = hashCode(challenge.salt, code);
    if (!crypto.timingSafeEqual(candidate, challenge.codeHash)) {
      throw new EmailOtpError(
        "OTP_INVALID",
        "That verification code is incorrect."
      );
    }

    challenges.delete(email);
    const ticket = crypto.randomBytes(32).toString("base64url");
    tickets.set(crypto.createHash("sha256").update(ticket).digest("hex"), {
      email,
      expiresAt: now() + TICKET_TTL_MS,
    });
    return ticket;
  }

  function consumeTicket(ticket, email) {
    const ticketHash = crypto
      .createHash("sha256")
      .update(String(ticket || ""))
      .digest("hex");
    const record = tickets.get(ticketHash);
    if (!record) return false;
    tickets.delete(ticketHash);
    return record.expiresAt > now() && record.email === email;
  }

  return { request, verify, consumeTicket };
}

module.exports = {
  createEmailOtpService,
  EmailOtpError,
  isDevelopmentOtpEnabled,
};
