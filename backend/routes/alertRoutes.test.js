const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { test } = require("node:test");
const { registerAlertRoutes } = require("./alertRoutes");
const { registerWhatsAppRoutes } = require("./whatsappRoutes");
const { createHeatmapService } = require("../services/heatmapService");

function createHarness() {
  const routes = new Map();
  const app = {
    get: (route, ...handlers) => routes.set(`GET ${route}`, handlers),
    post: (route, ...handlers) => routes.set(`POST ${route}`, handlers),
  };
  const database = new DatabaseSync(":memory:");
  database.exec(`
    CREATE TABLE farmers (
      id TEXT PRIMARY KEY,
      mobile TEXT,
      farm_location TEXT NOT NULL DEFAULT '{}'
    );
    INSERT INTO farmers (id, mobile, farm_location)
      VALUES ('farmer-1', '+919876543210', '{"latitude":17.385,"longitude":78.486}');
  `);
  const messages = [];
  const whatsappService = {
    async sendAlert(message) {
      messages.push(message);
      return { mode: "mock", messageId: null };
    },
  };
  registerWhatsAppRoutes(app, {
    requireFarmer() {},
    database,
    whatsappService: {
      async sendMessage(to, message) {
        messages.push({ to, message });
        return { mode: "mock", messageId: null };
      },
    },
  });
  registerAlertRoutes(app, {
    requireFarmer() {},
    database,
    now: () => Date.parse("2026-12-08T10:00:00Z"),
    weatherService: {
      async getWeatherGuard() {
        return {
          success: true,
          alerts: [
            {
              type: "pre_spray_rain",
              message: "Rain risk",
            },
          ],
          preSprayRisk: true,
          humidityDiseaseRisk: false,
          humidHours: 0,
        };
      },
    },
    heatmapService: createHeatmapService({
      database,
      now: () => Date.parse("2026-12-08T10:00:00Z"),
    }),
    whatsappService,
  });

  async function call(method, route, { userId = "farmer-1", query = {}, body = {} } = {}) {
    const handlers = routes.get(`${method} ${route}`);
    assert.ok(handlers, `Missing route ${method} ${route}`);
    let statusCode = 200;
    let payload;
    const response = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(value) {
        payload = value;
        return this;
      },
    };
    await handlers[1](
      {
        farmer: { id: userId },
        query,
        body,
      },
      response
    );
    return { statusCode, payload };
  }
  return { call, database, messages };
}

test("weather guard sends localized alerts only to enabled immediate subscribers", async () => {
  const harness = createHarness();
  await harness.call("POST", "/api/whatsapp/toggle-alerts", {
    body: {
      enabled: true,
      phoneNumber: "+919876543210",
      frequency: "immediate",
      categories: ["weather"],
      language: "te",
      optInConsent: true,
    },
  });
  const result = await harness.call(
    "GET",
    "/api/alerts/weather-guard",
    { query: { lat: "17.385", lng: "78.486", crop: "rice" } }
  );
  assert.equal(result.statusCode, 200);
  assert.equal(result.payload.preSprayRisk, true);
  assert.equal(result.payload.whatsapp.sent, true);
  assert.equal(harness.messages.length, 1);
  assert.equal(harness.messages[0].language, "te");
  harness.database.close();
});

test("community warning dispatches only after the radius threshold is met", async () => {
  const harness = createHarness();
  await harness.call("POST", "/api/whatsapp/toggle-alerts", {
    body: {
      enabled: true,
      phoneNumber: "+919876543210",
      frequency: "immediate",
      categories: ["disease"],
      language: "hi",
      optInConsent: true,
    },
  });
  const heatmap = createHeatmapService({
    database: harness.database,
    now: () => Date.parse("2026-12-08T10:00:00Z"),
  });
  for (let index = 0; index < 3; index += 1) {
    heatmap.logDiseaseScan({
      crop: "rice",
      diseaseId: "Blast",
      lat: 17.385 + index * 0.001,
      lng: 78.486 + index * 0.001,
    });
  }
  const result = await harness.call(
    "POST",
    "/api/alerts/trigger-community-warning",
    {
      body: { lat: 17.385, lng: 78.486, diseaseId: "Blast" },
    }
  );
  assert.equal(result.statusCode, 200);
  assert.equal(result.payload.notifiedCount, 1);
  assert.equal(harness.messages.at(-1).language, "hi");
  assert.equal(harness.messages.at(-1).type, "outbreak");
  harness.database.close();
});
