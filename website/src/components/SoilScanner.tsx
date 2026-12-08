import { useEffect, useRef, useState } from "react";
import {
  LOW_OCR_CONFIDENCE,
  scanSoilCardImage,
  type SoilOcrConfidence,
} from "../services/soilOcrService";
import type {
  SoilCardProfile,
  SoilMetricKey,
  SoilTestValues,
} from "../fertilizerCalculator";

type Props = {
  farmName: string;
  initialValues?: Partial<SoilCardProfile>;
  onSave: (profile: SoilCardProfile) => void;
};

const FIELD_CONFIG: Array<{
  key: SoilMetricKey;
  label: string;
  unit: string;
  required: boolean;
  maximum: number;
}> = [
  { key: "nitrogen", label: "Available Nitrogen (N)", unit: "kg/ha", required: true, maximum: 10000 },
  { key: "phosphorus", label: "Available Phosphorus (P)", unit: "kg/ha", required: true, maximum: 10000 },
  { key: "potassium", label: "Available Potassium (K)", unit: "kg/ha", required: true, maximum: 10000 },
  { key: "pH", label: "Soil pH", unit: "pH", required: true, maximum: 14 },
  { key: "organicCarbon", label: "Organic Carbon (OC)", unit: "%", required: true, maximum: 100 },
  { key: "availableZincMgKg", label: "Available Zinc (optional)", unit: "mg/kg", required: false, maximum: 1000 },
  { key: "gypsumRequirementKgHa", label: "Gypsum Requirement (optional)", unit: "kg/ha", required: false, maximum: 100000 },
];

function initialValues(values?: Partial<SoilCardProfile>): SoilTestValues {
  return {
    nitrogen: values?.nitrogen ?? null,
    phosphorus: values?.phosphorus ?? null,
    potassium: values?.potassium ?? null,
    pH: values?.pH ?? null,
    organicCarbon: values?.organicCarbon ?? null,
    availableZincMgKg: values?.availableZincMgKg ?? null,
    gypsumRequirementKgHa: values?.gypsumRequirementKgHa ?? null,
  };
}

export default function SoilScanner({
  farmName,
  initialValues: savedValues,
  onSave,
}: Props) {
  const [values, setValues] = useState(() => initialValues(savedValues));
  const [fieldConfidence, setFieldConfidence] = useState<SoilOcrConfidence>(
    savedValues?.ocrConfidence || {}
  );
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef("");

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    []
  );

  const selectImage = (selectedFile: File | null) => {
    setError("");
    setSavedMessage("");
    setOcrText("");
    setFile(null);
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = "";
      setPreviewUrl("");
    }
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith("image/")) {
      setError("Choose an image file of your Soil Health Card.");
      return;
    }
    if (selectedFile.size > 20 * 1024 * 1024) {
      setError("Choose an image smaller than 20 MB.");
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    previewRef.current = url;
    setPreviewUrl(url);
    setFile(selectedFile);
  };

  const runOcr = async () => {
    if (!file) {
      setError("Take a photo or choose a Soil Health Card image first.");
      return;
    }
    setBusy(true);
    setError("");
    setSavedMessage("");
    setProgress(0);
    setStatus("Starting OCR");
    try {
      const result = await scanSoilCardImage(file, (update) => {
        setStatus(update.status);
        setProgress(Math.round(update.progress * 100));
      });
      setValues(result.values);
      setFieldConfidence(result.fieldConfidence);
      setOcrText(result.text);
      setStatus("Scan complete");
    } catch (scanError) {
      console.error("Soil Health Card OCR failed:", scanError);
      setError(
        scanError instanceof Error
          ? scanError.message
          : "Could not read the Soil Health Card. Enter the values manually."
      );
      setStatus("");
    } finally {
      setBusy(false);
    }
  };

  const updateValue = (key: SoilMetricKey, rawValue: string) => {
    setSavedMessage("");
    const value = rawValue === "" ? null : Number(rawValue);
    setValues((current) => ({
      ...current,
      [key]: value !== null && Number.isFinite(value) ? value : null,
    }));
    setFieldConfidence((current) => ({ ...current, [key]: null }));
  };

  const saveProfile = () => {
    const missing = FIELD_CONFIG.filter(
      (field) => field.required && values[field.key] === null
    );
    if (missing.length) {
      setError(`Enter or verify the required values: ${missing.map((field) => field.label).join(", ")}.`);
      return;
    }
    const invalid = FIELD_CONFIG.find((field) => {
      const value = values[field.key];
      return value !== null && (value < 0 || value > field.maximum);
    });
    if (invalid) {
      setError(`${invalid.label} must be between 0 and ${invalid.maximum}.`);
      return;
    }
    setError("");
    onSave({
      ...values,
      scannedAt: new Date().toISOString(),
      ocrConfidence: fieldConfidence,
    });
    setSavedMessage(`Soil values saved to ${farmName}.`);
  };

  return (
    <section className="mt-5 rounded-2xl border border-sky-200 bg-sky-50/70 p-5 dark:border-sky-900 dark:bg-sky-950/20">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-sky-800 dark:text-sky-200">
            Soil Health Card
          </p>
          <h3 className="mt-1 text-lg font-bold">Scan or enter soil test values</h3>
          <p className="mt-1 text-sm opacity-75">
            Values are saved to {farmName}. Review every OCR result against the printed card.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-xl border border-sky-700 px-4 py-2 text-sm font-semibold text-sky-900 dark:text-sky-100"
            onClick={() => fileInputRef.current?.click()}
          >
            Use camera / choose photo
          </button>
          <button
            type="button"
            disabled={!file || busy}
            className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => void runOcr()}
          >
            {busy ? "Reading card…" : "Scan Soil Card"}
          </button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label="Take or choose a Soil Health Card photo"
        onChange={(event) => selectImage(event.target.files?.[0] || null)}
      />

      {previewUrl && (
        <img
          src={previewUrl}
          alt="Selected Soil Health Card"
          className="mt-4 max-h-72 w-full rounded-xl border border-sky-200 bg-white object-contain dark:border-sky-800"
        />
      )}

      {busy && (
        <div className="mt-3" role="status" aria-live="polite">
          <p className="text-sm">{status} · {progress}%</p>
          <progress className="mt-1 w-full" max={100} value={progress} />
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FIELD_CONFIG.map((field) => {
          const confidence = fieldConfidence[field.key];
          const lowConfidence =
            confidence !== null &&
            confidence !== undefined &&
            confidence < LOW_OCR_CONFIDENCE;
          return (
            <label key={field.key} className="text-sm font-semibold">
              {field.label} {field.required ? "*" : ""}
              <span className="ml-1 text-xs font-normal opacity-70">
                ({field.unit})
              </span>
              <input
                type="number"
                min="0"
                step="any"
                max={field.maximum}
                value={values[field.key] ?? ""}
                onChange={(event) => updateValue(field.key, event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <span
                className={`mt-1 block text-xs font-normal ${
                  lowConfidence
                    ? "text-amber-800 dark:text-amber-200"
                    : "opacity-70"
                }`}
              >
                {confidence === null || confidence === undefined
                  ? values[field.key] === null
                    ? "Not detected; enter manually."
                    : "Manual entry or correction."
                  : `OCR confidence ${confidence}%${lowConfidence ? " — verify or correct this value." : " — please verify."}`}
              </span>
            </label>
          );
        })}
      </div>

      {ocrText && (
        <details className="mt-4 rounded-lg border border-sky-200 p-3 text-xs dark:border-sky-800">
          <summary className="cursor-pointer font-semibold">Review recognized card text</summary>
          <pre className="mt-2 whitespace-pre-wrap">{ocrText}</pre>
        </details>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-100">
          {error}
        </p>
      )}
      {savedMessage && (
        <p role="status" className="mt-3 rounded-lg bg-emerald-100 p-3 text-sm text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">
          {savedMessage}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs opacity-70">
          Zinc sulphate and gypsum are only calculated when the card contains their required test values.
        </p>
        <button
          type="button"
          onClick={saveProfile}
          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"
        >
          Save to active soil profile
        </button>
      </div>
    </section>
  );
}
