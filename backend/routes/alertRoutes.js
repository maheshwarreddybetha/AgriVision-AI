const { DatabaseSync } = require("node:sqlite");
const path = require("node:path");
const {
  DEFAULT_RADIUS_KM,
  createHeatmapService,
  distanceKm,
  isValidCoordinate,
} = require("../services/heatmapService");
const { createWeatherAlertService } = require("../services/weatherAlertService");
const {
  createAlertWhatsAppService,
  SUPPORTED_ALERT_LANGUAGES,
} = require("../services/whatsappService");

const VALID_LANGUAGES = SUPPORTED_ALERT_LANGUAGES;
const ALERT_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const COMMUNITY_COOLDOWN_MS = 10 * 60 * 1000;
const MAX_COMMUNITY_RECIPIENTS = 50;

function registerAlertRoutes(
  app,
  {
    requireFarmer,
    database,
    weatherService = createWeatherAlertService(),
    heatmapService,
    whatsappService = createAlertWhatsAppService(),
    rateLimiter,
    now = () => Date.now(),
  } = {}
) {
  if (typeof requireFarmer !== "function") {
    throw new Error("Alert routes require the farmer session middleware.");
  }
  const db =
    database ||
    new DatabaseSync(path.join(__dirname, "..", "ayvam-auth.sqlite"));
  const heatmap = heatmapService || createHeatmapService({ database: db, now });
  db.exec(`
    CREATE TABLE IF NOT EXISTS weather_alert_dispatches (
      farmer_id TEXT NOT NULL,
      alert_type TEXT NOT NULL,
      sent_at INTEGER NOT NULL,
      PRIMARY KEY (farmer_id, alert_type)
    );
  `);
  const recentCommunityTriggers = new Map();

  const alertMiddleware = rateLimiter ? [rateLimiter] : [];
  app.get(
    "/api/alerts/weather-guard",
    requireFarmer,
    ...alertMiddleware,
    async (req, res) => {
      try {
        const { lat, lng, crop, district, farmName } = req.query || {};
        if ((lat === undefined) !== (lng === undefined)) {
          return res.status(400).json({
            success: false,
            message: "Provide both latitude and longitude, or a district.",
          });
        }
        if (lat !== undefined && !isValidCoordinate(lat, lng)) {
          return res.status(400).json({
            success: false,
            message: "Latitude or longitude is out of range.",
          });
        }
        const result = await weatherService.getWeatherGuard({
          lat,
          lng,
          district,
          crop,
        });
        const preference = db
          .prepare("SELECT * FROM whatsapp_preferences WHERE farmer_id = ?")
          .get(req.farmer.id);
        let whatsapp = { sent: false };
        let categories = [];
        try {
          categories = JSON.parse(preference?.categories || "[]");
        } catch (error) {
          console.error("Saved WhatsApp categories are invalid:", error.message);
        }
        if (
          result.alerts.length > 0 &&
          preference?.enabled &&
          preference.frequency === "immediate" &&
          categories.includes("weather") &&
          preference.phone_number
        ) {
          for (const alert of result.alerts) {
            const lastSent = db.prepare(`
              SELECT sent_at FROM weather_alert_dispatches
              WHERE farmer_id = ? AND alert_type = ?
            `).get(req.farmer.id, alert.type)?.sent_at;
            if (lastSent && now() - lastSent < ALERT_COOLDOWN_MS) continue;
            try {
              const delivery = whatsappService.sendAlert
                ? await whatsappService.sendAlert({
                    to: preference.phone_number,
                    language: VALID_LANGUAGES.has(preference.language)
                      ? preference.language
                      : "en",
                    type: "weather",
                    details: {
                      farm: String(farmName || district || "your farm"),
                      alertType: alert.type,
                    },
                  })
                : await whatsappService.sendMessage(
                    preference.phone_number,
                    alert.message
                  );
              db.prepare(`
                INSERT INTO weather_alert_dispatches
                  (farmer_id, alert_type, sent_at)
                VALUES (?, ?, ?)
                ON CONFLICT(farmer_id, alert_type)
                DO UPDATE SET sent_at = excluded.sent_at
              `).run(req.farmer.id, alert.type, now());
              whatsapp = { sent: true, mode: delivery.mode };
            } catch (deliveryError) {
              console.error(
                "Weather WhatsApp dispatch failed:",
                deliveryError.code || deliveryError.message
              );
              whatsapp = {
                sent: false,
                error: "Weather warning found, but WhatsApp delivery failed.",
              };
            }
          }
        }
        return res.json({ ...result, whatsapp });
      } catch (error) {
        console.error("Weather guard failed:", error.message);
        return res.status(502).json({
          success: false,
          message: error.message || "Unable to evaluate the weather guard.",
        });
      }
    }
  );

  app.get(
    "/api/alerts/heatmap",
    requireFarmer,
    ...alertMiddleware,
    async (req, res) => {
      try {
        const { lat, lng, radiusKm } = req.query || {};
        const resolved =
          lat === undefined && lng === undefined && req.query?.district
            ? await weatherService.resolveCoordinates({
                district: req.query.district,
              })
            : { latitude: lat, longitude: lng };
        const result = heatmap.getDiseaseClusters({
          lat: resolved.latitude,
          lng: resolved.longitude,
          radiusKm: radiusKm || DEFAULT_RADIUS_KM,
        });
        return res.json(result);
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: error.message || "Unable to load the disease heatmap.",
        });
      }
    }
  );

  app.post(
    "/api/alerts/trigger-community-warning",
    requireFarmer,
    ...alertMiddleware,
    async (req, res) => {
      try {
        const latitude = Number(req.body?.lat);
        const longitude = Number(req.body?.lng);
        const requestedDisease = String(req.body?.diseaseId || "").trim();
        const requestedCrop = String(req.body?.crop || "").trim().toLowerCase();
        if (!isValidCoordinate(latitude, longitude)) {
          return res.status(400).json({
            success: false,
            message: "Provide valid latitude and longitude.",
          });
        }
        const lastTriggered =
          recentCommunityTriggers.get(req.farmer.id) || 0;
        if (
          lastTriggered &&
          now() - lastTriggered < COMMUNITY_COOLDOWN_MS
        ) {
          return res.status(429).json({
            success: false,
            message: "Wait before triggering another community warning.",
          });
        }
        const heatmapResult = heatmap.getDiseaseClusters({
          lat: latitude,
          lng: longitude,
          radiusKm: DEFAULT_RADIUS_KM,
        });
        const cluster = heatmapResult.clusters.find(
          (item) =>
            (!requestedDisease || item.diseaseId === requestedDisease) &&
            (!requestedCrop || item.crop === requestedCrop)
        );
        if (!cluster) {
          return res.status(409).json({
            success: false,
            message: "No qualifying disease cluster was found in this area.",
          });
        }
        const subscribers = db.prepare(`
          SELECT farmers.farm_location, whatsapp_preferences.phone_number,
                 whatsapp_preferences.language, whatsapp_preferences.categories
          FROM whatsapp_preferences
          JOIN farmers ON farmers.id = whatsapp_preferences.farmer_id
          WHERE whatsapp_preferences.enabled = 1
            AND whatsapp_preferences.opted_in_at IS NOT NULL
            AND whatsapp_preferences.phone_number != ''
        `).all();
        const recipients = [];
        for (const subscriber of subscribers) {
          let location;
          try {
            location = JSON.parse(subscriber.farm_location || "{}");
          } catch {
            continue;
          }
          const subscriberLat = Number(location.latitude ?? location.lat);
          const subscriberLng = Number(
            location.longitude ?? location.lng ?? location.lon
          );
          if (
            !isValidCoordinate(subscriberLat, subscriberLng) ||
            distanceKm(
              latitude,
              longitude,
              subscriberLat,
              subscriberLng
            ) > DEFAULT_RADIUS_KM
          ) {
            continue;
          }
          let categories;
          try {
            categories = JSON.parse(subscriber.categories || "[]");
          } catch {
            continue;
          }
          if (!Array.isArray(categories) || !categories.includes("disease")) {
            continue;
          }
          recipients.push(subscriber);
          if (recipients.length >= MAX_COMMUNITY_RECIPIENTS) break;
        }
        recentCommunityTriggers.set(req.farmer.id, now());
        const deliveries = await Promise.all(
          recipients.map((recipient) =>
            whatsappService.sendAlert({
              to: recipient.phone_number,
              language: VALID_LANGUAGES.has(recipient.language)
                ? recipient.language
                : "en",
              type: "outbreak",
              details: {
                crop: cluster.crop,
                disease: cluster.diseaseId,
                count: cluster.count,
              },
            })
          )
        );
        return res.json({
          success: true,
          cluster,
          notifiedCount: deliveries.length,
          deliveryMode:
            deliveries.find((delivery) => delivery.mode === "twilio")
              ?.mode || (deliveries.length ? "mock" : null),
        });
      } catch (error) {
        console.error("Community warning dispatch failed:", error.message);
        return res.status(502).json({
          success: false,
          message: error.message || "Unable to dispatch the community warning.",
        });
      }
    }
  );
}

module.exports = {
  ALERT_COOLDOWN_MS,
  COMMUNITY_COOLDOWN_MS,
  MAX_COMMUNITY_RECIPIENTS,
  VALID_LANGUAGES,
  registerAlertRoutes,
};
