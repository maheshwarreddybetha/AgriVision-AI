import type { SupportedCrop } from "./diseaseDiagnosis";

/**
 * Deterministic offline symptom/leaf-color heuristic.
 *
 * This is intentionally NOT a trained model: it scores simple, explainable
 * image features (yellowing, brown/dark lesion coverage, red/orange stress,
 * overall brightness) plus any farmer-reported symptom text, then maps the
 * dominant pattern to the crop's closest known class. Every result is
 * reported as `uncertain` screening guidance so it can never masquerade as
 * a laboratory diagnosis.
 */

export type LeafColorMetrics = {
  /** Fraction of sampled pixels classified as vivid yellow (0..1). */
  yellowing: number;
  /** Fraction of sampled pixels classified as brown/dark lesion-like (0..1). */
  brownLesion: number;
  /** Fraction of sampled pixels classified as red/orange stressed tissue (0..1). */
  reddening: number;
  /** Fraction of sampled leaf-like (green/yellow/brown/red) pixels (0..1). */
  leafLikeRatio: number;
  /** Mean luminance 0..255 across sampled pixels. */
  brightness: number;
};

export type HeuristicDiseaseResult = {
  crop: SupportedCrop;
  disease: string;
  confidence: number;
  status: "uncertain";
  symptoms: string[];
  metrics: LeafColorMetrics;
  /** Human-readable, deterministic reasons derived from the metrics. */
  reasons: string[];
  lightingPoor: boolean;
};

const DISEASE_BY_PATTERN: Record<
  SupportedCrop,
  Record<string, string>
> = {
  rice: {
    yellowing: "Tungro",
    brownLesion: "Brownspot",
    reddening: "Blast",
    healthy: "Tungro",
    fallback: "Brownspot",
  },
  cotton: {
    yellowing: "Curl Virus",
    brownLesion: "Bacterial Blight",
    reddening: "Leaf Redding",
    healthy: "Healthy Leaf",
    fallback: "Leaf Variegation",
  },
  chilli: {
    yellowing: "nutritional",
    brownLesion: "cercospora",
    reddening: "mites_and_trips",
    healthy: "healthy",
    fallback: "nutritional",
  },
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Classify raw RGBA pixels into leaf-stress buckets. Pure and DOM-free so it
 * can be unit-tested in Node; callers supply pixels from a downscaled canvas.
 */
export function analyzeLeafPixels(
  pixels: ArrayLike<number>,
  channels: 3 | 4 = 4
): LeafColorMetrics {
  const step = channels;
  const pixelCount = Math.floor(pixels.length / step);
  if (pixelCount <= 0) {
    throw new Error(
      "No image pixels were available for the offline symptom analyzer."
    );
  }

  let yellowingCount = 0;
  let brownLesionCount = 0;
  let reddeningCount = 0;
  let leafLikeCount = 0;
  let brightnessTotal = 0;

  for (let i = 0; i < pixelCount * step; i += step) {
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    brightnessTotal += 0.2126 * r + 0.7152 * g + 0.0722 * b;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);

    // Vivid yellow tissue: high red+green, low blue.
    const isYellow = r > 110 && g > 100 && b < 0.72 * Math.min(r, g);
    // Brown/dark lesion-like tissue: warm, muted blue, clear channel spread.
    const isBrown =
      r > g && g > b && r >= 55 && r <= 190 && b < 0.85 * r && max - min > 18;
    // Red/orange stressed tissue: red clearly dominant.
    const isRed = r > 110 && r > 1.35 * g && r > 1.25 * b;
    // Leaf-like pixels are saturated tissue (excludes sky/soil greys).
    const isLeafLike = max - min > 28 && max > 70;

    if (isYellow) yellowingCount += 1;
    else if (isBrown) brownLesionCount += 1;
    else if (isRed) reddeningCount += 1;
    if (isLeafLike) leafLikeCount += 1;
  }

  return {
    yellowing: clamp01(yellowingCount / pixelCount),
    brownLesion: clamp01(brownLesionCount / pixelCount),
    reddening: clamp01(reddeningCount / pixelCount),
    leafLikeRatio: clamp01(leafLikeCount / pixelCount),
    brightness: brightnessTotal / pixelCount,
  };
}

/**
 * Map leaf-color metrics (+ optional symptom ids reported by the farmer) to
 * the crop's closest known class. Deterministic: same inputs always produce
 * the same output. Confidence is a screening index capped well below the
 * trained-model range to communicate uncertainty honestly.
 */
export function diagnoseFromLeafMetrics(
  crop: SupportedCrop,
  metrics: LeafColorMetrics,
  symptomIds: readonly string[] = []
): HeuristicDiseaseResult {
  const reasons: string[] = [];
  const symptoms: string[] = [];

  const scores: Array<{ pattern: string; score: number }> = [
    { pattern: "yellowing", score: metrics.yellowing },
    { pattern: "brownLesion", score: metrics.brownLesion },
    { pattern: "reddening", score: metrics.reddening },
  ];

  if (metrics.yellowing >= 0.06) {
    symptoms.push("Yellowing leaf tissue detected");
    reasons.push(
      `${Math.round(metrics.yellowing * 100)}% of sampled pixels look yellow.`
    );
  }
  if (metrics.brownLesion >= 0.06) {
    symptoms.push("Brown/dark lesion-like tissue detected");
    reasons.push(
      `${Math.round(metrics.brownLesion * 100)}% of sampled pixels look brown or lesion-like.`
    );
  }
  if (metrics.reddening >= 0.05) {
    symptoms.push("Red/orange stressed tissue detected");
    reasons.push(
      `${Math.round(metrics.reddening * 100)}% of sampled pixels look red or orange.`
    );
  }
  if (metrics.leafLikeRatio < 0.08) {
    reasons.push(
      "Very little leaf-like tissue was found; the photo may not be a clear leaf close-up."
    );
  }

  // Farmer-reported symptoms nudge (never override) the image evidence.
  const symptomBoost: Record<string, number> = {
    yellowing: 0.05,
    "brown-spots": 0.05,
    "stem-lesions": 0.04,
    "rust-like": 0.05,
    wilting: 0.03,
  };
  for (const id of symptomIds) {
    const pattern =
      id === "yellowing" || id === "wilting"
        ? "yellowing"
        : id === "rust-like"
          ? "reddening"
          : "brownLesion";
    const entry = scores.find((item) => item.pattern === pattern);
    if (entry) entry.score += symptomBoost[id] ?? 0.03;
    if (id === "brown-spots" && !symptoms.includes("Brown spots reported")) {
      symptoms.push("Brown spots reported");
    }
    if (id === "yellowing" && !symptoms.includes("Yellowing reported")) {
      symptoms.push("Yellowing reported");
    }
  }

  scores.sort((a, b) => b.score - a.score);
  const best = scores[0];
  const mapping = DISEASE_BY_PATTERN[crop];
  const lightingPoor = metrics.brightness < 35 || metrics.brightness > 225;

  let disease: string;
  let confidence: number;
  if (!best || best.score < 0.05) {
    // No strong stress signal: closest class is the crop's healthy/fallback
    // class, reported as uncertain because a heuristic cannot confirm health.
    disease =
      crop === "cotton" || crop === "chilli"
        ? mapping.healthy
        : mapping.fallback;
    confidence = 35;
    reasons.push(
      "No strong yellowing, brown-lesion, or reddening signal was detected in this photo."
    );
  } else {
    disease = mapping[best.pattern] ?? mapping.fallback;
    confidence = Math.min(
      65,
      Math.round((30 + best.score * 160) * 100) / 100
    );
  }
  if (lightingPoor) {
    confidence = Math.max(10, Math.round(confidence * 0.7 * 100) / 100);
    reasons.push(
      "Photo brightness is very low or blown out, reducing reliability."
    );
  }

  return {
    crop,
    disease,
    confidence,
    status: "uncertain",
    symptoms,
    metrics,
    reasons,
    lightingPoor,
  };
}

