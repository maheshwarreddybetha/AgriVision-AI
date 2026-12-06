const crypto = require("node:crypto");
const { promisify } = require("node:util");
const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");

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

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

function validUsername(value) {
  return /^[a-z0-9_]{3,24}$/.test(value);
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
    const token = readCookie(req, "ayvam_session");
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
    return publicFarmer(farmer);
  }

  app.post("/api/auth/suggest-username", (req, res) => {
    const name = String(req.body?.name || "").trim();
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ success: false, message: "Enter a name of 2–80 characters." });
    }
    return res.json({ success: true, username: availableUsername(name) });
  });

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
      const farmLocation = req.body?.farmLocation &&
        typeof req.body.farmLocation === "object" &&
        !Array.isArray(req.body.farmLocation) ? req.body.farmLocation : {};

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
      const profile = await createSession(farmer, res);
      return res.status(201).json({ success: true, farmer: profile });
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

      const profile = await createSession(farmer, res);
      return res.json({ success: true, farmer: profile });
    } catch (error) {
      console.error("Farmer login failed:", error.message);
      return res.status(500).json({ success: false, message: "Unable to log in right now." });
    }
  });

  app.get("/api/auth/me", requireFarmer, (req, res) => {
    return res.json({ success: true, farmer: publicFarmer(req.farmer) });
  });

  app.post("/api/auth/logout", (req, res) => {
    const token = readCookie(req, "ayvam_session");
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
};
