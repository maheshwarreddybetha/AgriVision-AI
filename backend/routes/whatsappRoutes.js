const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const {
  ALERT_CATEGORIES,
} = require("../whatsappService");
const {
  createAlertWhatsAppService,
  SUPPORTED_ALERT_LANGUAGES,
} = require("../services/whatsappService");

const FREQUENCIES = ["immediate", "daily", "weekly"];
const DEFAULT_PREFERENCES = {
  enabled: false,
  phoneNumber: "",
  frequency: "immediate",
  categories: [],
  language: "en",
};
const TEST_MESSAGE =
  "AYVAM AI WhatsApp test: your farm alerts are set up. You can manage alert categories and frequency in Settings.";
const TEST_COOLDOWN_MS = 30 * 1000;

function serializePreferences(row) {
  if (!row) return { ...DEFAULT_PREFERENCES };
  const categories = JSON.parse(row.categories);
  return {
    enabled: Boolean(row.enabled),
    phoneNumber: row.phone_number,
    frequency: row.frequency,
    language: SUPPORTED_ALERT_LANGUAGES.has(row.language)
      ? row.language
      : "en",
    categories: Array.isArray(categories)
      ? categories.filter((category) => ALERT_CATEGORIES.includes(category))
      : [],
    updatedAt: row.updated_at,
  };
}

function registerWhatsAppRoutes(
  app,
  {
    requireFarmer,
    database,
    whatsappService = createAlertWhatsAppService(),
    now = () => Date.now(),
  } = {}
) {
  if (typeof requireFarmer !== "function") {
    throw new Error("WhatsApp routes require the farmer session middleware.");
  }
  const db =
    database ||
    new DatabaseSync(path.join(__dirname, "..", "ayvam-auth.sqlite"));
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS whatsapp_preferences (
      farmer_id TEXT PRIMARY KEY REFERENCES farmers(id) ON DELETE CASCADE,
      enabled INTEGER NOT NULL DEFAULT 0,
      phone_number TEXT NOT NULL DEFAULT '',
      frequency TEXT NOT NULL DEFAULT 'immediate',
      categories TEXT NOT NULL DEFAULT '[]',
      opted_in_at TEXT,
      opted_out_at TEXT,
      language TEXT NOT NULL DEFAULT 'en',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  const preferenceColumns = db
    .prepare("PRAGMA table_info(whatsapp_preferences)")
    .all();
  if (!preferenceColumns.some((column) => column.name === "language")) {
    db.exec(
      "ALTER TABLE whatsapp_preferences ADD COLUMN language TEXT NOT NULL DEFAULT 'en'"
    );
  }
  const recentTestSends = new Map();

  app.get(
    "/api/whatsapp/settings/:userId",
    requireFarmer,
    (req, res) => {
      if (String(req.params.userId) !== String(req.farmer.id)) {
        return res.status(403).json({
          success: false,
          message: "You can only view your own WhatsApp preferences.",
        });
      }
      const row = db
        .prepare("SELECT * FROM whatsapp_preferences WHERE farmer_id = ?")
        .get(req.farmer.id);
      return res.json({
        success: true,
        preferences: serializePreferences(row),
      });
    }
  );

  app.post(
    "/api/whatsapp/toggle-alerts",
    requireFarmer,
    (req, res) => {
      const { enabled, frequency, categories } = req.body || {};
      const language = String(req.body?.language || "en")
        .trim()
        .toLowerCase();
      const phoneNumber = String(req.body?.phoneNumber || "").trim();
      const optedIn = req.body?.optInConsent === true;
      if (typeof enabled !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "Choose whether WhatsApp alerts are enabled.",
        });
      }
      if (!FREQUENCIES.includes(frequency)) {
        return res.status(400).json({
          success: false,
          message: "Choose a valid alert frequency.",
        });
      }
      if (!SUPPORTED_ALERT_LANGUAGES.has(language)) {
        return res.status(400).json({
          success: false,
          message: "Choose a supported language for WhatsApp alerts.",
        });
      }
      if (
        !Array.isArray(categories) ||
        categories.some((category) => !ALERT_CATEGORIES.includes(category)) ||
        new Set(categories).size !== categories.length
      ) {
        return res.status(400).json({
          success: false,
          message: "Choose valid WhatsApp alert categories.",
        });
      }
      if (phoneNumber && !/^\+[1-9]\d{7,14}$/.test(phoneNumber)) {
        return res.status(400).json({
          success: false,
          message: "Enter a WhatsApp number with country code, such as +919876543210.",
        });
      }
      if (enabled && !phoneNumber) {
        return res.status(400).json({
          success: false,
          message: "Add a WhatsApp phone number before enabling alerts.",
        });
      }
      if (enabled && !optedIn) {
        return res.status(400).json({
          success: false,
          message: "Confirm that you agree to receive WhatsApp alerts.",
        });
      }
      if (enabled && categories.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Select at least one alert category.",
        });
      }

      const existing = db
        .prepare("SELECT * FROM whatsapp_preferences WHERE farmer_id = ?")
        .get(req.farmer.id);
      const savedPhone = phoneNumber || existing?.phone_number || "";
      const timestamp = new Date(now()).toISOString();
      db.prepare(`
        INSERT INTO whatsapp_preferences
          (farmer_id, enabled, phone_number, frequency, categories,
           opted_in_at, opted_out_at, language, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(farmer_id) DO UPDATE SET
          enabled = excluded.enabled,
          phone_number = excluded.phone_number,
          frequency = excluded.frequency,
          categories = excluded.categories,
          language = excluded.language,
          opted_in_at = COALESCE(excluded.opted_in_at, whatsapp_preferences.opted_in_at),
          opted_out_at = excluded.opted_out_at,
          updated_at = excluded.updated_at
      `).run(
        req.farmer.id,
        enabled ? 1 : 0,
        savedPhone,
        frequency,
        JSON.stringify(categories),
        enabled && !existing?.enabled ? timestamp : null,
        enabled ? null : timestamp,
        language,
        timestamp
      );
      const row = db
        .prepare("SELECT * FROM whatsapp_preferences WHERE farmer_id = ?")
        .get(req.farmer.id);
      return res.json({
        success: true,
        preferences: serializePreferences(row),
        message: enabled
          ? "WhatsApp alert preferences saved."
          : "WhatsApp alerts have been turned off.",
      });
    }
  );

  app.post(
    "/api/whatsapp/send-test-alert",
    requireFarmer,
    async (req, res) => {
      const lastSentAt = recentTestSends.get(req.farmer.id) || 0;
      if (now() - lastSentAt < TEST_COOLDOWN_MS) {
        return res.status(429).json({
          success: false,
          message: "Wait 30 seconds before sending another test alert.",
        });
      }
      const preferences = db
        .prepare("SELECT * FROM whatsapp_preferences WHERE farmer_id = ?")
        .get(req.farmer.id);
      if (!preferences?.enabled || !preferences.phone_number) {
        return res.status(409).json({
          success: false,
          message: "Enable WhatsApp alerts and save a phone number before sending a test.",
        });
      }

      try {
        const language = SUPPORTED_ALERT_LANGUAGES.has(
          preferences.language
        )
          ? preferences.language
          : "en";
        const delivery = whatsappService.sendAlert
          ? await whatsappService.sendAlert({
              to: preferences.phone_number,
              language,
              type: "test",
            })
          : await whatsappService.sendMessage(
              preferences.phone_number,
              TEST_MESSAGE
            );
        recentTestSends.set(req.farmer.id, now());
        return res.json({
          success: true,
          deliveryMode: delivery.mode,
          message:
            delivery.mode === "mock"
              ? "Mock test alert logged in the backend terminal."
              : "Test WhatsApp message sent.",
        });
      } catch (error) {
        console.error("WhatsApp test alert failed:", error.code || "UNKNOWN");
        const statusCode = [
          "WHATSAPP_NOT_CONFIGURED",
          "TWILIO_CONFIG_INCOMPLETE",
        ].includes(error.code)
          ? 503
          : 502;
        return res.status(statusCode).json({
          success: false,
          message: error.message || "Unable to send a WhatsApp test alert.",
        });
      }
    }
  );
}

module.exports = {
  DEFAULT_PREFERENCES,
  FREQUENCIES,
  registerWhatsAppRoutes,
  serializePreferences,
};
