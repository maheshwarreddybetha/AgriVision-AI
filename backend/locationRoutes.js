const postalRecords = require("india-pincode-lookup/pincodes.json");

const REVERSE_CACHE_MS = 24 * 60 * 60 * 1000;
const reverseCache = new Map();
let reverseQueue = Promise.resolve();
let lastReverseRequestAt = 0;
const TELANGANA_DISTRICTS = new Set([
  "adilabad",
  "hyderabad",
  "k.v.rangareddy",
  "karim nagar",
  "khammam",
  "mahabub nagar",
  "medak",
  "nalgonda",
  "nizamabad",
  "warangal",
]);

function clean(value) {
  return String(value || "").trim();
}

function samePlace(left, right) {
  return clean(left).toLocaleLowerCase() === clean(right).toLocaleLowerCase();
}

function uniqueSorted(values) {
  return [...new Set(values.map(clean).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
}

function displayStateName(value) {
  if (samePlace(value, "Pondicherry")) return "Puducherry";
  return clean(value).toLocaleLowerCase().replace(/\b[a-z]/g, (letter) =>
    letter.toLocaleUpperCase()
  );
}

function belongsToState(row, state) {
  const district = clean(row.districtName).toLocaleLowerCase();
  const legacyAndhraRecord = samePlace(row.stateName, "Andhra Pradesh");
  if (samePlace(state, "Telangana")) {
    return legacyAndhraRecord && TELANGANA_DISTRICTS.has(district);
  }
  if (samePlace(state, "Andhra Pradesh")) {
    return legacyAndhraRecord && !TELANGANA_DISTRICTS.has(district);
  }
  if (samePlace(state, "Puducherry")) {
    return samePlace(row.stateName, "Pondicherry");
  }
  return samePlace(row.stateName, state);
}

function indiaLocationOptions({ level, state, district, block }) {
  let records = postalRecords;
  if (state) {
    records = records.filter((row) => belongsToState(row, state));
  }
  if (district) {
    records = records.filter((row) => samePlace(row.districtName, district));
  }
  if (block) {
    records = records.filter((row) => samePlace(row.taluk, block));
  }

  if (level === "state") {
    const states = uniqueSorted(
      postalRecords.map((row) => displayStateName(row.stateName))
    ).filter((name) => name !== "Andhra Pradesh");
    return uniqueSorted([...states, "Andhra Pradesh", "Telangana"]);
  }
  if (level === "district") {
    return uniqueSorted(records.map((row) => row.districtName));
  }
  if (level === "block") {
    return uniqueSorted(records.map((row) => row.taluk));
  }
  if (level === "village") {
    return uniqueSorted(
      records.map((row) =>
        clean(row.officeName).replace(/\s+(?:B\.O|S\.O|H\.O)$/i, "")
      )
    );
  }
  return null;
}

function reverseGeocode(latitude, longitude) {
  const cacheKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.data);
  }

  const request = reverseQueue.then(async () => {
    const waitMs = Math.max(0, 1000 - (Date.now() - lastReverseRequestAt));
    if (waitMs) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    lastReverseRequestAt = Date.now();
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({
      format: "jsonv2",
      lat: String(latitude),
      lon: String(longitude),
      zoom: "10",
      addressdetails: "1",
    }).toString();

    const response = await fetch(url, {
      headers: {
        "User-Agent": "AYVAM-AI/1.0 (location lookup)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      throw new Error(`Reverse geocoder returned ${response.status}.`);
    }

    const result = await response.json();
    const data = {
      displayName: String(result.display_name || ""),
      address: result.address || {},
    };
    reverseCache.set(cacheKey, {
      data,
      expiresAt: Date.now() + REVERSE_CACHE_MS,
    });
    return data;
  });

  reverseQueue = request.catch(() => {});
  return request;
}

module.exports = function registerLocationRoutes(app) {
  app.get("/api/locations/india", (req, res) => {
    const level = clean(req.query.level);
    if (!["state", "district", "block", "village"].includes(level)) {
      return res.status(400).json({
        success: false,
        message: "Choose a valid location level.",
      });
    }

    const state = clean(req.query.state);
    const district = clean(req.query.district);
    const block = clean(req.query.block);
    if (level !== "state" && !state) {
      return res.status(400).json({
        success: false,
        message: "Select a state first.",
      });
    }
    if (["block", "village"].includes(level) && !district) {
      return res.status(400).json({
        success: false,
        message: "Select a district first.",
      });
    }
    if (level === "village" && !block) {
      return res.status(400).json({
        success: false,
        message: "Select a mandal or block first.",
      });
    }

    return res.json({
      success: true,
      level,
      options: indiaLocationOptions({ level, state, district, block }),
      source: "India Post office directory, distributed by india-pincode-lookup",
    });
  });

  app.get("/api/locations/reverse", async (req, res) => {
    const latitude = Number(req.query.latitude);
    const longitude = Number(req.query.longitude);
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid latitude and longitude are required.",
      });
    }

    try {
      const location = await reverseGeocode(latitude, longitude);
      return res.json({ success: true, location });
    } catch (error) {
      console.error("Reverse geocoding failed:", error.message);
      return res.status(502).json({
        success: false,
        message: "Unable to look up this location. Please select it manually.",
      });
    }
  });
};
