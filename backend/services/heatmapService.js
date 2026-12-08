const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");

const EARTH_RADIUS_KM = 6371.0088;
const REPORT_WINDOW_HOURS = 48;
const MIN_CLUSTER_REPORTS = 3;
const DEFAULT_RADIUS_KM = 30;

function isValidCoordinate(latitude, longitude) {
  const isCoordinateValue = (value) =>
    (typeof value === "number" || typeof value === "string") &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value));
  return (
    isCoordinateValue(latitude) &&
    Number(latitude) >= -90 &&
    Number(latitude) <= 90 &&
    isCoordinateValue(longitude) &&
    Number(longitude) >= -180 &&
    Number(longitude) <= 180
  );
}

function distanceKm(latitudeA, longitudeA, latitudeB, longitudeB) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(latitudeB - latitudeA);
  const longitudeDelta = toRadians(longitudeB - longitudeA);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(toRadians(latitudeA)) *
      Math.cos(toRadians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return (
    2 *
    EARTH_RADIUS_KM *
    Math.asin(Math.sqrt(Math.min(1, haversine)))
  );
}

function anonymizeCoordinate(value) {
  return Math.round(Number(value) * 100) / 100;
}

function createHeatmapService({
  database,
  now = () => Date.now(),
} = {}) {
  const db =
    database ||
    new DatabaseSync(path.join(__dirname, "..", "ayvam-auth.sqlite"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS anonymized_disease_scans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      crop TEXT NOT NULL,
      disease_id TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      scanned_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS anonymized_disease_scans_recent
      ON anonymized_disease_scans(scanned_at, disease_id);
  `);

  function logDiseaseScan({ crop, diseaseId, lat, lng, timestamp } = {}) {
    const cropName = String(crop || "").trim().toLowerCase();
    const disease = String(diseaseId || "").trim().slice(0, 80);
    if (
      !cropName ||
      cropName.length > 40 ||
      !disease ||
      !isValidCoordinate(lat, lng)
    ) {
      return { logged: false };
    }
    const scannedAt = timestamp
      ? new Date(timestamp).toISOString()
      : new Date(now()).toISOString();
    db.prepare(`
      INSERT INTO anonymized_disease_scans
        (crop, disease_id, latitude, longitude, scanned_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      cropName,
      disease,
      anonymizeCoordinate(lat),
      anonymizeCoordinate(lng),
      scannedAt
    );
    db.prepare(
      "DELETE FROM anonymized_disease_scans WHERE scanned_at < ?"
    ).run(new Date(now() - 30 * 24 * 60 * 60 * 1000).toISOString());
    return { logged: true };
  }

  function getDiseaseClusters({
    lat,
    lng,
    radiusKm = DEFAULT_RADIUS_KM,
  } = {}) {
    const latitude = Number(lat);
    const longitude = Number(lng);
    const radius = Number(radiusKm);
    if (!isValidCoordinate(latitude, longitude)) {
      throw new Error("Provide valid latitude and longitude.");
    }
    if (!Number.isFinite(radius) || radius <= 0 || radius > 100) {
      throw new Error("Radius must be greater than 0 and no more than 100 km.");
    }
    const cutoff = new Date(
      now() - REPORT_WINDOW_HOURS * 60 * 60 * 1000
    ).toISOString();
    const searchRadius = radius + DEFAULT_RADIUS_KM;
    const latitudeMargin = searchRadius / 110.574;
    const longitudeScale = Math.max(
      0.1,
      Math.cos((latitude * Math.PI) / 180)
    );
    const longitudeMargin = searchRadius / (111.32 * longitudeScale);
    const reports = db.prepare(`
      SELECT crop, disease_id, latitude, longitude, scanned_at
      FROM anonymized_disease_scans
      WHERE scanned_at >= ?
        AND latitude BETWEEN ? AND ?
        AND longitude BETWEEN ? AND ?
      ORDER BY scanned_at DESC
      LIMIT 5000
    `).all(
      cutoff,
      Math.max(-90, latitude - latitudeMargin),
      Math.min(90, latitude + latitudeMargin),
      Math.max(-180, longitude - longitudeMargin),
      Math.min(180, longitude + longitudeMargin)
    );
    const byDisease = new Map();
    for (const report of reports) {
      const key = `${report.crop}\u0000${report.disease_id}`;
      const group = byDisease.get(key) || [];
      group.push(report);
      byDisease.set(key, group);
    }
    const clusters = [];
    for (const [key, group] of byDisease.entries()) {
      const used = new Set();
      for (const seed of group) {
        if (used.has(seed)) continue;
        const members = group.filter(
          (report) =>
            distanceKm(
              seed.latitude,
              seed.longitude,
              report.latitude,
              report.longitude
            ) <= DEFAULT_RADIUS_KM
        );
        if (members.length < MIN_CLUSTER_REPORTS) continue;
        members.forEach((member) => used.add(member));
        const centerLatitude =
          members.reduce((sum, item) => sum + item.latitude, 0) /
          members.length;
        const centerLongitude =
          members.reduce((sum, item) => sum + item.longitude, 0) /
          members.length;
        if (
          distanceKm(latitude, longitude, centerLatitude, centerLongitude) >
          radius
        ) {
          continue;
        }
        const [crop, diseaseId] = key.split("\u0000");
        clusters.push({
          crop,
          diseaseId,
          count: members.length,
          latitude: anonymizeCoordinate(centerLatitude),
          longitude: anonymizeCoordinate(centerLongitude),
          radiusKm: DEFAULT_RADIUS_KM,
          windowHours: REPORT_WINDOW_HOURS,
        });
      }
    }
    return {
      success: true,
      clusters,
      reportCount: reports.filter(
        (report) =>
          distanceKm(
            latitude,
            longitude,
            report.latitude,
            report.longitude
          ) <= radius
      ).length,
      radiusKm: radius,
      windowHours: REPORT_WINDOW_HOURS,
      minimumReports: MIN_CLUSTER_REPORTS,
    };
  }

  return { database: db, getDiseaseClusters, logDiseaseScan };
}

let defaultService;
function logDiseaseScan(scan) {
  defaultService ||= createHeatmapService();
  return defaultService.logDiseaseScan(scan);
}

module.exports = {
  DEFAULT_RADIUS_KM,
  MIN_CLUSTER_REPORTS,
  REPORT_WINDOW_HOURS,
  createHeatmapService,
  distanceKm,
  isValidCoordinate,
  logDiseaseScan,
};
