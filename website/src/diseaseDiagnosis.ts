export type SupportedCrop = "rice" | "cotton" | "chilli";
export type AppLanguage =
  | "en"
  | "as"
  | "bn"
  | "brx"
  | "doi"
  | "gu"
  | "hi"
  | "kn"
  | "ks"
  | "kok"
  | "mai"
  | "ml"
  | "mni"
  | "mr"
  | "ne"
  | "or"
  | "pa"
  | "sa"
  | "sat"
  | "sd"
  | "ta"
  | "te"
  | "ur";

const languageNames: Record<AppLanguage, string> = {
  en: "English",
  as: "Assamese",
  bn: "Bengali",
  brx: "Bodo",
  doi: "Dogri",
  gu: "Gujarati",
  hi: "Hindi",
  kn: "Kannada",
  ks: "Kashmiri",
  kok: "Konkani",
  mai: "Maithili",
  ml: "Malayalam",
  mni: "Manipuri",
  mr: "Marathi",
  ne: "Nepali",
  or: "Odia",
  pa: "Punjabi",
  sa: "Sanskrit",
  sat: "Santali",
  sd: "Sindhi",
  ta: "Tamil",
  te: "Telugu",
  ur: "Urdu",
};

export type DiagnosisSource =
  | "litert"
  | "cloud-vision"
  | "backend-model"
  | "heuristic"
  | "unknown";

export const DIAGNOSIS_SOURCE_BADGES: Record<
  DiagnosisSource,
  { label: string; detail: string }
> = {
  litert: {
    label: "Offline LiteRT Engine",
    detail: "Analyzed on this device by the bundled LiteRT model.",
  },
  "cloud-vision": {
    label: "Cloud Vision AI",
    detail: "Analyzed online by the AYVAM backend vision service.",
  },
  "backend-model": {
    label: "Backend ML Model",
    detail: "Analyzed online by the AYVAM server-side crop model.",
  },
  heuristic: {
    label: "Offline Symptom & Leaf Analyzer",
    detail:
      "Offline color/lesion heuristic screening only; confirm in the field.",
  },
  unknown: {
    label: "AYVAM AI",
    detail: "Image-based screening only.",
  },
};

export function getDiagnosisSourceBadge(result: {
  diagnosisSource?: unknown;
  source?: unknown;
  model?: unknown;
  offline?: unknown;
}): { source: DiagnosisSource; label: string; detail: string } {
  const explicit = String(
    result.diagnosisSource || result.source || ""
  ).toLowerCase();
  let source: DiagnosisSource = "unknown";
  if (
    explicit.includes("litert") ||
    explicit.includes("on-device") ||
    explicit.includes("offline-ml")
  ) {
    source = "litert";
  } else if (
    explicit.includes("cloud") ||
    explicit.includes("gemini") ||
    explicit.includes("vision")
  ) {
    source = "cloud-vision";
  } else if (
    explicit.includes("heuristic") ||
    explicit.includes("symptom") ||
    explicit.includes("leaf-analyzer") ||
    explicit.includes("leaf analyzer")
  ) {
    source = "heuristic";
  } else if (explicit.includes("backend")) {
    source = "backend-model";
  } else {
    const model = String(result.model || "").toLowerCase();
    if (model.includes("cloud vision") || model.includes("gemini")) {
      source = "cloud-vision";
    } else if (
      model.includes("offline symptom") ||
      model.includes("heuristic") ||
      model.includes("leaf analyzer")
    ) {
      source = "heuristic";
    } else if (
      model.includes("on-device") ||
      model.includes("offline") ||
      model.includes("litert")
    ) {
      source = "litert";
    } else if (model) {
      source = "backend-model";
    } else if (result.offline === true) {
      source = "litert";
    }
  }
  const badge = DIAGNOSIS_SOURCE_BADGES[source];
  return { source, label: badge.label, detail: badge.detail };
}

export function getTargetLanguageName(language: string) {
  return languageNames[language as AppLanguage] || languageNames.en;
}

export function getTargetLanguageInstruction(language: string) {
  const code = languageNames[language as AppLanguage] ? language : "en";
  return `CRITICAL REQUIREMENT: You MUST generate the entire output (including disease identification, causes, organic/chemical treatment steps, preventative care, and dosage guidelines) strictly in the target language: ${getTargetLanguageName(code)} (${code}). Do NOT default to English.`;
}

export function resolveDiseaseClassNames(
  value: unknown,
  language: string,
  expectedCount: number,
) {
  const classDocument =
    Array.isArray(value)
      ? { classes: value, localized: {} }
      : value && typeof value === "object"
        ? (value as {
            classes?: unknown;
            localized?: Record<string, unknown>;
          })
        : null;
  const classes = classDocument?.classes;
  const localized = classDocument?.localized?.[language];
  if (
    !Array.isArray(classes) ||
    classes.length !== expectedCount ||
    !classes.every((name) => typeof name === "string")
  ) {
    throw new Error("On-device crop model output does not match its labels.");
  }
  if (
    localized !== undefined &&
    (!Array.isArray(localized) ||
      localized.length !== expectedCount ||
      !localized.every((name) => typeof name === "string"))
  ) {
    throw new Error("On-device localized crop labels are invalid.");
  }
  return {
    classes: classes as string[],
    localized:
      (localized as string[] | undefined) || (classes as string[]),
  };
}

export type SymptomId =
  | "yellowing"
  | "brown-spots"
  | "wilting"
  | "rust-like"
  | "stem-lesions";

type SymptomRule = {
  id: SymptomId;
  label: string;
  phrases: string[];
  candidates: Record<SupportedCrop, string[]>;
};

const symptomRules: SymptomRule[] = [
  {
    id: "yellowing",
    label: "Yellowing leaves",
    phrases: [
      "yellowing",
      "yellow leaves",
      "leaves turning yellow",
      "పసుపు ఆకులు",
      "ఆకులు పసుపు",
      "पीली पत्तियां",
      "पत्तियाँ पीली",
      "पीले पत्ते",
      "மஞ்சள் இலைகள்",
      "இலைகள் மஞ்சளாக",
    ],
    candidates: {
      rice: ["Tungro"],
      cotton: ["Curl Virus", "Leaf Redding", "Leaf Variegation"],
      chilli: ["nutritional"],
    },
  },
  {
    id: "brown-spots",
    label: "Brown spots",
    phrases: [
      "brown spots",
      "brown patches",
      "leaf spots",
      "గోధుమ మచ్చలు",
      "గోధుమ రంగు మచ్చలు",
      "भूरे धब्बे",
      "भूरा धब्बा",
      "பழுப்பு புள்ளிகள்",
      "பழுப்பு தழும்புகள்",
    ],
    candidates: {
      rice: ["Brownspot", "Blast"],
      cotton: ["Bacterial Blight"],
      chilli: ["cercospora"],
    },
  },
  {
    id: "wilting",
    label: "Wilting",
    phrases: [
      "wilting",
      "wilt",
      "drooping leaves",
      "వాడిపోవడం",
      "వాడిపోయాయి",
      "मुरझाना",
      "मुरझा रहा",
      "வாடுதல்",
      "வாடிய இலைகள்",
    ],
    candidates: {
      rice: ["Tungro"],
      cotton: ["Bacterial Blight", "Curl Virus"],
      chilli: ["nutritional"],
    },
  },
  {
    id: "rust-like",
    label: "Rust-like symptoms",
    phrases: [
      "rust",
      "orange pustules",
      "తుప్పు",
      "रतुआ",
      "துரு",
    ],
    candidates: {
      rice: [],
      cotton: ["Leaf Redding"],
      chilli: [],
    },
  },
  {
    id: "stem-lesions",
    label: "Stem lesions",
    phrases: [
      "stem lesions",
      "lesions on stem",
      "stem spots",
      "కాండం గాయాలు",
      "కాండంపై మచ్చలు",
      "तने के घाव",
      "तने पर धब्बे",
      "தண்டு காயங்கள்",
      "தண்டில் புள்ளிகள்",
    ],
    candidates: {
      rice: ["Blast"],
      cotton: ["Bacterial Blight"],
      chilli: ["cercospora"],
    },
  },
];

export type ParsedSymptoms = {
  matchedSymptoms: SymptomId[];
  symptomLabels: string[];
  candidateDiseases: string[];
  symptomMatchScore: number | null;
};

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[.,!?;:()[\]{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseCropSymptoms(
  transcript: string,
  crop: SupportedCrop,
  predictedDisease?: string
): ParsedSymptoms {
  const normalizedTranscript = normalizeText(transcript);
  const matchedRules = symptomRules.filter((rule) =>
    rule.phrases.some((phrase) =>
      normalizedTranscript.includes(normalizeText(phrase))
    )
  );
  const candidateDiseases = Array.from(
    new Set(matchedRules.flatMap((rule) => rule.candidates[crop]))
  );
  let symptomMatchScore: number | null = null;
  if (matchedRules.length > 0) {
    const disease = normalizeText(predictedDisease || "");
    const predictionMatches =
      disease.length > 0 &&
      candidateDiseases.some((candidate) =>
        disease.includes(normalizeText(candidate))
      );
    symptomMatchScore = predictionMatches ? 85 : 30;
  }

  return {
    matchedSymptoms: matchedRules.map((rule) => rule.id),
    symptomLabels: matchedRules.map((rule) => rule.label),
    candidateDiseases,
    symptomMatchScore,
  };
}

export function combineInferenceConfidence(
  imageConfidence: number,
  symptomMatchScore: number | null
) {
  const imageScore = Math.min(100, Math.max(0, imageConfidence));
  if (symptomMatchScore === null) return imageScore;
  const symptomScore = Math.min(100, Math.max(0, symptomMatchScore));
  return Math.round((imageScore * 0.7 + symptomScore * 0.3) * 100) / 100;
}

export function shouldPromptVoiceDiagnosis(
  imageConfidence: number,
  lightingPoor: boolean
) {
  return lightingPoor || imageConfidence < 70;
}

export async function inspectImageLighting(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Unable to inspect crop image lighting.");
    context.drawImage(image, 0, 0, 64, 64);
    const pixels = context.getImageData(0, 0, 64, 64).data;
    let totalBrightness = 0;
    let squaredBrightness = 0;
    const pixelCount = pixels.length / 4;
    for (let index = 0; index < pixels.length; index += 4) {
      const brightness =
        0.2126 * pixels[index] +
        0.7152 * pixels[index + 1] +
        0.0722 * pixels[index + 2];
      totalBrightness += brightness;
      squaredBrightness += brightness * brightness;
    }
    const mean = totalBrightness / pixelCount;
    const variance = Math.max(
      0,
      squaredBrightness / pixelCount - mean * mean
    );
    return mean < 35 || mean > 225 || Math.sqrt(variance) < 18;
  } finally {
    URL.revokeObjectURL(url);
  }
}
