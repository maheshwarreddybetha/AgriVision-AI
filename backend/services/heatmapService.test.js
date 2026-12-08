const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { test } = require("node:test");
const {
  createHeatmapService,
  distanceKm,
} = require("./heatmapService");

test("distance calculation returns close-range and long-range distances", () => {
  assert.equal(distanceKm(0, 0, 0, 0), 0);
  assert.ok(distanceKm(0, 0, 0, 1) > 110);
  assert.ok(distanceKm(17.385, 78.486, 17.386, 78.487) < 1);
  assert.equal(distanceKm(0, 0, 0, 0.01) > 0, true);
});

test("heatmap only returns three-report clusters within 30km and 48 hours", () => {
  const database = new DatabaseSync(":memory:");
  let timestamp = Date.parse("2026-12-08T10:00:00.000Z");
  const service = createHeatmapService({
    database,
    now: () => timestamp,
  });
  for (const [lat, lng] of [
    [17.385, 78.486],
    [17.386, 78.487],
    [17.387, 78.488],
  ]) {
    assert.deepEqual(
      service.logDiseaseScan({
        crop: "rice",
        diseaseId: "Blast",
        lat,
        lng,
      }),
      { logged: true }
    );
  }
  service.logDiseaseScan({
    crop: "rice",
    diseaseId: "Brownspot",
    lat: 17.385,
    lng: 78.486,
  });
  const found = service.getDiseaseClusters({
    lat: 17.385,
    lng: 78.486,
    radiusKm: 30,
  });
  assert.equal(found.clusters.length, 1);
  assert.equal(found.clusters[0].diseaseId, "Blast");
  assert.equal(found.clusters[0].count, 3);

  timestamp += 49 * 60 * 60 * 1000;
  assert.equal(
    service.getDiseaseClusters({ lat: 17.385, lng: 78.486 }).clusters.length,
    0
  );
  database.close();
});

test("heatmap never stores farmer identifiers and rounds scan coordinates", () => {
  const database = new DatabaseSync(":memory:");
  const service = createHeatmapService({
    database,
    now: () => Date.parse("2026-12-08T10:00:00Z"),
  });
  service.logDiseaseScan({
    farmerId: "private-farmer-id",
    crop: "rice",
    diseaseId: "Blast",
    lat: 17.385,
    lng: 78.486,
  });
  const columns = database
    .prepare("PRAGMA table_info(anonymized_disease_scans)")
    .all()
    .map((column) => column.name);
  const report = database
    .prepare("SELECT * FROM anonymized_disease_scans")
    .get();
  assert.equal(columns.includes("farmer_id"), false);
  assert.equal(report.latitude, 17.39);
  assert.equal(report.longitude, 78.49);
  database.close();
});
