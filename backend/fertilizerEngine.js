
function createFertilizerGuide({
  crop,
  growthStage,
  soilN,
  soilP,
  soilK,
  farmArea,
  irrigation,
  preference,
  weatherContext,
  language = "en",
}) {
  const cropName = String(crop?.name || "Selected crop");
  const nutrients = Array.isArray(crop?.majorNutrients)
    ? crop.majorNutrients
    : [];

  const selectedPreference = String(preference || "both")
    .trim()
    .toLowerCase();

  const organicRequested = ["organic", "both"].includes(selectedPreference);
  const inorganicRequested = ["inorganic", "both"].includes(selectedPreference);

  const hasValue = (value) =>
    value !== undefined &&
    value !== null &&
    String(value).trim() !== "";

  const soilTestingAdvice =
    [soilN, soilP, soilK].every(hasValue)
      ? "NPK values were entered, but their units and interpretation must be confirmed against the soil-test report before fertilizer rates are calculated."
      : "One or more NPK values are missing. Obtain a representative soil test and follow locally recommended nutrient rates.";

  const nutrientStatus = (value, name) => {
    if (!hasValue(value)) {
      return `${name}: no value provided; do not assume deficiency or sufficiency.`;
    }

    return `${name}: entered value ${String(value)}. Confirm its unit and interpretation against the soil-test report.`;
  };

  const organicFertilizers = organicRequested
    ? [{
        name: "Well-decomposed farmyard manure or compost",
        purpose: "Adds organic matter and can contribute nutrients and improve soil structure.",
        usageGuidance: "Use mature, suitable-quality material. Determine quantity from local crop guidance, material quality and soil conditions. This guide does not calculate a dose.",
      }]
    : [];

  const inorganicFertilizers = inorganicRequested
    ? [{
        name: "Soil-test-based mineral fertilizer",
        purpose: `Supply required nutrients for ${cropName} according to verified soil-test results and local crop recommendations.`,
        usageGuidance: "Choose the fertilizer grade and application rate using a verified local recommendation. Do not calculate a dose from the crop's major-nutrient list alone. Follow the product label.",
      }]
    : [];

  const weatherConsiderations = [
    "Check the local forecast before application. Avoid applying fertilizer immediately before heavy rainfall or when runoff is likely.",
  ];

  const current = weatherContext?.current;
  const daily = weatherContext?.daily;
  const precipitation = current?.precipitation ?? current?.rain;

  if (
    Number.isFinite(Number(precipitation)) &&
    Number(precipitation) > 0
  ) {
    weatherConsiderations.push(
      "The supplied weather data reports current precipitation. Assess field conditions and runoff risk before applying fertilizer."
    );
  }

  if (
    Array.isArray(daily?.precipitation_sum) &&
    daily.precipitation_sum.some((value) => Number(value) > 0)
  ) {
    weatherConsiderations.push(
      "The supplied daily forecast includes precipitation. Review rainfall timing before scheduling fertilizer application."
    );
  }

  const irrigationConsiderations = [
    hasValue(irrigation)
      ? `Reported irrigation: ${String(irrigation)}. Adjust timing to crop water needs and local guidance; avoid runoff and waterlogging.`
      : "Irrigation information was not provided. Confirm water availability and soil moisture before deciding application timing.",
  ];

  const growthStageText = hasValue(growthStage)
    ? String(growthStage)
    : "not provided";

  const areaText = hasValue(farmArea)
    ? ` Reported farm area: ${String(farmArea)}; the area unit has not been verified.`
    : "";

  const languageNote =
    String(language || "en").toLowerCase() === "en"
      ? ""
      : " This local engine currently returns English text; a verified translation is not available for the selected language.";

  return {
    overallRecommendation:
      `General guidance for ${cropName} at growth stage "${growthStageText}". ` +
      `The crop database lists these major nutrients: ${nutrients.length ? nutrients.join(", ") : "not specified"}. ` +
      "Use an appropriate soil test and verified local crop recommendations to determine fertilizer products, rates and timing." +
      areaText +
      languageNote,

    organicFertilizers,
    inorganicFertilizers,

    soilNpkAnalysis: {
      nitrogen: nutrientStatus(soilN, "Nitrogen"),
      phosphorus: nutrientStatus(soilP, "Phosphorus"),
      potassium: nutrientStatus(soilK, "Potassium"),
      soilTestingAdvice,
    },

    fertilizationPrecautions: [
      "Do not infer nutrient deficiency from missing values alone.",
      "Do not apply an estimated fertilizer dose from this guide.",
      "Follow the fertilizer product label and local agricultural guidance.",
      "Avoid excessive nitrogen and prevent fertilizer from entering drains, ponds or waterways.",
    ],

    weatherConsiderations,
    irrigationConsiderations,

    importantNote:
      "This is general, rule-based guidance, not a laboratory diagnosis or a verified crop-specific fertilizer prescription. Exact quantities require appropriate soil-test interpretation and locally validated recommendations.",
  };
}

module.exports = { createFertilizerGuide };
