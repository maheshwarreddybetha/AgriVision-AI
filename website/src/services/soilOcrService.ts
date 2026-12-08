import * as Tesseract from "tesseract.js";
import type { SoilMetricKey, SoilTestValues } from "../fertilizerCalculator";

export const LOW_OCR_CONFIDENCE = 75;

export type SoilOcrConfidence = Partial<Record<SoilMetricKey, number | null>>;

export type SoilOcrResult = {
  text: string;
  confidence: number;
  fieldConfidence: SoilOcrConfidence;
  values: SoilTestValues;
};

export type SoilOcrProgress = {
  status: string;
  progress: number;
};

const FIELD_LABELS: Array<{
  key: SoilMetricKey;
  label: string;
  pattern: RegExp;
  maximum: number;
}> = [
  {
    key: "nitrogen",
    label: "Available Nitrogen (N)",
    pattern: /available\s+nitrogen|\bnitrogen\b|available\s+n\b|\bn\b/i,
    maximum: 10000,
  },
  {
    key: "phosphorus",
    label: "Available Phosphorus (P)",
    pattern: /available\s+phosph(?:orus|orous)|phosph(?:orus|orous)|available\s+p\b|\bp\b/i,
    maximum: 10000,
  },
  {
    key: "potassium",
    label: "Available Potassium (K)",
    pattern: /available\s+potassium|\bpotassium\b|available\s+k\b|\bk\b/i,
    maximum: 10000,
  },
  {
    key: "pH",
    label: "Soil pH",
    pattern: /\bp\s*h\b|\bph\b/i,
    maximum: 14,
  },
  {
    key: "organicCarbon",
    label: "Organic Carbon (OC)",
    pattern: /organic\s+carbon|\boc\b/i,
    maximum: 100,
  },
  {
    key: "availableZincMgKg",
    label: "Available Zinc (Zn)",
    pattern: /available\s+zinc|\bavailable\s+zn\b|\bzn\b/i,
    maximum: 1000,
  },
  {
    key: "gypsumRequirementKgHa",
    label: "Gypsum Requirement",
    pattern: /gypsum\s+(?:requirement|require|rate|dose)/i,
    maximum: 100000,
  },
];

const NUMBER_PATTERN = /-?\d+(?:[.,]\d+)?/g;

function parseNumber(text: string, maximum: number) {
  for (const match of text.matchAll(NUMBER_PATTERN)) {
    const index = match.index ?? 0;
    if (/[a-z0-9]/i.test(text[index - 1] || "")) continue;
    const raw = match[0];
    const normalized = /,\d{3}$/.test(raw)
      ? raw.replace(/,/g, "")
      : raw.replace(",", ".");
    const value = Number(normalized);
    if (Number.isFinite(value) && value >= 0 && value <= maximum) {
      return value;
    }
  }
  return null;
}

function numericValueForField(
  lines: string[],
  lineIndex: number,
  labelPattern: RegExp,
  maximum: number
) {
  const line = lines[lineIndex];
  const labelMatch = labelPattern.exec(line);
  if (!labelMatch) return null;

  const afterLabel = parseNumber(
    line.slice(labelMatch.index + labelMatch[0].length),
    maximum
  );
  if (afterLabel !== null && afterLabel >= 0 && afterLabel <= maximum) {
    return { value: afterLabel, sameLine: true };
  }

  const beforeLabel = parseNumber(line.slice(0, labelMatch.index), maximum);
  if (beforeLabel !== null && beforeLabel >= 0 && beforeLabel <= maximum) {
    return { value: beforeLabel, sameLine: true };
  }

  const nextLine = lines[lineIndex + 1] || "";
  const looksLikeAnotherField = FIELD_LABELS.some((field) =>
    field.pattern.test(nextLine)
  );
  const adjacentValue = parseNumber(nextLine, maximum);
  if (
    !looksLikeAnotherField &&
    adjacentValue !== null &&
    adjacentValue >= 0 &&
    adjacentValue <= maximum
  ) {
    return { value: adjacentValue, sameLine: false };
  }
  return null;
}

export function parseSoilCardText(
  text: string,
  ocrConfidence = 100
): SoilOcrResult {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const values: SoilTestValues = {
    nitrogen: null,
    phosphorus: null,
    potassium: null,
    pH: null,
    organicCarbon: null,
    availableZincMgKg: null,
    gypsumRequirementKgHa: null,
  };
  const fieldConfidence: SoilOcrConfidence = {};
  const safeConfidence = Number.isFinite(ocrConfidence)
    ? Math.max(0, Math.min(100, ocrConfidence))
    : 0;

  for (const field of FIELD_LABELS) {
    let extracted: ReturnType<typeof numericValueForField> = null;
    for (let index = 0; index < lines.length; index += 1) {
      if (!field.pattern.test(lines[index])) continue;
      extracted = numericValueForField(
        lines,
        index,
        field.pattern,
        field.maximum
      );
      if (extracted) break;
    }
    if (!extracted) {
      fieldConfidence[field.key] = null;
      continue;
    }
    values[field.key] = extracted.value;
    fieldConfidence[field.key] = Math.round(
      safeConfidence * (extracted.sameLine ? 0.98 : 0.75)
    );
  }

  return {
    text,
    confidence: safeConfidence,
    fieldConfidence,
    values,
  };
}

let workerPromise: Promise<Tesseract.Worker> | null = null;
let activeProgress: ((progress: SoilOcrProgress) => void) | null = null;

function getOcrWorker() {
  if (!workerPromise) {
    workerPromise = Tesseract.createWorker("eng", undefined, {
      logger: ({ status, progress }) => {
        activeProgress?.({ status, progress });
      },
    }).catch((error: unknown) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

export async function scanSoilCardImage(
  image: File,
  onProgress?: (progress: SoilOcrProgress) => void
) {
  if (!(image instanceof Blob) || !image.type.startsWith("image/")) {
    throw new Error("Choose a valid image of a Soil Health Card.");
  }
  activeProgress = onProgress || null;
  try {
    const worker = await getOcrWorker();
    const { data } = await worker.recognize(image);
    return parseSoilCardText(data.text, data.confidence);
  } finally {
    activeProgress = null;
  }
}
