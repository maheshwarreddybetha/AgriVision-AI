import {
  loadAndCompile,
  loadLiteRt,
  Tensor,
  type CompiledModel,
} from "@litertjs/core";
import { apiFetch, buildApiUrl } from "./api";
import {
  inspectImageLighting,
  parseCropSymptoms,
  resolveDiseaseClassNames,
  type SupportedCrop,
} from "./diseaseDiagnosis";
import {
  analyzeLeafPixels,
  diagnoseFromLeafMetrics,
} from "./diseaseHeuristic";

export type OfflineDiseaseResult = {
  crop: SupportedCrop;
  disease: string;
  diseaseName: string;
  confidence: number;
  probabilities: Record<string, number>;
  model: string;
  diagnosisSource: "litert" | "heuristic";
  /** Exact reason a fallback engine was used (empty for direct LiteRT hits). */
  fallbackReason?: string;
  /** Human-readable reasons when the heuristic analyzer produced the result. */
  heuristicReasons?: string[];
  lightingPoor: boolean;
};

export type OfflineDiagnosisLog = {
  id: string;
  crop: SupportedCrop;
  disease: string;
  confidence: number;
  symptoms: string[];
  diagnosedAt: string;
  model: string;
};

type ModelManifest = {
  imageSize: [number, number];
  models: Array<{
    crop: SupportedCrop;
    model: string;
    classes: string;
    inputShape: number[];
    inputDtype: string;
  }>;
};

/**
 * Resolve bundled assets relative to the app origin (not a hard-coded "/")
 * so the same build works on Vite (`localhost:5173`) and inside Capacitor
 * Android (`https://localhost`), including non-root deployments.
 */
function resolveAssetBase(pathname: string): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
  return `${base}${pathname.replace(/^\//, "")}`;
}

const MODEL_BASE = resolveAssetBase("/models/");
const WASM_BASE = resolveAssetBase("/litert-wasm/");
const LOG_QUEUE_KEY = "ayvam-offline-diagnosis-queue";
const MAX_QUEUED_LOGS = 100;
const loadedModels = new Map<string, Promise<CompiledModel>>();
let manifestPromise: Promise<ModelManifest> | undefined;
let runtimePromise: Promise<void> | undefined;
let syncInProgress = false;

function isSupportedCrop(crop: string): crop is SupportedCrop {
  return crop === "rice" || crop === "cotton" || crop === "chilli";
}

/** Turn any unknown thrown value into a short, actionable reason string. */
export function describeLiteRtError(error: unknown): string {
  const raw =
    error instanceof Error ? error.message : String(error ?? "");
  if (/manifest|models are not installed/i.test(raw)) {
    return `missing LiteRT model manifest at ${MODEL_BASE}manifest.json (${raw})`;
  }
  if (/wasm|loadLiteRt|ModuleFactory/i.test(raw)) {
    return `LiteRT WASM runtime failed to load from ${WASM_BASE} (${raw})`;
  }
  if (/labels|class/i.test(raw)) {
    return `LiteRT class labels unavailable (${raw})`;
  }
  if (/fetch|network|404|failed to load/i.test(raw)) {
    return `LiteRT model asset could not be downloaded (${raw})`;
  }
  return raw || "LiteRT inference failed";
}

async function prepareRuntime() {
  runtimePromise ??= (async () => {
    await loadLiteRt(WASM_BASE);
  })();
  // Never cache a rejected runtime: a transient WASM/network failure must
  // not poison every later scan in the same session.
  runtimePromise.catch(() => {
    runtimePromise = undefined;
  });
  await runtimePromise;
}

async function getManifest(): Promise<ModelManifest> {
  manifestPromise ??= fetch(`${MODEL_BASE}manifest.json`, {
    cache: "force-cache",
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error(
        `On-device crop model manifest not found (HTTP ${response.status} at ${MODEL_BASE}manifest.json).`
      );
    }
    const manifest = (await response.json()) as ModelManifest;
    if (!Array.isArray(manifest.models) || manifest.models.length !== 3) {
      throw new Error(
        "On-device crop model manifest is invalid (expected rice, cotton and chilli models)."
      );
    }
    return manifest;
  });
  manifestPromise.catch(() => {
    manifestPromise = undefined;
  });
  return manifestPromise;
}

async function getModel(crop: SupportedCrop) {
  const manifest = await getManifest();
  const config = manifest.models.find((model) => model.crop === crop);
  if (
    !config ||
    config.inputDtype !== "float32" ||
    config.inputShape.slice(-1)[0] !== 3 ||
    config.inputShape.length < 3
  ) {
    throw new Error(`The on-device ${crop} model is not configured.`);
  }
  await prepareRuntime();
  let modelPromise = loadedModels.get(crop);
  if (!modelPromise) {
    modelPromise = loadAndCompile(`${MODEL_BASE}${config.model}`, {
      accelerator: "wasm",
      cpuOptions: { numThreads: 2 },
    });
    loadedModels.set(crop, modelPromise);
    modelPromise.catch(() => loadedModels.delete(crop));
  }
  return { model: await modelPromise, config, manifest };
}

async function imageToCanvas(file: Blob, width: number, height: number) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Unable to process the selected crop image.");
    context.drawImage(image, 0, 0, width, height);
    return { canvas, context };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Decode the photo on a small canvas and run the deterministic heuristic. */
export async function runHeuristicDiseaseInference(
  crop: SupportedCrop,
  file: Blob,
  symptomText = ""
): Promise<OfflineDiseaseResult & { heuristicReasons: string[] }> {
  const lightingPoor = await inspectImageLighting(file).catch(() => false);
  const { canvas, context } = await imageToCanvas(file, 96, 96);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const metrics = analyzeLeafPixels(pixels, 4);
  const parsed = parseCropSymptoms(symptomText, crop);
  const heuristic = diagnoseFromLeafMetrics(crop, metrics, parsed.matchedSymptoms);
  return {
    crop,
    disease: heuristic.disease,
    diseaseName: heuristic.disease,
    confidence: heuristic.confidence,
    probabilities: { [heuristic.disease]: heuristic.confidence },
    model: "Offline Symptom & Leaf Analyzer",
    diagnosisSource: "heuristic",
    lightingPoor: lightingPoor || heuristic.lightingPoor,
    heuristicReasons: heuristic.reasons,
  };
}

export async function runOfflineDiseaseInference(
  crop: string,
  file: Blob,
  language: string,
  symptomText = ""
): Promise<OfflineDiseaseResult> {
  if (!isSupportedCrop(crop)) {
    throw new Error("Offline image screening supports Rice, Cotton, and Chilli.");
  }
  try {
    return await runLiteRtDiseaseInference(crop, file, language);
  } catch (liteRtError) {
    // LiteRT (missing .tflite/WASM, bad output, decode failure, ...) must
    // never surface as a dead-end "Unable to analyze" — fall back locally.
    const fallbackReason = describeLiteRtError(liteRtError);
    console.warn(
      `LiteRT unavailable for ${crop}; using offline symptom & leaf analyzer. Reason: ${fallbackReason}`
    );
    const heuristicResult = await runHeuristicDiseaseInference(
      crop,
      file,
      symptomText
    );
    return { ...heuristicResult, fallbackReason };
  }
}

async function runLiteRtDiseaseInference(
  crop: SupportedCrop,
  file: Blob,
  language: string
): Promise<OfflineDiseaseResult> {
  const lightingPoor = await inspectImageLighting(file).catch(() => false);
  const { model, config } = await getModel(crop);
  const [height, width] = config.inputShape.slice(-3, -1);
  if (!height || !width) {
    throw new Error(`The on-device ${crop} model has an invalid image shape.`);
  }
  const { canvas, context } = await imageToCanvas(
    file,
    width,
    height
  );
  const pixelData = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  ).data;
  const rgb = new Float32Array(canvas.width * canvas.height * 3);
  for (
    let sourceIndex = 0, targetIndex = 0;
    sourceIndex < pixelData.length;
    sourceIndex += 4
  ) {
    rgb[targetIndex++] = pixelData[sourceIndex];
    rgb[targetIndex++] = pixelData[sourceIndex + 1];
    rgb[targetIndex++] = pixelData[sourceIndex + 2];
  }
  const input = new Tensor(
    rgb,
    [1, canvas.height, canvas.width, 3],
    "float32"
  );
  let outputs: Tensor[] | null = null;
  try {
    outputs = await model.run(input);
    const outputTensor = outputs[0];
    if (!outputTensor) {
      throw new Error("On-device model returned no prediction.");
    }
    const values = Array.from(await outputTensor.data()) as number[];
    const classResponse = await fetch(
      `${MODEL_BASE}${config.classes}`,
      { cache: "force-cache" }
    );
    if (!classResponse.ok) {
      throw new Error("On-device crop disease labels are not installed.");
    }
    const classNames = resolveDiseaseClassNames(
      await classResponse.json(),
      language,
      values.length
    );
    if (values.some((value) => !Number.isFinite(value))) {
      throw new Error("On-device model returned invalid prediction values.");
    }
    const predictedIndex = values.reduce(
      (bestIndex, value, index) =>
        value > values[bestIndex] ? index : bestIndex,
      0
    );
    return {
      crop,
      disease: classNames.classes[predictedIndex],
      diseaseName: classNames.localized[predictedIndex],
      confidence: Math.round(values[predictedIndex] * 10000) / 100,
      probabilities: Object.fromEntries(
        classNames.classes.map((name, index) => [
          name,
          Math.round(values[index] * 10000) / 100,
        ])
      ),
      model: "Offline LiteRT Engine",
      diagnosisSource: "litert",
      lightingPoor,
    };
  } finally {
    input.delete();
    outputs?.forEach((tensor) => tensor.delete());
    context.clearRect(0, 0, canvas.width, canvas.height);
  }
}

function readQueue() {
  try {
    const saved = localStorage.getItem(LOG_QUEUE_KEY);
    if (!saved) return [] as OfflineDiagnosisLog[];
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [] as OfflineDiagnosisLog[];
    return parsed.filter(
      (entry): entry is OfflineDiagnosisLog =>
        Boolean(
          entry &&
            typeof entry.id === "string" &&
            isSupportedCrop(entry.crop) &&
            typeof entry.disease === "string" &&
            Number.isFinite(entry.confidence) &&
            Array.isArray(entry.symptoms) &&
            typeof entry.diagnosedAt === "string" &&
            typeof entry.model === "string"
        )
    );
  } catch (error) {
    console.error("Could not read the offline diagnosis queue.", error);
    return [] as OfflineDiagnosisLog[];
  }
}

function writeQueue(queue: OfflineDiagnosisLog[]) {
  try {
    localStorage.setItem(
      LOG_QUEUE_KEY,
      JSON.stringify(queue.slice(-MAX_QUEUED_LOGS))
    );
  } catch (error) {
    console.error("Could not save an offline diagnosis log.", error);
    throw new Error(
      "Device storage is full; this diagnosis could not be queued.",
      { cause: error }
    );
  }
}

export function queueOfflineDiagnosis(
  record: Omit<OfflineDiagnosisLog, "id" | "diagnosedAt">
) {
  const queue = readQueue();
  const entry: OfflineDiagnosisLog = {
    ...record,
    id: crypto.randomUUID(),
    diagnosedAt: new Date().toISOString(),
  };
  queue.push(entry);
  writeQueue(queue);
  return entry;
}

export function getQueuedOfflineDiagnosisCount() {
  return readQueue().length;
}

export async function syncOfflineDiagnosisLogs() {
  if (syncInProgress || !navigator.onLine) return 0;
  const queue = readQueue();
  if (queue.length === 0) return 0;

  syncInProgress = true;
  try {
    let syncedCount = 0;
    for (let offset = 0; offset < queue.length; offset += 50) {
      const batch = queue.slice(offset, offset + 50);
      const response = await apiFetch(
        buildApiUrl("/api/disease/sync-offline-log"),
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ logs: batch }),
        }
      );
      if (response.status === 401) return syncedCount;
      const data = await response.json();
      if (!response.ok || !data.success || !Array.isArray(data.syncedIds)) {
        throw new Error(
          data.message || "Unable to synchronize offline disease logs."
        );
      }
      const syncedIds = new Set(data.syncedIds as string[]);
      const remaining = readQueue().filter(
        (entry) => !syncedIds.has(entry.id)
      );
      writeQueue(remaining);
      syncedCount += syncedIds.size;
    }
    return syncedCount;
  } catch (error) {
    console.error("Offline diagnosis log sync failed.", error);
    return 0;
  } finally {
    syncInProgress = false;
  }
}
