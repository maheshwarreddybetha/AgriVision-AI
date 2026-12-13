export type CropKey =
  | "rice" | "cotton" | "chilli"
  | "maize" | "groundnut" | "tomato"
  | "wheat" | "sugarcane" | "tur"
  | "soybean" | "potato" | "banana";
export type StageId =
  | "landPrep"
  | "germination"
  | "weeding"
  | "topDressing"
  | "flowering"
  | "harvest";

export const CROP_TOTAL_DAYS: Record<CropKey, number> = {
  rice: 210,
  cotton: 280,
  chilli: 140,
  maize: 120,
  groundnut: 110,
  tomato: 140,
  wheat: 120,
  sugarcane: 365,
  tur: 160,
  soybean: 100,
  potato: 90,
  banana: 330,
};

// Stage offset windows relative to sowing date (in days).
// Land Prep: 0-6, Germination: 7-34, Weeding: 35-90,
// Top Dressing: 91-98, Flowering: 99 .. total-14, Harvest: total-13 .. total
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function parseDateInput(value: string): Date | null {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = parseInt(m[1], 10);
  const month = parseInt(m[2], 10) - 1;
  const day = parseInt(m[3], 10);
  const d = new Date(Date.UTC(year, month, day));
  if (isNaN(d.getTime())) return null;
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

export function dayOffsetDays(from: Date, to: Date): number {
  const diffMs = to.getTime() - from.getTime();
  return Math.floor(diffMs / 86400000);
}

// Determine the stage id whose offset window contains the given offset (days after sowing).
// Windows: landPrep 0-6, germination 7-34, weeding 35-90,
// topDressing 91-98, flowering 99..total-14, harvest total-13..total
export function getStageIdForOffset(crop: CropKey, offset: number): StageId | null {
  const total = CROP_TOTAL_DAYS[crop];
  if (offset >= 0 && offset <= 6) return "landPrep";
  if (offset >= 7 && offset <= 34) return "germination";
  if (offset >= 35 && offset <= 90) return "weeding";
  if (offset >= 91 && offset <= 98) return "topDressing";
  if (offset >= 99 && offset <= total - 14) return "flowering";
  if (offset >= total - 13 && offset <= total) return "harvest";
  return null;
}

// Return the number of weeks from sowing to harvest (ceiling).
export function totalWeeks(crop: CropKey): number {
  return Math.ceil(CROP_TOTAL_DAYS[crop] / 7);
}

// Build a deterministic list of tasks (id, stageId, offsetDays) for the given crop.
const LEGACY_CROP_TASKS: Record<string, readonly { id: string; stageId: StageId; offsetDays: number }[]> = {
  rice: [
    { id: "landPrep-1", stageId: "landPrep", offsetDays: 1 },
    { id: "landPrep-2", stageId: "landPrep", offsetDays: 3 },
    { id: "landPrep-3", stageId: "landPrep", offsetDays: 5 },
    { id: "germ-1", stageId: "germination", offsetDays: 8 },
    { id: "germ-2", stageId: "germination", offsetDays: 18 },
    { id: "germ-3", stageId: "germination", offsetDays: 30 },
    { id: "weed-1", stageId: "weeding", offsetDays: 40 },
    { id: "weed-2", stageId: "weeding", offsetDays: 56 },
    { id: "weed-3", stageId: "weeding", offsetDays: 72 },
    { id: "top-1", stageId: "topDressing", offsetDays: 95 },
    { id: "flower-1", stageId: "flowering", offsetDays: 105 },
    { id: "flower-2", stageId: "flowering", offsetDays: 115 },
    { id: "harvest-1", stageId: "harvest", offsetDays: 206 },
    { id: "harvest-2", stageId: "harvest", offsetDays: 210 },
  ],
  cotton: [
    { id: "landPrep-1", stageId: "landPrep", offsetDays: 1 },
    { id: "landPrep-2", stageId: "landPrep", offsetDays: 3 },
    { id: "landPrep-3", stageId: "landPrep", offsetDays: 5 },
    { id: "germ-1", stageId: "germination", offsetDays: 8 },
    { id: "germ-2", stageId: "germination", offsetDays: 18 },
    { id: "germ-3", stageId: "germination", offsetDays: 30 },
    { id: "weed-1", stageId: "weeding", offsetDays: 40 },
    { id: "weed-2", stageId: "weeding", offsetDays: 56 },
    { id: "weed-3", stageId: "weeding", offsetDays: 72 },
    { id: "top-1", stageId: "topDressing", offsetDays: 95 },
    { id: "flower-1", stageId: "flowering", offsetDays: 105 },
    { id: "flower-2", stageId: "flowering", offsetDays: 115 },
    { id: "harvest-1", stageId: "harvest", offsetDays: 276 },
    { id: "harvest-2", stageId: "harvest", offsetDays: 280 },
  ],
  chilli: [
    { id: "landPrep-1", stageId: "landPrep", offsetDays: 1 },
    { id: "landPrep-2", stageId: "landPrep", offsetDays: 3 },
    { id: "landPrep-3", stageId: "landPrep", offsetDays: 5 },
    { id: "germ-1", stageId: "germination", offsetDays: 8 },
    { id: "germ-2", stageId: "germination", offsetDays: 18 },
    { id: "germ-3", stageId: "germination", offsetDays: 30 },
    { id: "weed-1", stageId: "weeding", offsetDays: 40 },
    { id: "weed-2", stageId: "weeding", offsetDays: 56 },
    { id: "weed-3", stageId: "weeding", offsetDays: 72 },
    { id: "top-1", stageId: "topDressing", offsetDays: 95 },
    { id: "flower-1", stageId: "flowering", offsetDays: 105 },
    { id: "flower-2", stageId: "flowering", offsetDays: 115 },
    { id: "harvest-1", stageId: "harvest", offsetDays: 136 },
    { id: "harvest-2", stageId: "harvest", offsetDays: 140 },
  ],
};

export function buildCropTasks(
  crop: CropKey,
): readonly { id: string; stageId: StageId; offsetDays: number }[] {
  if (LEGACY_CROP_TASKS[crop]) return LEGACY_CROP_TASKS[crop];
  const total = CROP_TOTAL_DAYS[crop];
  const at = (offset: number) => Math.min(total, Math.max(0, Math.round(offset)));
  return [
    { id: "landPrep-1", stageId: "landPrep", offsetDays: at(1) },
    { id: "landPrep-2", stageId: "landPrep", offsetDays: at(3) },
    { id: "landPrep-3", stageId: "landPrep", offsetDays: at(5) },
    { id: "germ-1", stageId: "germination", offsetDays: at(8) },
    { id: "germ-2", stageId: "germination", offsetDays: at(18) },
    { id: "germ-3", stageId: "germination", offsetDays: at(30) },
    { id: "weed-1", stageId: "weeding", offsetDays: at(40) },
    { id: "weed-2", stageId: "weeding", offsetDays: at(56) },
    { id: "weed-3", stageId: "weeding", offsetDays: at(72) },
    { id: "top-1", stageId: "topDressing", offsetDays: at(95) },
    { id: "flower-1", stageId: "flowering", offsetDays: at(105) },
    { id: "flower-2", stageId: "flowering", offsetDays: at(115) },
    { id: "harvest-1", stageId: "harvest", offsetDays: at(total - 4) },
    { id: "harvest-2", stageId: "harvest", offsetDays: at(total) },
  ];
}

export const CROP_TASKS: Record<CropKey, readonly { id: string; stageId: StageId; offsetDays: number }[]> =
  Object.fromEntries(
    (Object.keys(CROP_TOTAL_DAYS) as CropKey[]).map((crop) => [crop, buildCropTasks(crop)]),
  ) as Record<CropKey, readonly { id: string; stageId: StageId; offsetDays: number }[]>;