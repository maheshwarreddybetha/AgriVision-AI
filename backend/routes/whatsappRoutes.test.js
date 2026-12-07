const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { test } = require("node:test");
const { registerWhatsAppRoutes } = require("./whatsappRoutes");
const { createWhatsAppService } = require("../whatsappService");

function createRouteHarness() {
  const routes = new Map();
  const app = {
    get: (path, ...handlers) => routes.set(`GET ${path}`, handlers),
    post: (path, ...handlers) => routes.set(`POST ${path}`, handlers),
  };
  const database = new DatabaseSync(":memory:");
  database.exec("CREATE TABLE farmers (id TEXT PRIMARY KEY);");
  database.prepare("INSERT INTO farmers (id) VALUES (?)").run("farmer-1");
  const messages = [];
  let currentTime = 100000;
  registerWhatsAppRoutes(app, {
    requireFarmer() {},
    database,
    now: () => currentTime,
    whatsappService: createWhatsAppService({
      env: { NODE_ENV: "development" },
      logger: { info: (message) => messages.push(message) },
    }),
  });

  async function call(method, route, { userId = "farmer-1", params = {}, body = {} } = {}) {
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
    await handlers[1]({ farmer: { id: userId }, params, body }, response);
    return { statusCode, payload };
  }

  return {
    call,
    database,
    messages,
    setTime: (value) => {
      currentTime = value;
    },
  };
}

test("preference routes enforce ownership and persist opt-in settings", async () => {
  const harness = createRouteHarness();
  const route = "/api/whatsapp/settings/:userId";

  const forbidden = await harness.call("GET", route, {
    userId: "farmer-1",
    params: { userId: "farmer-2" },
  });
  assert.equal(forbidden.statusCode, 403);

  const saved = await harness.call("POST", "/api/whatsapp/toggle-alerts", {
    body: {
      enabled: true,
      phoneNumber: "+919876543210",
      frequency: "daily",
      categories: ["weather", "disease"],
      optInConsent: true,
    },
  });
  assert.equal(saved.statusCode, 200);
  assert.equal(saved.payload.preferences.enabled, true);
  assert.equal(saved.payload.preferences.frequency, "daily");
  assert.deepEqual(saved.payload.preferences.categories, ["weather", "disease"]);

  const loaded = await harness.call("GET", route, {
    params: { userId: "farmer-1" },
  });
  assert.equal(loaded.payload.preferences.phoneNumber, "+919876543210");
  assert.equal(loaded.payload.preferences.enabled, true);
  harness.database.close();
});

test("preference routes require valid phone, category, and explicit opt-in consent", async () => {
  const harness = createRouteHarness();
  const base = {
    enabled: true,
    phoneNumber: "+919876543210",
    frequency: "immediate",
    categories: ["weather"],
  };

  const noConsent = await harness.call("POST", "/api/whatsapp/toggle-alerts", {
    body: { ...base, optInConsent: false },
  });
  assert.equal(noConsent.statusCode, 400);

  const invalidNumber = await harness.call("POST", "/api/whatsapp/toggle-alerts", {
    body: { ...base, phoneNumber: "9876543210", optInConsent: true },
  });
  assert.equal(invalidNumber.statusCode, 400);

  const duplicateCategory = await harness.call("POST", "/api/whatsapp/toggle-alerts", {
    body: { ...base, categories: ["weather", "weather"], optInConsent: true },
  });
  assert.equal(duplicateCategory.statusCode, 400);
  harness.database.close();
});

test("test alert logs mock delivery and applies a per-farmer cooldown", async () => {
  const harness = createRouteHarness();
  const save = await harness.call("POST", "/api/whatsapp/toggle-alerts", {
    body: {
      enabled: true,
      phoneNumber: "+919876543210",
      frequency: "immediate",
      categories: ["weather"],
      optInConsent: true,
    },
  });
  assert.equal(save.statusCode, 200);

  const sent = await harness.call("POST", "/api/whatsapp/send-test-alert");
  assert.equal(sent.statusCode, 200);
  assert.equal(sent.payload.deliveryMode, "mock");
  assert.equal(harness.messages.length, 1);
  assert.match(harness.messages[0], /AYVAM AI WhatsApp test/);

  const tooSoon = await harness.call("POST", "/api/whatsapp/send-test-alert");
  assert.equal(tooSoon.statusCode, 429);

  harness.setTime(131000);
  const sentAgain = await harness.call("POST", "/api/whatsapp/send-test-alert");
  assert.equal(sentAgain.statusCode, 200);
  harness.database.close();
});

test("test alert cannot send when the farmer has not opted in", async () => {
  const harness = createRouteHarness();
  const result = await harness.call("POST", "/api/whatsapp/send-test-alert");
  assert.equal(result.statusCode, 409);
  assert.equal(harness.messages.length, 0);
  harness.database.close();
});
