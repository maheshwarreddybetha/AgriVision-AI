import {
  loadAndCompile,
  loadLiteRt,
  Tensor,
  type CompiledModel,
} from "@litertjs/core";
import { buildApiUrl } from "./api";
import {
  inspectImageLighting,
  type SupportedCrop,
} from "./diseaseDiagnosis";

export type OfflineDiseaseResult = {
  crop: SupportedCrop;
  disease: string;
  confidence: number;
  probabilities: Record<string, number>;
  model: string;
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

const MODEL_BASE = "/models/";
const WASM_BASE = "/litert-wasm/";
const LOG_QUEUE_KEY = "ayvam-offline-diagnosis-queue";
const MAX_QUEUED_LOGS = 100;
const loadedModels = new Map<string, Promise<CompiledModel>>();
let manifestPromise: Promise<ModelManifest> | undefined;
let runtimePromise: Promise<void> | undefined;
let syncInProgress = false;

function isSupportedCrop(crop: string): crop is SupportedCrop {
  return crop === "rice" || crop === "cotton" || crop === "chilli";
}

async function prepareRuntime() {
  runtimePromise ??= (async () => {
    await loadLiteRt(WASM_BASE);
  })();
  await runtimePromise;
}

async function getManifest() {
  manifestPromise ??= fetch(`${MODEL_BASE}manifest.json`, {
    cache: "force-cache",
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error("On-device crop models are not installed.");
    }
    const manifest = (await response.json()) as ModelManifest;
    if (!Array.isArray(manifest.models) || manifest.models.length !== 3) {
      throw new Error("On-device crop model manifest is invalid.");
    }
    return manifest;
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

export async function runOfflineDiseaseInference(
  crop: string,
  file: Blob
): Promise<OfflineDiseaseResult> {
  if (!isSupportedCrop(crop)) {
    throw new Error("Offline image screening supports Rice, Cotton, and Chilli.");
  }
  const lightingPoor = await inspectImageLighting(file);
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
    const classNames = (await classResponse.json()) as unknown;
    if (
      !Array.isArray(classNames) ||
      classNames.length !== values.length ||
      !classNames.every((name) => typeof name === "string")
    ) {
      throw new Error("On-device crop model output does not match its labels.");
    }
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
      disease: classNames[predictedIndex],
      confidence: Math.round(values[predictedIndex] * 10000) / 100,
      probabilities: Object.fromEntries(
        classNames.map((name, index) => [
          name,
          Math.round(values[index] * 10000) / 100,
        ])
      ),
      model: "On-Device AI Engine (Offline)",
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
      const response = await fetch(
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
