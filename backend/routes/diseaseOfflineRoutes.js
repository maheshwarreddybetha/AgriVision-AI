const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");

const SUPPORTED_CROPS = new Set(["rice", "cotton", "chilli"]);
const MAX_LOGS_PER_REQUEST = 50;
const MAX_SYMPTOMS_PER_LOG = 10;

function isValidLog(log) {
  if (!log || typeof log !== "object" || Array.isArray(log)) return false;
  if (
    typeof log.id !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(log.id) ||
    !SUPPORTED_CROPS.has(log.crop) ||
    typeof log.disease !== "string" ||
    log.disease.length < 1 ||
    log.disease.length > 120 ||
    !Number.isFinite(log.confidence) ||
    log.confidence < 0 ||
    log.confidence > 100 ||
    !Array.isArray(log.symptoms) ||
    log.symptoms.length > MAX_SYMPTOMS_PER_LOG ||
    !log.symptoms.every(
      (symptom) =>
        typeof symptom === "string" &&
        symptom.length > 0 &&
        symptom.length <= 80
    ) ||
    typeof log.diagnosedAt !== "string" ||
    !Number.isFinite(Date.parse(log.diagnosedAt)) ||
    typeof log.model !== "string" ||
    log.model.length > 120
  ) {
    return false;
  }
  return true;
}

function registerDiseaseOfflineRoutes(
  app,
  { requireFarmer, database } = {}
) {
  if (typeof requireFarmer !== "function") {
    throw new Error("Offline disease routes require farmer session middleware.");
  }
  const db =
    database ||
    new DatabaseSync(path.join(__dirname, "..", "ayvam-auth.sqlite"));
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS disease_offline_logs (
      farmer_id TEXT NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
      log_id TEXT NOT NULL,
      crop TEXT NOT NULL,
      disease TEXT NOT NULL,
      confidence REAL NOT NULL,
      symptoms TEXT NOT NULL,
      diagnosed_at TEXT NOT NULL,
      model TEXT NOT NULL,
      received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (farmer_id, log_id)
    );
    CREATE INDEX IF NOT EXISTS disease_offline_logs_received
    ON disease_offline_logs(farmer_id, received_at);
  `);

  const insertLog = db.prepare(`
    INSERT INTO disease_offline_logs
      (farmer_id, log_id, crop, disease, confidence, symptoms, diagnosed_at, model)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(farmer_id, log_id) DO NOTHING
  `);

  app.post(
    "/api/disease/sync-offline-log",
    requireFarmer,
    (req, res) => {
      const logs = req.body?.logs;
      if (
        !Array.isArray(logs) ||
        logs.length === 0 ||
        logs.length > MAX_LOGS_PER_REQUEST ||
        !logs.every(isValidLog)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Provide 1–50 valid offline diagnosis logs with supported crops and scores.",
        });
      }

      try {
        const transaction = db.prepare("BEGIN IMMEDIATE");
        transaction.run();
        try {
          for (const log of logs) {
            insertLog.run(
              req.farmer.id,
              log.id,
              log.crop,
              log.disease,
              log.confidence,
              JSON.stringify(log.symptoms),
              log.diagnosedAt,
              log.model
            );
          }
          db.prepare("COMMIT").run();
        } catch (error) {
          db.prepare("ROLLBACK").run();
          throw error;
        }

        return res.json({
          success: true,
          syncedIds: logs.map((log) => log.id),
          syncedCount: logs.length,
        });
      } catch (error) {
        console.error("Offline disease log sync failed:", error.message);
        return res.status(500).json({
          success: false,
          message: "Unable to save offline disease logs.",
        });
      }
    }
  );
}

module.exports = {
  isValidLog,
  registerDiseaseOfflineRoutes,
};
