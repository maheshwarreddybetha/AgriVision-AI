import { useEffect, useRef, useState } from "react";
import {
  addOfflineSpeechErrorListener,
  addOfflineSpeechRecognitionEndedListener,
  addOfflineSpeechResultListener,
  getOfflineSpeechStatus,
  isAndroidOfflineSpeechAvailable,
  startOfflineRecognition,
  stopOfflineRecognition,
} from "../offlineSpeech";

type Props = {
  open: boolean;
  darkMode: boolean;
  language: string;
  onClose: () => void;
  onUseSymptoms: (transcript: string) => void;
};

type SpeechResultEvent = Event & {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0?: {
      transcript: string;
      confidence: number;
    };
  }>;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const languageNames: Record<string, string> = {
  "en-IN": "English (India)",
  "te-IN": "తెలుగు",
  "hi-IN": "हिन्दी",
  "ta-IN": "தமிழ்",
  "kn-IN": "ಕನ್ನಡ",
  "ml-IN": "മലയാളം",
  "mr-IN": "मराठी",
  "bn-IN": "বাংলা",
  "gu-IN": "ગુજરાતી",
  "pa-IN": "ਪੰਜਾਬੀ",
  "or-IN": "ଓଡ଼ିଆ",
  "as-IN": "অসমীয়া",
  "ur-IN": "اردو",
  "ne-IN": "नेपाली",
};

function languageDisplayName(locale: string): string {
  if (languageNames[locale]) return languageNames[locale];
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(locale) || locale;
  } catch {
    return locale;
  }
}

export default function VoiceDiagnosisModal({
  open,
  darkMode,
  language,
  onClose,
  onUseSymptoms,
}: Props) {
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [speechError, setSpeechError] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState(language);
  const [offlineSpeechStatus, setOfflineSpeechStatus] = useState<{
    recognitionAvailable: boolean;
    textToSpeechAvailable: boolean;
  } | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    if (isAndroidOfflineSpeechAvailable()) {
      void getOfflineSpeechStatus(selectedLanguage).then((status) => {
        if (active && status) {
          setOfflineSpeechStatus(status);
        }
      }).catch((error: unknown) => {
        console.error("Could not check Android offline speech:", error);
        if (active) {
          setSpeechError("Offline speech capability could not be checked.");
        }
      });
    }
    return () => {
      active = false;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      if (isAndroidOfflineSpeechAvailable()) {
        void stopOfflineRecognition().catch((error: unknown) => {
          console.error("Could not stop Android offline speech:", error);
        });
      }
    };
  }, [open, selectedLanguage]);

  useEffect(() => {
    if (!open || !isAndroidOfflineSpeechAvailable()) return;
    let active = true;
    let resultListener: { remove: () => Promise<void> } | null = null;
    let errorListener: { remove: () => Promise<void> } | null = null;
    let endedListener: { remove: () => Promise<void> } | null = null;

    void Promise.all([
      addOfflineSpeechResultListener((event) => {
        if (!active || !event.transcript.trim()) return;
        if (event.isFinal) {
          setTranscript((current) =>
            [current.trim(), event.transcript.trim()].filter(Boolean).join(" ")
          );
          setInterimTranscript("");
        } else {
          setInterimTranscript(event.transcript);
        }
      }),
      addOfflineSpeechErrorListener((event) => {
        if (!active) return;
        setSpeechError(event.message);
        setIsRecording(false);
        setInterimTranscript("");
      }),
      addOfflineSpeechRecognitionEndedListener(() => {
        if (!active) return;
        setIsRecording(false);
        setInterimTranscript("");
      }),
    ]).then(([result, error, ended]) => {
      if (!active) {
        void result.remove();
        void error.remove();
        void ended.remove();
        return;
      }
      resultListener = result;
      errorListener = error;
      endedListener = ended;
    }).catch((error: unknown) => {
      console.error("Could not subscribe to Android offline speech:", error);
      if (active) {
        setSpeechError("Offline speech events could not be initialized.");
      }
    });

    return () => {
      active = false;
      if (resultListener) void resultListener.remove();
      if (errorListener) void errorListener.remove();
      if (endedListener) void endedListener.remove();
    };
  }, [open]);

  if (!open) return null;

  const toggleRecording = async () => {
    setSpeechError("");
    if (isAndroidOfflineSpeechAvailable()) {
      if (isRecording) {
        try {
          await stopOfflineRecognition();
          setIsRecording(false);
        } catch (error) {
          console.error("Could not stop Android offline speech:", error);
          setSpeechError("Offline speech could not be stopped.");
        }
        return;
      }
      if (!offlineSpeechStatus?.recognitionAvailable) {
        setSpeechError(
          "Android on-device speech recognition is unavailable. Install an offline speech pack in Android settings, or type your symptoms."
        );
        return;
      }
      try {
        await startOfflineRecognition(selectedLanguage);
        setIsRecording(true);
      } catch (error) {
        console.error("Could not start Android offline speech:", error);
        setSpeechError(
          error instanceof Error
            ? error.message
            : "Offline speech could not start. Type your symptoms instead."
        );
      }
      return;
    }

    const speechWindow = window as SpeechRecognitionWindow;
    const Recognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setSpeechError(
        "Voice recognition is not available in this browser. Type your symptoms below instead."
      );
      return;
    }

    if (isRecording) {
      recognitionRef.current?.stop();
      return;
    }

    const recognition = new Recognition();
    recognition.lang = selectedLanguage;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result?.[0]?.transcript || "";
        if (!text.trim()) continue;
        if (result?.isFinal) finalText += text;
        else interimText += text;
      }
      if (finalText) {
        setTranscript((current) =>
          [current.trim(), finalText.trim()].filter(Boolean).join(" ")
        );
      }
      setInterimTranscript(interimText);
    };
    recognition.onerror = (event) => {
      const error = event.error || "recognition-error";
      setSpeechError(
        error === "not-allowed"
          ? "Microphone permission was denied. Allow microphone access or type symptoms instead."
          : `Voice capture stopped (${error}). You can continue by typing symptoms.`
      );
      setIsRecording(false);
    };
    recognition.onend = () => {
      setIsRecording(false);
      setInterimTranscript("");
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsRecording(true);
    } catch (error) {
      console.error("Could not start voice diagnosis:", error);
      setSpeechError("Voice capture could not start. Type symptoms instead.");
    }
  };

  const handleClose = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    if (isAndroidOfflineSpeechAvailable()) {
      void stopOfflineRecognition().catch((error: unknown) => {
        console.error("Could not stop Android offline speech:", error);
      });
    }
    setIsRecording(false);
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-[2100] flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm ${
        darkMode ? "dark" : ""
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="voice-diagnosis-title"
        className="my-auto w-full max-w-xl rounded-3xl border border-white/50 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-950 sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Voice-guided crop screening
            </p>
            <h2
              id="voice-diagnosis-title"
              className="mt-1 text-2xl font-bold text-slate-900 dark:text-white"
            >
              Describe the symptoms
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Describe symptoms by voice to improve accuracy, or type what you
              see. Symptom matching is advisory and does not replace field
              inspection.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close voice diagnosis"
            onClick={handleClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            ×
          </button>
        </div>

        <label
          htmlFor="voice-diagnosis-language"
          className="mb-2 mt-6 block text-sm font-semibold text-slate-800 dark:text-slate-100"
        >
          Recognition language
        </label>
        <select
          id="voice-diagnosis-language"
          value={selectedLanguage}
          onChange={(event) => {
            const recognition = recognitionRef.current;
            if (recognition) {
              recognition.stop();
              recognitionRef.current = null;
              setIsRecording(false);
            }
            setSelectedLanguage(event.target.value as Props["language"]);
          }}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          {Object.entries(languageNames).map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={toggleRecording}
          aria-pressed={isRecording}
          className={`mt-5 flex min-h-28 w-full items-center justify-center gap-4 rounded-2xl border px-5 py-4 transition ${
            isRecording
              ? "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              : "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100 dark:hover:bg-emerald-950/60"
          }`}
        >
          <span
            className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-2xl ${
              isRecording
                ? "animate-pulse bg-rose-600 text-white"
                : "bg-emerald-700 text-white"
            }`}
          >
            {isRecording ? "■" : "🎙️"}
          </span>
          <span className="text-left">
            <span className="block font-bold">
              {isRecording
                ? "Listening…"
                : `Speak in ${languageDisplayName(selectedLanguage)}`}
            </span>
            <span className="mt-1 block text-xs opacity-75">
              {isRecording
                ? "Tap to stop. Interim words appear below."
                : "Allow microphone access when asked."}
            </span>
          </span>
          {isRecording && (
            <span
              aria-hidden="true"
              className="ml-auto flex h-10 items-center gap-1"
            >
              {Array.from({ length: 7 }, (_, index) => (
                <span
                  key={index}
                  className="w-1.5 animate-pulse rounded-full bg-current"
                  style={{
                    height: `${10 + ((index * 13) % 25)}px`,
                    animationDelay: `${index * 90}ms`,
                  }}
                />
              ))}
            </span>
          )}
        </button>

        <label
          htmlFor="voice-diagnosis-transcript"
          className="mb-2 mt-5 block text-sm font-semibold text-slate-800 dark:text-slate-100"
        >
          Symptoms / transcript
        </label>
        <textarea
          id="voice-diagnosis-transcript"
          rows={4}
          value={[transcript, interimTranscript].filter(Boolean).join(" ")}
          onChange={(event) => {
            setTranscript(event.target.value);
            setInterimTranscript("");
          }}
          placeholder="For example: leaves are turning yellow and have brown spots…"
          className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-emerald-950"
        />
        {speechError && (
          <p
            role="alert"
            className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
          >
            {speechError}
          </p>
        )}
        {isAndroidOfflineSpeechAvailable() && offlineSpeechStatus && (
          <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
            On-device recognition:{" "}
            {offlineSpeechStatus.recognitionAvailable
              ? "available"
              : "install an Android offline speech pack"}
            {" · "}
            Offline voice playback:{" "}
            {offlineSpeechStatus.textToSpeechAvailable
              ? "available"
              : `install a ${languageDisplayName(selectedLanguage)} Android TTS voice`}
          </p>
        )}
        {!isAndroidOfflineSpeechAvailable() && !navigator.onLine && (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
            Browser speech recognition may require an internet connection.
            Manual symptom entry is available offline.
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!transcript.trim()}
            onClick={() => {
              recognitionRef.current?.stop();
              onUseSymptoms(transcript.trim());
              handleClose();
            }}
            className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Use symptoms
          </button>
        </div>
      </section>
    </div>
  );
}
