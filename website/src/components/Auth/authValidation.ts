import { SUPPORTED_LANGUAGE_CODES } from "../../i18n/languages.ts";

/** All 23 supported languages (English + 22 Scheduled Languages), core first. */
export const onboardingLanguages = [
  "te",
  "hi",
  "ta",
  "en",
  ...SUPPORTED_LANGUAGE_CODES.filter(
    (code) => code !== "te" && code !== "hi" && code !== "ta" && code !== "en"
  ),
] as const;

export type FarmerLocation = {
  country: string;
  state: string;
  district: string;
  block: string;
  village: string;
  locality: string;
  latitude: number | null;
  longitude: number | null;
  crop?: "Rice" | "Cotton" | "Chilli";
  landSize?: number;
  landUnit?: "acres" | "hectares";
};

export function isValidUsername(value: string) {
  return /^[a-z0-9_]{3,24}$/.test(value.trim().toLowerCase());
}

export function parseLocationHierarchy(value: unknown): FarmerLocation | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const required = ["country", "state", "district", "block", "village"];
  if (
    required.some(
      (field) =>
        typeof record[field] !== "string" ||
        !(record[field] as string).trim()
    )
  ) {
    return null;
  }
  if (record.country !== "India") return null;

  const latitude =
    typeof record.latitude === "number" && Number.isFinite(record.latitude)
      ? record.latitude
      : null;
  const longitude =
    typeof record.longitude === "number" && Number.isFinite(record.longitude)
      ? record.longitude
      : null;
  if (
    (latitude !== null && (latitude < -90 || latitude > 90)) ||
    (longitude !== null && (longitude < -180 || longitude > 180))
  ) {
    return null;
  }

  return {
    country: "India",
    state: (record.state as string).trim(),
    district: (record.district as string).trim(),
    block: (record.block as string).trim(),
    village: (record.village as string).trim(),
    locality: typeof record.locality === "string" ? record.locality.trim() : "",
    latitude,
    longitude,
    ...(record.crop === "Rice" ||
    record.crop === "Cotton" ||
    record.crop === "Chilli"
      ? { crop: record.crop }
      : {}),
    ...(typeof record.landSize === "number" && Number.isFinite(record.landSize)
      ? { landSize: record.landSize }
      : {}),
    ...(record.landUnit === "acres" || record.landUnit === "hectares"
      ? { landUnit: record.landUnit }
      : {}),
  };
}
