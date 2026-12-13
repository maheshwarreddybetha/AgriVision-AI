const VALID_CROPS = new Set(["Rice", "Cotton", "Chilli"]);

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

function validUsername(value) {
  return /^[a-z0-9_]{3,24}$/.test(value);
}

/**
 * Normalizes a user-entered phone number to E.164 ("+919876543210").
 * Accepts "+91 98765 43210", "919876543210", "09876543210" and bare 10-digit
 * Indian numbers (starting 6–9), which default to country code +91.
 * Returns "" when the input cannot be a valid E.164 number.
 */
function normalizePhoneNumber(value) {
  let digits = String(value || "").replace(/^whatsapp:/i, "").replace(/\D/g, "");
  if (!digits) return "";
  // Trunk prefix: 09876543210 -> 9876543210 (then +91 below, or keep intl).
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  // Already international without "+", e.g. 919876543210 or 14155552671.
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith("0")) {
    return `+${digits}`;
  }
  return "";
}

function isValidPhoneNumber(value) {
  return normalizePhoneNumber(value) !== "";
}

function parseFarmerLocation(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { valid: false, message: "Farm location must be an object." };
  }
  const location = { ...value };
  const hierarchyFields = ["country", "state", "district", "block", "village"];
  const hasHierarchy = hierarchyFields.some((field) => location[field] !== undefined);
  if (hasHierarchy) {
    if (
      location.country !== "India" ||
      hierarchyFields.slice(1).some(
        (field) =>
          typeof location[field] !== "string" ||
          !location[field].trim() ||
          location[field].length > 120
      )
    ) {
      return {
        valid: false,
        message: "Choose a country, state, district, mandal and village.",
      };
    }
  }

  const hasFarmDetails = ["crop", "landSize", "landUnit"].some(
    (field) => location[field] !== undefined
  );
  if (hasFarmDetails) {
    if (!VALID_CROPS.has(location.crop)) {
      return { valid: false, message: "Choose Rice, Cotton or Chilli as your primary crop." };
    }
    if (
      typeof location.landSize !== "number" ||
      !Number.isFinite(location.landSize) ||
      location.landSize <= 0 ||
      location.landSize > 100000
    ) {
      return { valid: false, message: "Enter a land size greater than zero and at most 100,000." };
    }
    if (!["acres", "hectares"].includes(location.landUnit)) {
      return { valid: false, message: "Choose acres or hectares for land size." };
    }
  }

  if (
    (location.latitude !== undefined &&
      (!Number.isFinite(location.latitude) ||
        location.latitude < -90 ||
        location.latitude > 90)) ||
    (location.longitude !== undefined &&
      (!Number.isFinite(location.longitude) ||
        location.longitude < -180 ||
        location.longitude > 180))
  ) {
    return { valid: false, message: "Farm coordinates are outside valid ranges." };
  }
  if (Object.keys(location).length > 24) {
    return { valid: false, message: "Farm location contains too many fields." };
  }
  return { valid: true, location };
}

module.exports = {
  normalizeUsername,
  validUsername,
  parseFarmerLocation,
  normalizePhoneNumber,
  isValidPhoneNumber,
};
