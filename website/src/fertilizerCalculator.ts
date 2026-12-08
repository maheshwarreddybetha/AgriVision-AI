export type SoilMetricKey =
  | "nitrogen"
  | "phosphorus"
  | "potassium"
  | "pH"
  | "organicCarbon"
  | "availableZincMgKg"
  | "gypsumRequirementKgHa";

export type SoilTestValues = Record<SoilMetricKey, number | null>;

export type SoilCardProfile = SoilTestValues & {
  scannedAt: string;
  ocrConfidence: Partial<Record<SoilMetricKey, number | null>>;
};

export type SoilNutrientStatus = "low" | "medium" | "high" | "unknown";
export type SoilPhStatus =
  | "strongly-acidic"
  | "acidic"
  | "slightly-acidic"
  | "neutral"
  | "alkaline"
  | "strongly-alkaline"
  | "unknown";

export type SoilFertilizerItem = {
  key: "urea" | "dap" | "mop" | "zinc-sulphate" | "gypsum";
  name: string;
  rateKgHa: number;
  totalKg: number;
  packSizeKg: number;
  packCount: number;
  dosage: string;
};

export type SoilFertilizerPlan = {
  crop: string;
  area: number;
  areaUnit: "acres" | "hectares";
  areaHectares: number;
  soilStatus: {
    nitrogen: SoilNutrientStatus;
    phosphorus: SoilNutrientStatus;
    potassium: SoilNutrientStatus;
    organicCarbon: SoilNutrientStatus;
    pH: SoilPhStatus;
  };
  targetNutrientsKgHa: {
    nitrogen: number;
    phosphorusPentoxide: number;
    potassiumOxide: number;
  };
  items: SoilFertilizerItem[];
  advisories: string[];
};

const CROP_BASELINES: Record<
  string,
  { crop: string; nitrogen: number; phosphorusPentoxide: number; potassiumOxide: number }
> = {
  rice: {
    crop: "Rice",
    nitrogen: 120,
    phosphorusPentoxide: 60,
    potassiumOxide: 40,
  },
  paddy: {
    crop: "Rice",
    nitrogen: 120,
    phosphorusPentoxide: 60,
    potassiumOxide: 40,
  },
  cotton: {
    crop: "Cotton",
    nitrogen: 150,
    phosphorusPentoxide: 60,
    potassiumOxide: 60,
  },
  chilli: {
    crop: "Chilli",
    nitrogen: 300,
    phosphorusPentoxide: 60,
    potassiumOxide: 120,
  },
  chili: {
    crop: "Chilli",
    nitrogen: 300,
    phosphorusPentoxide: 60,
    potassiumOxide: 120,
  },
};

function isValidValue(value: number | null, maximum: number): value is number {
  return value !== null && Number.isFinite(value) && value >= 0 && value <= maximum;
}

function adjustmentFor(status: SoilNutrientStatus) {
  if (status === "low") return 1.25;
  if (status === "high") return 0.75;
  return 1;
}

function roundToTwo(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function makeItem(
  key: SoilFertilizerItem["key"],
  name: string,
  rateKgHa: number,
  areaHectares: number,
  packSizeKg = 50
): SoilFertilizerItem | null {
  if (!Number.isFinite(rateKgHa) || rateKgHa <= 0) return null;
  const totalKg = rateKgHa * areaHectares;
  const packCount = Math.ceil((totalKg - 1e-9) / packSizeKg);
  return {
    key,
    name,
    rateKgHa: roundToTwo(rateKgHa),
    totalKg: roundToTwo(totalKg),
    packSizeKg,
    packCount,
    dosage: `${roundToTwo(rateKgHa)} kg/ha`,
  };
}

export function categorizeNitrogen(value: number | null): SoilNutrientStatus {
  if (!isValidValue(value, 10000)) return "unknown";
  if (value < 280) return "low";
  if (value <= 560) return "medium";
  return "high";
}

export function categorizePhosphorus(value: number | null): SoilNutrientStatus {
  if (!isValidValue(value, 10000)) return "unknown";
  if (value < 11) return "low";
  if (value <= 25) return "medium";
  return "high";
}

export function categorizePotassium(value: number | null): SoilNutrientStatus {
  if (!isValidValue(value, 10000)) return "unknown";
  if (value < 118) return "low";
  if (value <= 280) return "medium";
  return "high";
}

export function categorizeOrganicCarbon(value: number | null): SoilNutrientStatus {
  if (!isValidValue(value, 100)) return "unknown";
  if (value < 0.5) return "low";
  if (value <= 0.75) return "medium";
  return "high";
}

export function categorizeSoilPh(value: number | null): SoilPhStatus {
  if (!isValidValue(value, 14) || value === 0) return "unknown";
  if (value < 5) return "strongly-acidic";
  if (value < 5.5) return "acidic";
  if (value < 6.5) return "slightly-acidic";
  if (value <= 7.5) return "neutral";
  if (value <= 8.5) return "alkaline";
  return "strongly-alkaline";
}

function isSupportedState(state: string) {
  const normalized = state.trim().toLowerCase().replace(/[^a-z]/g, "");
  return normalized === "telangana" || normalized === "andhrapradesh" || normalized === "ap";
}

export function calculateSoilFertilizerPlan(input: {
  crop: string;
  state: string;
  area: number;
  areaUnit: "acres" | "hectares";
  soil: SoilTestValues;
}): SoilFertilizerPlan {
  if (!isSupportedState(input.state)) {
    throw new Error(
      "The configured ICAR/SAU baseline applies only to Telangana and Andhra Pradesh."
    );
  }
  const baseline = CROP_BASELINES[input.crop.trim().toLowerCase()];
  if (!baseline) {
    throw new Error(`No verified Telangana/AP fertilizer baseline is configured for ${input.crop}.`);
  }
  if (!Number.isFinite(input.area) || input.area <= 0) {
    throw new Error("Enter a valid farm area greater than zero.");
  }
  if (
    !isValidValue(input.soil.nitrogen, 10000) ||
    !isValidValue(input.soil.phosphorus, 10000) ||
    !isValidValue(input.soil.potassium, 10000)
  ) {
    throw new Error("Valid N, P, and K values from the Soil Health Card are required.");
  }
  if (
    !isValidValue(input.soil.pH, 14) ||
    input.soil.pH === null ||
    input.soil.pH === 0 ||
    !isValidValue(input.soil.organicCarbon, 100)
  ) {
    throw new Error("Valid soil pH and organic carbon values are required.");
  }

  const areaHectares =
    input.areaUnit === "acres" ? input.area / 2.471 : input.area;
  const nitrogenStatus = categorizeNitrogen(input.soil.nitrogen);
  const phosphorusStatus = categorizePhosphorus(input.soil.phosphorus);
  const potassiumStatus = categorizePotassium(input.soil.potassium);

  const targetN = baseline.nitrogen * adjustmentFor(nitrogenStatus);
  const targetP2O5 =
    baseline.phosphorusPentoxide * adjustmentFor(phosphorusStatus);
  const targetK2O =
    baseline.potassiumOxide * adjustmentFor(potassiumStatus);
  const dapKgHa = targetP2O5 / 0.46;
  const nitrogenFromDap = dapKgHa * 0.18;
  const ureaKgHa = Math.max(0, targetN - nitrogenFromDap) / 0.46;
  const mopKgHa = targetK2O / 0.6;

  const items = [
    makeItem("urea", "Urea (46% N)", ureaKgHa, areaHectares),
    makeItem("dap", "DAP 18:46:0", dapKgHa, areaHectares),
    makeItem("mop", "MOP (60% K₂O)", mopKgHa, areaHectares),
  ].filter((item): item is SoilFertilizerItem => item !== null);
  const advisories = [
    "Uses the supplied Telangana/AP blanket rates and NPK rating adjustments; verify against the current local SAU recommendation and the full soil report.",
    "DAP nitrogen is credited before calculating Urea. Product quantity uses the stated nutrient analyses and whole commercial packs are rounded up.",
    "This estimate does not include timing, split application, irrigation, or crop-stage adjustments.",
  ];

  if (
    input.soil.availableZincMgKg !== null &&
    isValidValue(input.soil.availableZincMgKg, 1000) &&
    input.soil.availableZincMgKg < 0.6
  ) {
    const zinc = makeItem(
      "zinc-sulphate",
      "Zinc Sulphate (21% Zn)",
      25,
      areaHectares,
      10
    );
    if (zinc) items.push(zinc);
  } else if (input.soil.availableZincMgKg === null) {
    advisories.push(
      "Zinc Sulphate was not calculated because available zinc was not present on the Soil Health Card."
    );
  }

  if (
    input.soil.gypsumRequirementKgHa !== null &&
    isValidValue(input.soil.gypsumRequirementKgHa, 100000)
  ) {
    const gypsum = makeItem(
      "gypsum",
      "Gypsum (card-reported requirement)",
      input.soil.gypsumRequirementKgHa,
      areaHectares
    );
    if (gypsum) items.push(gypsum);
  } else {
    advisories.push(
      "Gypsum was not calculated because the card does not provide an explicit gypsum requirement in kg/ha; pH alone is insufficient."
    );
  }

  return {
    crop: baseline.crop,
    area: input.area,
    areaUnit: input.areaUnit,
    areaHectares: roundToTwo(areaHectares),
    soilStatus: {
      nitrogen: nitrogenStatus,
      phosphorus: phosphorusStatus,
      potassium: potassiumStatus,
      organicCarbon: categorizeOrganicCarbon(input.soil.organicCarbon),
      pH: categorizeSoilPh(input.soil.pH),
    },
    targetNutrientsKgHa: {
      nitrogen: roundToTwo(targetN),
      phosphorusPentoxide: roundToTwo(targetP2O5),
      potassiumOxide: roundToTwo(targetK2O),
    },
    items,
    advisories,
  };
}
