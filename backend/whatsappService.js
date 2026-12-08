const ALERT_CATEGORIES = [
  "weather",
  "disease",
  "dailyReports",
  "reminders",
];

class WhatsAppServiceError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function valueOr(value, fallback) {
  const text = String(value || "").trim();
  return text || fallback;
}

function createWeatherAlert({
  location,
  condition,
  recommendation,
  severity = "High priority",
}) {
  return [
    `AYVAM AI weather warning (${severity})`,
    `Farm: ${valueOr(location, "your farm")}`,
    `Alert: ${valueOr(condition, "Severe weather risk detected")}`,
    `Suggested action: ${valueOr(recommendation, "Check local conditions and protect your crop.")}`,
  ].join("\n");
}

function createDiseaseRiskAlert({
  crop,
  disease,
  humidity,
  recommendation,
  risk = "high",
}) {
  const humidityText =
    humidity !== null &&
    humidity !== undefined &&
    humidity !== "" &&
    Number.isFinite(Number(humidity))
    ? `Humidity: ${Number(humidity)}%`
    : "";
  return [
    `AYVAM AI crop health alert (${risk} risk)`,
    `Crop: ${valueOr(crop, "your crop")}`,
    `Risk: ${valueOr(disease, "Disease risk elevated")}`,
    humidityText,
    `Suggested action: ${valueOr(recommendation, "Inspect plants and follow local agronomy guidance.")}`,
  ].filter(Boolean).join("\n");
}

function createDailyFarmSummary({
  farmerName,
  farmName,
  crop,
  summary,
}) {
  return [
    `AYVAM AI daily farm summary for ${valueOr(farmerName, "farmer")}`,
    `Farm: ${valueOr(farmName, "your farm")}`,
    `Crop: ${valueOr(crop, "not specified")}`,
    valueOr(summary, "Review today's weather and farm activities."),
  ].join("\n");
}

function createFarmReminder({ activity, dueAt, recommendation }) {
  return [
    "AYVAM AI farm reminder",
    `Activity: ${valueOr(activity, "Scheduled farm task")}`,
    dueAt ? `Due: ${String(dueAt).trim()}` : "",
    `Reminder: ${valueOr(recommendation, "Review the task and current field conditions.")}`,
  ].filter(Boolean).join("\n");
}

const alertTemplates = {
  weather: createWeatherAlert,
  disease: createDiseaseRiskAlert,
  dailyReports: createDailyFarmSummary,
  reminders: createFarmReminder,
};

function createWhatsAppService({
  env = process.env,
  fetchImpl = globalThis.fetch,
  logger = console,
  allowMockFallback = false,
} = {}) {
  function getMode() {
    const values = [
      env.TWILIO_ACCOUNT_SID,
      env.TWILIO_AUTH_TOKEN,
      env.TWILIO_WHATSAPP_NUMBER,
    ];
    const configuredCount = values.filter(Boolean).length;
    if (configuredCount === values.length) return "twilio";
    if (configuredCount > 0) {
      throw new WhatsAppServiceError(
        "TWILIO_CONFIG_INCOMPLETE",
        "Configure all Twilio WhatsApp credentials or remove the partial configuration."
      );
    }
    if (env.NODE_ENV === "production" && !allowMockFallback) {
      throw new WhatsAppServiceError(
        "WHATSAPP_NOT_CONFIGURED",
        "WhatsApp delivery is not configured on this server."
      );
    }
    if (env.WHATSAPP_MOCK_MODE === "false") {
      throw new WhatsAppServiceError(
        "WHATSAPP_NOT_CONFIGURED",
        "WhatsApp delivery is disabled because Twilio is not configured."
      );
    }
    return "mock";
  }

  async function sendMessage(to, message) {
    const recipient = String(to || "").trim();
    const body = String(message || "").trim();
    if (!/^\+[1-9]\d{7,14}$/.test(recipient)) {
      throw new WhatsAppServiceError(
        "INVALID_RECIPIENT",
        "WhatsApp number must include a country code, such as +919876543210."
      );
    }
    if (!body || body.length > 1600) {
      throw new WhatsAppServiceError(
        "INVALID_MESSAGE",
        "WhatsApp message must contain 1–1600 characters."
      );
    }

    const mode = getMode();
    if (mode === "mock") {
      logger.info(`[WhatsApp mock] to=***${recipient.slice(-4)}\n${body}`);
      return { mode, messageId: null };
    }

    const accountSid = env.TWILIO_ACCOUNT_SID;
    const credentials = Buffer.from(
      `${accountSid}:${env.TWILIO_AUTH_TOKEN}`
    ).toString("base64");
    const from = String(env.TWILIO_WHATSAPP_NUMBER).startsWith("whatsapp:")
      ? String(env.TWILIO_WHATSAPP_NUMBER)
      : `whatsapp:${env.TWILIO_WHATSAPP_NUMBER}`;
    const response = await fetchImpl(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: `whatsapp:${recipient}`,
          From: from,
          Body: body,
        }).toString(),
        signal: AbortSignal.timeout(10000),
      }
    );
    if (!response.ok) {
      throw new WhatsAppServiceError(
        "WHATSAPP_PROVIDER_ERROR",
        `WhatsApp provider rejected the message (HTTP ${response.status}).`
      );
    }

    const result = await response.json();
    return { mode, messageId: result.sid || null };
  }

  async function sendTemplate(templateName, to, details) {
    const template = alertTemplates[templateName];
    if (!template) {
      throw new WhatsAppServiceError(
        "UNKNOWN_ALERT_TEMPLATE",
        "Choose a supported WhatsApp alert template."
      );
    }
    return sendMessage(to, template(details || {}));
  }

  return { sendMessage, sendTemplate, getMode };
}

module.exports = {
  ALERT_CATEGORIES,
  WhatsAppServiceError,
  alertTemplates,
  createDailyFarmSummary,
  createDiseaseRiskAlert,
  createFarmReminder,
  createWeatherAlert,
  createWhatsAppService,
};
