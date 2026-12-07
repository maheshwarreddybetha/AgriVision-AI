const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { test } = require("node:test");
const { registerDiseaseOfflineRoutes } = require("./diseaseOfflineRoutes");

function createRouteHarness() {
  const routes = new Map();
  const app = {
    post: (path, ...handlers) => routes.set(`POST ${path}`, handlers),
  };
  const database = new DatabaseSync(":memory:");
  database.exec("CREATE TABLE farmers (id TEXT PRIMARY KEY);");
  database.prepare("INSERT INTO farmers (id) VALUES (?)").run("farmer-1");
  registerDiseaseOfflineRoutes(app, {
    requireFarmer() {},
    database,
  });
  return {
    database,
    async post(body, farmerId = "farmer-1") {
      const handlers = routes.get("POST /api/disease/sync-offline-log");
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
      await handlers[1]({ body, farmer: { id: farmerId } }, response);
      return { statusCode, payload };
    },
  };
}

function sampleLog(id = "f73e9d45-1e4f-4b2c-9f4e-7de4a22d1e12") {
  return {
    id,
    crop: "rice",
    disease: "Brownspot",
    confidence: 83.5,
    symptoms: ["Brown spots"],
    diagnosedAt: "2026-12-07T10:00:00.000Z",
    model: "On-Device AI Engine (Offline)",
  };
}

test("offline disease logs sync idempotently and stay scoped to the farmer", async () => {
  const harness = createRouteHarness();
  const logs = [sampleLog()];

  const first = await harness.post({ logs });
  const retry = await harness.post({ logs });
  assert.equal(first.statusCode, 200);
  assert.equal(first.payload.syncedCount, 1);
  assert.deepEqual(retry.payload.syncedIds, [logs[0].id]);

  const count = harness.database
    .prepare("SELECT COUNT(*) AS count FROM disease_offline_logs")
    .get().count;
  assert.equal(count, 1);
  assert.equal(
    harness.database
      .prepare("SELECT farmer_id FROM disease_offline_logs")
      .get().farmer_id,
    "farmer-1"
  );
  harness.database.close();
});

test("offline disease sync rejects invalid crop, score, and oversized batches", async () => {
  const harness = createRouteHarness();
  const invalidCrop = await harness.post({
    logs: [{ ...sampleLog(), crop: "wheat" }],
  });
  assert.equal(invalidCrop.statusCode, 400);

  const invalidConfidence = await harness.post({
    logs: [{ ...sampleLog(), confidence: 101 }],
  });
  assert.equal(invalidConfidence.statusCode, 400);

  const tooMany = await harness.post({
    logs: Array.from({ length: 51 }, (_, index) =>
      sampleLog(`f73e9d45-1e4f-4b2c-9f4e-${String(index).padStart(12, "0")}`)
    ),
  });
  assert.equal(tooMany.statusCode, 400);
  harness.database.close();
});
