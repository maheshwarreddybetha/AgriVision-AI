const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const firebaseAdmin = require("firebase-admin");
const nodemailer = require("nodemailer");
const { createResendEmailDelivery } = require("./emailDelivery");
const {
  createEmailOtpService,
  isDevelopmentOtpEnabled,
} = require("./emailOtp");
const {
  normalizeUsername,
  validUsername,
  parseFarmerLocation,
  normalizePhoneNumber,
} = require("./authValidation");
const { createPhoneOtpService } = require("./phoneOtp");
const { createWhatsAppOtpSender } = require("./whatsappOtp");
const { createWhatsAppWelcomeSender } = require("./whatsappWelcome");

const scrypt = promisify(crypto.scrypt);
const db = new DatabaseSync(path.join(__dirname, "ayvam-auth.sqlite"));

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS farmers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT COLLATE NOCASE UNIQUE,
    mobile TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    farm_location TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS farmer_sessions (
    token_hash TEXT PRIMARY KEY,
    farmer_id TEXT NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS farmer_sessions_expiry
  ON farmer_sessions(expires_at);
`);

const farmerColumns = db.prepare("PRAGMA table_info(farmers)").all();
if (!farmerColumns.some((column) => column.name === "firebase_uid")) {
  db.exec("ALTER TABLE farmers ADD COLUMN firebase_uid TEXT");
}
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS farmers_firebase_uid
  ON farmers(firebase_uid)
  WHERE firebase_uid IS NOT NULL;
`);

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
let emailTransport;
const resendEmailDelivery = createResendEmailDelivery({
  apiKey: process.env.RESEND_API_KEY,
  from: process.env.RESEND_FROM,
});

// Startup check: log email delivery configuration status (no secrets)
function logEmailConfigStatus() {
  const hasResend = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM);
  const hasSmtp = Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );
  console.info(
    `[Email OTP] Delivery configured: ${hasResend ? "Resend (HTTPS)" : hasSmtp ? "SMTP" : "none"}`
  );
  if (!hasResend && !hasSmtp && process.env.NODE_ENV === "production") {
    console.warn("[Email OTP] WARNING: No email delivery provider configured in production.");
  }
}
logEmailConfigStatus();

function getEmailTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !Number.isInteger(port) || !user || !pass) {
    return null;
  }
  if (!emailTransport) {
    emailTransport = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: { user, pass },
    });
  }
  return emailTransport;
}

const emailOtpService = createEmailOtpService({
  deliver: async (email, code) => {
    if (isDevEmailOtpEnabled()) {
      const [localPart, domain] = email.split("@");
      const maskedEmail = `${localPart.slice(0, 1)}***@${domain}`;
      console.info(`[DEV ONLY] Email OTP for ${maskedEmail}: ${code}`);
      return;
    }
    if (resendEmailDelivery) {
      await resendEmailDelivery(email, code);
      return;
    }
    const transport = getEmailTransport();
    if (!transport) {
      throw new Error("Email delivery is not configured.");
    }
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: email,
      subject: "Your AYVAM AI verification code",
      text: `Your AYVAM AI verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
      html: `<p>Your AYVAM AI verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>It expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
    });
  },
});

function isDevEmailOtpEnabled() {
  return isDevelopmentOtpEnabled(
    process.env.NODE_ENV,
    process.env.EMAIL_OTP_DEV_MODE
  );
}

// Mobile-number OTP (WhatsApp first, SMS fallback). Delivery is delegated to
// whatsappOtp.js, which reads the provider credentials from process.env.
const whatsappOtpSender = createWhatsAppOtpSender();
const phoneOtpService = createPhoneOtpService({
  deliver: async (phone, code, language) => {
    await whatsappOtpSender.sendWhatsAppOtp({ phone, otp: code, language });
  },
});
const smsOtpService = createPhoneOtpService({
  deliver: async (phone, code, language) => {
    await whatsappOtpSender.sendSmsOtp({ phone, otp: code, language });
  },
});
const PHONE_OTP_SERVICES = { whatsapp: phoneOtpService, sms: smsOtpService };
const whatsappWelcomeSender = createWhatsAppWelcomeSender();
const pendingWelcomeTasks = new Set();
function triggerWelcomeNote({ phone, name, language, isNewUser }) {
  try {
    const task = whatsappWelcomeSender.triggerWhatsAppWelcomeNote({ phone, name, language, isNewUser });
    pendingWelcomeTasks.add(task);
    const done = () => pendingWelcomeTasks.delete(task);
    task.then(done, done);
    return task;
  } catch (error) {
    console.error("[WhatsApp welcome] trigger failed:", error?.message || error);
    return Promise.resolve({ sent: false, reason: "error" });
  }
}

function getFirebaseAuth() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const hasApplicationCredentials =
    Boolean(serviceAccountJson) ||
    Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS);
  if (!hasApplicationCredentials) {
    return null;
  }

  const existingApp = firebaseAdmin.apps.find(
    (app) => app.name === "ayvam-auth"
  );
  if (existingApp) {
    return firebaseAdmin.auth(existingApp);
  }

  const credential = serviceAccountJson
    ? firebaseAdmin.credential.cert(JSON.parse(serviceAccountJson))
    : firebaseAdmin.credential.applicationDefault();

  const app = firebaseAdmin.initializeApp(
    {
      credential,
      ...(process.env.FIREBASE_PROJECT_ID
        ? { projectId: process.env.FIREBASE_PROJECT_ID }
        : {}),
    },
    "ayvam-auth"
  );
  return firebaseAdmin.auth(app);
}

function suggestBase(name) {
  const base = String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 17);

  return base || "farmer";
}

function availableUsername(name) {
  const base = suggestBase(name);
  for (let i = 0; i < 30; i++) {
    const suffix = String(crypto.randomInt(10, 1000));
    const candidate = `${base.slice(0, 24 - suffix.length - 1)}_${suffix}`;
    if (!db.prepare("SELECT 1 FROM farmers WHERE username = ?").get(candidate)) {
      return candidate;
    }
  }
  return `farmer_${crypto.randomBytes(5).toString("hex")}`;
}

function tokenHash(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return "";
}

function readSessionToken(req) {
  const authorization = String(req.headers.authorization || "");
  const bearer = /^Bearer\s+(.+)$/i.exec(authorization);
  return bearer?.[1]?.trim() || readCookie(req, "ayvam_session");
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `ayvam_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_MS / 1000)}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `ayvam_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`
  );
}

function publicFarmer(row) {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    mobile: row.mobile,
    language: row.language,
    farmLocation: JSON.parse(row.farm_location || "{}"),
    createdAt: row.created_at,
  };
}

async function hashPassword(password, salt) {
  const result = await scrypt(password, salt, 64, {
    N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024,
  });
  return result.toString("hex");
}

module.exports = function registerAuthRoutes(app) {
  const farmerById = db.prepare("SELECT * FROM farmers WHERE id = ?");
  const sessionByHash = db.prepare(`
    SELECT farmer_id, expires_at FROM farmer_sessions WHERE token_hash = ?
  `);

  function requireFarmer(req, res, next) {
    const token = readSessionToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: "Please log in." });
    }

    const hash = tokenHash(token);
    const session = sessionByHash.get(hash);

    if (!session || session.expires_at <= Date.now()) {
      db.prepare("DELETE FROM farmer_sessions WHERE token_hash = ?").run(hash);
      clearSessionCookie(res);
      return res.status(401).json({ success: false, message: "Session expired. Please log in again." });
    }

    const farmer = farmerById.get(session.farmer_id);
    if (!farmer) {
      return res.status(401).json({ success: false, message: "Farmer account not found." });
    }

    req.farmer = farmer;
    req.sessionHash = hash;
    next();
  }

  async function createSession(farmer, res) {
    const token = crypto.randomBytes(32).toString("base64url");
    const hash = tokenHash(token);

    db.prepare("DELETE FROM farmer_sessions WHERE expires_at <= ?").run(Date.now());
    db.prepare(`
      INSERT INTO farmer_sessions (token_hash, farmer_id, expires_at)
      VALUES (?, ?, ?)
    `).run(hash, farmer.id, Date.now() + SESSION_MS);

    setSessionCookie(res, token);
    return { farmer: publicFarmer(farmer), sessionToken: token };
  }

  const suggestUsername = (req, res) => {
    const name = String(req.body?.name || "").trim();
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: "Enter a name of 2–80 characters." });
    }
    return res.json({ success: true, username: availableUsername(name) });
  };
  app.post("/api/auth/suggest-username", suggestUsername);

  const checkUsername = (req, res) => {
    const username = normalizeUsername(req.query?.u ?? req.body?.username);
    if (!validUsername(username)) {
      return res.status(400).json({
        success: false,
        available: false,
        message: "Use 3–24 lowercase letters, numbers or underscores.",
      });
    }

    const existing = db.prepare(
      "SELECT 1 FROM farmers WHERE username = ?"
    ).get(username);
    return res.json({ success: true, available: !existing });
  };
  app.get("/api/auth/check-username", checkUsername);
  app.post("/api/auth/check-username", checkUsername);

  const isEmailDeliveryConfigured = () =>
    Boolean(resendEmailDelivery || getEmailTransport());

  const isConsoleOtpActive = () => whatsappOtpSender.isConsoleOtpEnabled();
  const isPhoneChannelConfigured = (channel) =>
    whatsappOtpSender.isConfigured(channel) || isConsoleOtpActive();

  function otpErrorResponse(res, error, context = {}) {
    const statusByCode = {
      OTP_COOLDOWN: 429,
      OTP_RATE_LIMITED: 429,
      OTP_DELIVERY_FAILED: 502,
      EMAIL_SEND_FAILED: 502,
      WHATSAPP_OTP_NOT_CONFIGURED: 503,
      SMS_OTP_NOT_CONFIGURED: 503,
      EMAIL_OTP_NOT_CONFIGURED: 503,
    };
    const status = statusByCode[error.code] || 429;
    // Log only message and code, never secrets, OTPs, or full credentials
    if (error.code === "EMAIL_SEND_FAILED" || error.code === "OTP_DELIVERY_FAILED") {
      console.error(`${context.logLabel || "Email OTP delivery failed:"} code=${error.code} providerCode=${error.providerCode ?? "<none>"} message=${error.message || "UNKNOWN"}`);
    }
    const responseBody = {
      success: false,
      code: error.code || "EMAIL_SEND_FAILED",
      message: error.message || "Unable to send a verification email.",
    };
    return res.status(status).json(responseBody);
  }

  // Unified OTP request: { phone, channel: "whatsapp" | "sms" | "email", email, language }
  // `channel` is optional and defaults to "whatsapp" (see phoneOtp CODE_TTL).
  const OTP_EXPIRES_IN_SECONDS = 5 * 60;
  const requestOtp = async (req, res) => {
    const rawChannel = String(req.body?.channel || "").trim().toLowerCase();
    const channel = rawChannel || "whatsapp";
    const language = String(req.body?.language || "en").slice(0, 12);
    if (channel === "email") {
      req.body = { ...(req.body || {}), email: req.body?.email || "" };
      return sendEmailOtp(req, res);
    }
    if (channel !== "whatsapp" && channel !== "sms") {
      return res.status(400).json({
        success: false,
        code: "OTP_CHANNEL_INVALID",
        message: "Choose WhatsApp, SMS or Email to receive your verification code.",
      });
    }
    const phone = normalizePhoneNumber(req.body?.phone || req.body?.mobile);
    if (!phone) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PHONE",
        message: "Enter a valid mobile number, such as +91 9876543210.",
      });
    }
    if (!isPhoneChannelConfigured(channel)) {
      return res.status(503).json({
        success: false,
        ok: false,
        code: channel === "sms" ? "SMS_OTP_NOT_CONFIGURED" : "WHATSAPP_OTP_NOT_CONFIGURED",
        channel,
        message:
          channel === "sms"
            ? "Normal SMS OTP is not configured yet. Please choose WhatsApp OTP, Email OTP, or Guest mode."
            : "WhatsApp OTP is not configured yet. Please sign in with Email OTP or continue as Guest.",
      });
    }
    try {
      const code = await PHONE_OTP_SERVICES[channel].request(
        phone,
        req.ip || "unknown",
        language
      );
      return res.json({
        success: true,
        ok: true,
        channel,
        expiresInSeconds: OTP_EXPIRES_IN_SECONDS,
        phone,
        message:
          channel === "sms"
            ? "Verification code sent by SMS to your mobile number."
            : "Verification code sent on WhatsApp to your mobile number.",
        ...(isConsoleOtpActive() ? { developmentCode: code } : {}),
      });
    } catch (error) {
      return otpErrorResponse(res, error, { logLabel: "Phone OTP delivery failed:" });
    }
  };
  [
    "/api/auth/request-otp",
    "/api/auth/phone-otp/request",
    "/api/auth/send-phone-otp",
    "/api/send-phone-otp",
  ].forEach((route) => app.post(route, requestOtp));

  // Phone OTP verification (WhatsApp or SMS challenge). Codes issued on
  // either channel verify cleanly; the automatic localized WhatsApp Welcome
  // Note still fires on success regardless of the OTP channel.
  const verifyPhoneOtp = (req, res) => {
    const phone = normalizePhoneNumber(req.body?.phone || req.body?.mobile);
    const code = String(req.body?.code || req.body?.otp || "").trim();
    if (!phone) {
      return res.status(400).json({
        success: false,
        ok: false,
        code: "INVALID_PHONE",
        message: "Enter a valid mobile number, such as +91 9876543210.",
      });
    }
    const finishVerify = (verificationToken, channel) => {
      const existing = db.prepare("SELECT name, language FROM farmers WHERE mobile = ?").get(phone);
      triggerWelcomeNote({
        phone,
        name: req.body?.name || existing?.name,
        language: req.body?.language || existing?.language || "en",
        isNewUser: !existing,
      });
      return res.json({ success: true, ok: true, verificationToken, phone, channel });
    };
    // Prefer the channel the caller says issued the code, then fall back to
    // the other service so either channel's code verifies.
    const requested = String(req.body?.channel || "").trim().toLowerCase();
    const ordered = requested === "sms"
      ? [["sms", smsOtpService], ["whatsapp", phoneOtpService]]
      : requested === "whatsapp"
        ? [["whatsapp", phoneOtpService], ["sms", smsOtpService]]
        : [["whatsapp", phoneOtpService], ["sms", smsOtpService]];
    let firstError = null;
    for (const [channel, service] of ordered) {
      try {
        return finishVerify(service.verify(phone, code), channel);
      } catch (error) {
        if (!firstError) firstError = error;
      }
    }
    return res.status(400).json({
      success: false,
      ok: false,
      code: firstError?.code || "OTP_INVALID",
      message: firstError?.message || "Unable to verify this code.",
    });
  };
  [
    "/api/auth/phone-otp/verify",
    "/api/auth/verify-phone-otp",
    "/api/verify-phone-otp",
  ].forEach((route) => app.post(route, verifyPhoneOtp));

  const sendEmailOtp = async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }
    if (!isDevEmailOtpEnabled() && !isEmailDeliveryConfigured()) {
      return res.status(503).json({
        success: false,
        code: "EMAIL_OTP_NOT_CONFIGURED",
        message:
          "Email verification is not configured. Set RESEND_API_KEY and RESEND_FROM, or configure SMTP delivery, on the backend.",
      });
    }
    try {
      const code = await emailOtpService.request(email, req.ip || "unknown");
      return res.json({
        success: true,
        message: isDevEmailOtpEnabled()
          ? "Development verification code written to the backend terminal."
          : "Verification code sent. Check your email.",
        ...(isDevEmailOtpEnabled() ? { developmentCode: code } : {}),
      });
    } catch (error) {
      const status = error.code === "EMAIL_SEND_FAILED" ? 502 : 429;
      if (error.code === "EMAIL_SEND_FAILED") {
        console.error(
          `[Email OTP] send failed: code=${error.code} providerCode=${
            error.providerCode ?? "<none>"
          } message=${error.message || "UNKNOWN"}`
        );
      }
      return res.status(status).json({
        success: false,
        code: error.code || "EMAIL_SEND_FAILED",
        message: error.message || "Unable to send a verification email.",
      });
    }
  };
  [
    "/api/auth/send-otp",
    "/api/auth/email-otp/request",
    "/api/auth/send-email-otp",
    "/api/send-email-otp",
  ].forEach((route) => app.post(route, sendEmailOtp));

  const verifyEmailOtp = (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const code = String(req.body?.code || "").trim();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    try {
      const verificationToken = emailOtpService.verify(email, code);
      return res.json({ success: true, verificationToken });
    } catch (error) {
      return res.status(400).json({
        success: false,
        code: error.code || "EMAIL_OTP_INVALID",
        message: error.message || "Unable to verify this code.",
      });
    }
  };
  [
    "/api/auth/verify-otp",
    "/api/auth/email-otp/verify",
    "/api/auth/verify-email-otp",
    "/api/verify-email-otp",
  ].forEach((route) => app.post(route, verifyEmailOtp));

  const registerWithEmail = async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const verificationToken = String(req.body?.verificationToken || "");
    const name = String(req.body?.name || "").trim();
    const username = normalizeUsername(req.body?.username);
    const password = String(req.body?.password || "");
    const language = String(req.body?.language || "en").slice(0, 12);
    const parsedLocation = parseFarmerLocation(req.body?.farmLocation || {});
    if (!parsedLocation.valid) {
      return res.status(400).json({
        success: false,
        message: parsedLocation.message,
      });
    }
    const farmLocation = parsedLocation.location;

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: "Enter a name between 2 and 80 characters." });
    }
    if (!validUsername(username)) {
      return res.status(400).json({ success: false, message: "Choose a valid username." });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ success: false, message: "Password must be 8–128 characters." });
    }
    if (db.prepare("SELECT 1 FROM farmers WHERE email = ?").get(email)) {
      return res.status(409).json({
        success: false,
        message: "This email already has an account. Sign in with your AYVAM username and password.",
      });
    }
    if (db.prepare("SELECT 1 FROM farmers WHERE username = ?").get(username)) {
      return res.status(409).json({ success: false, message: "That username is already taken." });
    }
    if (!emailOtpService.consumeTicket(verificationToken, email)) {
      return res.status(401).json({
        success: false,
        message: "Verify your email address again before creating your account.",
      });
    }

    try {
      const salt = crypto.randomBytes(16).toString("hex");
      const passwordHash = await hashPassword(password, salt);
      const id = crypto.randomUUID();
      db.prepare(`
        INSERT INTO farmers
          (id, name, username, email, password_hash, password_salt,
           language, farm_location)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id,
        name,
        username,
        email,
        passwordHash,
        salt,
        language,
        JSON.stringify(farmLocation)
      );
      const farmer = farmerById.get(id);
      const session = await createSession(farmer, res);
      return res.status(201).json({ success: true, ...session });
    } catch (error) {
      if (String(error.message).includes("UNIQUE constraint failed")) {
        return res.status(409).json({
          success: false,
          message: "That username or email is already registered.",
        });
      }
      console.error("Email farmer registration failed:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to create the account right now.",
      });
    }
  };
  [
    "/api/auth/email-register",
    "/api/auth/signup",
  ].forEach((route) => app.post(route, registerWithEmail));

  // Register with a verified mobile number (WhatsApp/SMS OTP ticket).
  const registerWithPhone = async (req, res) => {
    const phone = normalizePhoneNumber(req.body?.phone || req.body?.mobile);
    const verificationToken = String(req.body?.verificationToken || "");
    const name = String(req.body?.name || "").trim();
    const username = normalizeUsername(req.body?.username);
    const password = String(req.body?.password || "");
    const emailInput = String(req.body?.email || "").trim().toLowerCase() || null;
    const language = String(req.body?.language || "en").slice(0, 12);
    const parsedLocation = parseFarmerLocation(req.body?.farmLocation || {});
    if (!parsedLocation.valid) {
      return res.status(400).json({ success: false, message: parsedLocation.message });
    }
    const farmLocation = parsedLocation.location;
    if (!phone) {
      return res.status(400).json({
        success: false,
        code: "INVALID_PHONE",
        message: "Enter a valid mobile number, such as +91 9876543210.",
      });
    }
    if (emailInput && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: "Enter a name between 2 and 80 characters." });
    }
    if (!validUsername(username)) {
      return res.status(400).json({ success: false, message: "Choose a valid username." });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ success: false, message: "Password must be 8–128 characters." });
    }
    if (db.prepare("SELECT 1 FROM farmers WHERE mobile = ?").get(phone)) {
      return res.status(409).json({
        success: false,
        message: "This mobile number already has an account. Sign in with WhatsApp OTP instead.",
      });
    }
    if (emailInput && db.prepare("SELECT 1 FROM farmers WHERE email = ?").get(emailInput)) {
      return res.status(409).json({
        success: false,
        message: "This email already has an account. Sign in instead.",
      });
    }
    if (db.prepare("SELECT 1 FROM farmers WHERE username = ?").get(username)) {
      return res.status(409).json({ success: false, message: "That username is already taken." });
    }
    const ticketOk =
      phoneOtpService.consumeTicket(verificationToken, phone) ||
      smsOtpService.consumeTicket(verificationToken, phone);
    if (!ticketOk) {
      return res.status(401).json({
        success: false,
        message: "Verify your mobile number again before creating your account.",
      });
    }
    try {
      const salt = crypto.randomBytes(16).toString("hex");
      const passwordHash = await hashPassword(password, salt);
      const id = crypto.randomUUID();
      db.prepare(`
        INSERT INTO farmers
          (id, name, username, email, mobile, password_hash, password_salt,
           language, farm_location)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, name, username, emailInput, phone, passwordHash, salt,
        language, JSON.stringify(farmLocation)
      );
      const farmer = farmerById.get(id);
      const session = await createSession(farmer, res);
      triggerWelcomeNote({ phone, name: farmer.name, language: farmer.language, isNewUser: true });
      return res.status(201).json({ success: true, ...session });
    } catch (error) {
      if (String(error.message).includes("UNIQUE constraint failed")) {
        return res.status(409).json({
          success: false,
          message: "That username, email or mobile number is already registered.",
        });
      }
      console.error("Phone farmer registration failed:", error.message);
      return res.status(500).json({ success: false, message: "Unable to create the account right now." });
    }
  };
  [
    "/api/auth/phone-register",
    "/api/auth/mobile-register",
  ].forEach((route) => app.post(route, registerWithPhone));

  // Google Sign-In is Firebase-ID-token based in this codebase (there is
  // no GOOGLE_CLIENT_ID env var): clients POST { idToken } here, exactly
  // as they do to /api/auth/firebase-session. "/api/auth/google" is the
  // conventional alias for native Google buttons.
  const firebaseSessionHandler = async (req, res) => {
    let auth;
    try {
      auth = getFirebaseAuth();
    } catch (error) {
      console.error("Firebase Admin initialization failed:", error.message);
      return res.status(503).json({
        success: false,
        code: "FIREBASE_ADMIN_NOT_CONFIGURED",
        message: "Firebase authentication is not configured on the server.",
      });
    }

    if (!auth) {
      return res.status(503).json({
        success: false,
        code: "FIREBASE_ADMIN_NOT_CONFIGURED",
        message: "Firebase authentication is not configured on the server.",
      });
    }

    const idToken = String(
      req.body?.idToken || req.body?.credential || req.body?.googleIdToken || ""
    );
    if (!idToken || idToken.length > 12000) {
      return res.status(400).json({
        success: false,
        message: "A valid Firebase ID token is required.",
      });
    }

    try {
      const decoded = await auth.verifyIdToken(idToken, true);
      const firebaseUid = String(decoded.uid || "");
      const email = decoded.email
        ? String(decoded.email).trim().toLowerCase()
        : null;
      const mobile = decoded.phone_number
        ? String(decoded.phone_number).trim()
        : null;
      if (email && !mobile && decoded.email_verified !== true) {
        return res.status(401).json({
          success: false,
          message: "Verify your email address with Google before continuing.",
        });
      }
      if (!firebaseUid || (!email && !mobile)) {
        return res.status(401).json({
          success: false,
          message: "Firebase account must have a verified email or phone number.",
        });
      }

      let farmer = db.prepare(
        "SELECT * FROM farmers WHERE firebase_uid = ?"
      ).get(firebaseUid);
      if (!farmer) {
        farmer = email
          ? db.prepare("SELECT * FROM farmers WHERE email = ?").get(email)
          : null;
      }
      if (!farmer && mobile) {
        farmer = db.prepare("SELECT * FROM farmers WHERE mobile = ?").get(mobile);
      }

      if (req.body?.intent === "login") {
        if (!farmer) {
          return res.status(401).json({
            success: false,
            message: "No AYVAM account is linked to this verified phone number.",
          });
        }
        const session = await createSession(farmer, res);
        return res.json({ success: true, ...session });
      }

      const requestedUsername = normalizeUsername(req.body?.username);
      const language = String(req.body?.language || "en").slice(0, 12);
      const parsedLocation = parseFarmerLocation(req.body?.farmLocation || {});
      if (!parsedLocation.valid) {
        return res.status(400).json({
          success: false,
          message: parsedLocation.message,
        });
      }
      const farmLocation = parsedLocation.location;
      const requestedName = String(
        req.body?.name || decoded.name || farmer?.name || "AYVAM Farmer"
      ).trim();

      if (requestedName.length < 2 || requestedName.length > 80) {
        return res.status(400).json({
          success: false,
          message: "Enter a name between 2 and 80 characters.",
        });
      }
      if (Object.keys(farmLocation).length > 20) {
        return res.status(400).json({
          success: false,
          message: "Farm location contains too many fields.",
        });
      }

      if (farmer?.firebase_uid && farmer.firebase_uid !== firebaseUid) {
        return res.status(409).json({
          success: false,
          message: "This account is already linked to another Firebase identity.",
        });
      }

      if (farmer) {
        db.prepare(`
          UPDATE farmers
          SET firebase_uid = ?, name = ?, language = ?, farm_location = ?,
              email = COALESCE(email, ?), mobile = COALESCE(mobile, ?)
          WHERE id = ?
        `).run(
          firebaseUid,
          requestedName,
          language,
          JSON.stringify(farmLocation),
          email,
          mobile,
          farmer.id
        );
        farmer = db.prepare("SELECT * FROM farmers WHERE id = ?").get(farmer.id);
      } else {
        if (!validUsername(requestedUsername)) {
          return res.status(400).json({
            success: false,
            message: "Choose a valid username before finishing setup.",
          });
        }
        const salt = crypto.randomBytes(16).toString("hex");
        const password = String(req.body?.password || "");
        if (password.length < 8 || password.length > 128) {
          return res.status(400).json({
            success: false,
            message: "Set a password of 8–128 characters for future username sign-in.",
          });
        }
        const passwordHash = await hashPassword(password, salt);
        const id = crypto.randomUUID();
        db.prepare(`
          INSERT INTO farmers
            (id, name, username, email, mobile, password_hash, password_salt,
             language, farm_location, firebase_uid)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          id,
          requestedName,
          requestedUsername,
          email,
          mobile,
          passwordHash,
          salt,
          language,
          JSON.stringify(farmLocation),
          firebaseUid
        );
        farmer = db.prepare("SELECT * FROM farmers WHERE id = ?").get(id);
      }

      const session = await createSession(farmer, res);
      return res.json({ success: true, ...session });
    } catch (error) {
      if (String(error.message).includes("UNIQUE constraint failed")) {
        return res.status(409).json({
          success: false,
          message: "That username or contact method is already registered.",
        });
      }
      if (
        error.code === "auth/argument-error" ||
        error.code === "auth/id-token-expired" ||
        error.code === "auth/id-token-revoked" ||
        error.code === "auth/invalid-id-token"
      ) {
        return res.status(401).json({
          success: false,
          message: "Firebase sign-in expired. Please sign in again.",
        });
      }
      console.error("Firebase/Google farmer sign-in failed:", error.message);
      return res.status(500).json({
        success: false,
        message: "Unable to complete sign-in right now.",
      });
    }
  };

  ["/api/auth/firebase-session", "/api/auth/google"].forEach((route) => app.post(route, firebaseSessionHandler));

  app.post("/api/auth/register", async (req, res) => {
    // Mobile OTP is mandatory. Registration stays disabled until a real
    // SMS provider and OTP verification flow are configured.
    const smsOtpConfigured =
      process.env.SMS_OTP_ENABLED === "true" &&
      Boolean(process.env.SMS_OTP_PROVIDER) &&
      Boolean(process.env.SMS_OTP_API_KEY);

    if (!smsOtpConfigured) {
      return res.status(503).json({
        success: false,
        code: "SMS_OTP_NOT_CONFIGURED",
        message: "Registration is temporarily unavailable. Mobile OTP verification is not configured yet. Please try again later."
      });
    }

    try {
      const name = String(req.body?.name || "").trim();
      const username = normalizeUsername(req.body?.username);
      const password = String(req.body?.password || "");
      const emailInput = String(req.body?.email || "").trim().toLowerCase();
      const mobileInput = String(req.body?.mobile || "").trim();
      const email = emailInput || null;
      const mobile = mobileInput || null;
      const language = String(req.body?.language || "en").slice(0, 12);
      const parsedLocation = parseFarmerLocation(req.body?.farmLocation || {});
      if (!parsedLocation.valid) {
        return res.status(400).json({
          success: false,
          message: parsedLocation.message,
        });
      }
      const farmLocation = parsedLocation.location;

      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ success: false, message: "Enter your full name." });
      }
      if (!validUsername(username)) {
        return res.status(400).json({ success: false, message: "Username must be 3–24 characters using letters, numbers or underscores." });
      }
      if (password.length < 8 || password.length > 128) {
        return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
      }
      if (!email && !mobile) {
        return res.status(400).json({ success: false, message: "Provide a mobile number or email address." });
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ success: false, message: "Enter a valid email address." });
      }
      if (mobile && !/^[+0-9 ()-]{7,20}$/.test(mobile)) {
        return res.status(400).json({ success: false, message: "Enter a valid mobile number." });
      }

      const salt = crypto.randomBytes(16).toString("hex");
      const passwordHash = await hashPassword(password, salt);
      const id = crypto.randomUUID();

      db.prepare(`
        INSERT INTO farmers
          (id, name, username, email, mobile, password_hash, password_salt, language, farm_location)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, name, username, email, mobile, passwordHash, salt,
        language, JSON.stringify(farmLocation)
      );

      const farmer = farmerById.get(id);
      const session = await createSession(farmer, res);
      return res.status(201).json({ success: true, ...session });
    } catch (error) {
      if (String(error.message).includes("UNIQUE constraint failed")) {
        return res.status(409).json({
          success: false,
          message: "That username, email or mobile number is already registered.",
        });
      }
      console.error("Farmer registration failed:", error.message);
      return res.status(500).json({ success: false, message: "Unable to create the account." });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const phone = normalizePhoneNumber(req.body?.phone || req.body?.mobile);
      const phoneTicket = String(req.body?.verificationToken || "");
      const phoneChannel = String(req.body?.channel || "").trim().toLowerCase();
      if (phone || phoneChannel === "whatsapp" || phoneChannel === "sms") {
        if (!phone) {
          return res.status(400).json({
            success: false,
            code: "INVALID_PHONE",
            message: "Enter a valid mobile number, such as +91 9876543210.",
          });
        }
        const ticketOk =
          phoneOtpService.consumeTicket(phoneTicket, phone) ||
          smsOtpService.consumeTicket(phoneTicket, phone);
        if (!ticketOk) {
          return res.status(401).json({
            success: false,
            message: "Verify the mobile number again before signing in.",
          });
        }
        const phoneFarmer = db.prepare("SELECT * FROM farmers WHERE mobile = ?").get(phone);
        if (!phoneFarmer) {
          return res.status(401).json({
            success: false,
            message: "No AYVAM account is linked to this mobile number. Create an account first.",
          });
        }
        const session = await createSession(phoneFarmer, res);
        triggerWelcomeNote({ phone, name: phoneFarmer.name, language: phoneFarmer.language, isNewUser: false });
        return res.json({ success: true, ...session });
      }
      const email = String(req.body?.email || "").trim().toLowerCase();
      const verificationToken = String(req.body?.verificationToken || "");
      if (email || verificationToken) {
        if (
          !email ||
          email.length > 254 ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          !emailOtpService.consumeTicket(verificationToken, email)
        ) {
          return res.status(401).json({
            success: false,
            message: "Verify the email address again before signing in.",
          });
        }
        const emailFarmer = db.prepare(
          "SELECT * FROM farmers WHERE email = ?"
        ).get(email);
        if (!emailFarmer) {
          return res.status(401).json({
            success: false,
            message: "No AYVAM account is linked to this verified email address.",
          });
        }
        const session = await createSession(emailFarmer, res);
        return res.json({ success: true, ...session });
      }

      const username = normalizeUsername(req.body?.username);
      const password = String(req.body?.password || "");
      const farmer = db.prepare("SELECT * FROM farmers WHERE username = ?").get(username);

      if (!farmer || password.length > 128) {
        return res.status(401).json({ success: false, message: "Invalid username or password." });
      }

      const expected = Buffer.from(farmer.password_hash, "hex");
      const actual = Buffer.from(await hashPassword(password, farmer.password_salt), "hex");

      if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
        return res.status(401).json({ success: false, message: "Invalid username or password." });
      }

      const session = await createSession(farmer, res);
      return res.json({ success: true, ...session });
    } catch (error) {
      console.error("Farmer login failed:", error.message);
      return res.status(500).json({ success: false, message: "Unable to log in right now." });
    }
  });

  app.get("/api/auth/me", requireFarmer, (req, res) => {
    return res.json({ success: true, farmer: publicFarmer(req.farmer) });
  });

  app.post("/api/auth/logout", (req, res) => {
    const token = readSessionToken(req);
    if (token) {
      db.prepare("DELETE FROM farmer_sessions WHERE token_hash = ?").run(tokenHash(token));
    }
    clearSessionCookie(res);
    return res.json({ success: true });
  });

  app.patch("/api/auth/profile", requireFarmer, (req, res) => {
    try {
      const name = req.body?.name === undefined
        ? req.farmer.name : String(req.body.name).trim();
      const language = req.body?.language === undefined
        ? req.farmer.language : String(req.body.language).slice(0, 12);
      const location = req.body?.farmLocation === undefined
        ? JSON.parse(req.farmer.farm_location || "{}")
        : req.body.farmLocation;

      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ success: false, message: "Enter a valid farmer name." });
      }
      if (!location || typeof location !== "object" || Array.isArray(location)) {
        return res.status(400).json({ success: false, message: "Farm location must be an object." });
      }

      db.prepare(`
        UPDATE farmers SET name = ?, language = ?, farm_location = ? WHERE id = ?
      `).run(name, language, JSON.stringify(location), req.farmer.id);

      return res.json({
        success: true,
        farmer: publicFarmer(farmerById.get(req.farmer.id)),
      });
    } catch (error) {
      console.error("Farmer profile update failed:", error.message);
      return res.status(500).json({ success: false, message: "Unable to save your profile." });
    }
  });

  return requireFarmer;
};
module.exports.whatsappWelcomeSender = whatsappWelcomeSender;
module.exports.triggerWelcomeNote = triggerWelcomeNote;
module.exports.pendingWelcomeTasks = pendingWelcomeTasks;
