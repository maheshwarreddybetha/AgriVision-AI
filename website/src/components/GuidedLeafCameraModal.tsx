import { useEffect, useId, useRef, useState } from "react";
import { getCameraGuideLabels } from "../diseaseLocalization";

type Props = {
  open: boolean;
  darkMode: boolean;
  language: string;
  onClose: () => void;
  onCapture: (file: File) => void;
  onFallbackUpload?: () => void;
};

type LightingStatus = "checking" | "good" | "dark" | "glare";

function stopStreamTracks(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export default function GuidedLeafCameraModal({
  open,
  darkMode,
  language,
  onClose,
  onCapture,
  onFallbackUpload,
}: Props) {
  const labels = getCameraGuideLabels(language);
  const titleId = useId();
  const maskId = useId();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const probeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const capturedUrlRef = useRef("");

  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraState, setCameraState] = useState<"starting" | "ready" | "error">("starting");
  const [cameraError, setCameraError] = useState("");
  const [lightingStatus, setLightingStatus] = useState<LightingStatus>("checking");
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState("");
  const [isCapturing, setIsCapturing] = useState(false);

  const clearCapturedPreview = () => {
    if (capturedUrlRef.current) {
      URL.revokeObjectURL(capturedUrlRef.current);
      capturedUrlRef.current = "";
    }
    setCapturedFile(null);
    setCapturedPreviewUrl("");
  };

  const resetCameraStatus = () => {
    setCameraState("starting");
    setCameraError("");
    setLightingStatus("checking");
  };

  useEffect(() => {
    return () => {
      if (capturedUrlRef.current) {
        URL.revokeObjectURL(capturedUrlRef.current);
        capturedUrlRef.current = "";
      }
    };
  }, []);

  useEffect(() => {
    if (!open) {
      stopStreamTracks(streamRef.current);
      streamRef.current = null;
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        stopStreamTracks(streamRef.current);
        streamRef.current = null;
        clearCapturedPreview();
        resetCameraStatus();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || capturedPreviewUrl) {
      stopStreamTracks(streamRef.current);
      streamRef.current = null;
      return;
    }

    let active = true;

    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("MediaDevices.getUserMedia is unavailable");
      }
      return navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
    };

    startCamera()
      .then((stream) => {
        if (!active) {
          stopStreamTracks(stream);
          return;
        }
        stopStreamTracks(streamRef.current);
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          void video.play().catch(() => {
            // Autoplay may resolve asynchronously once metadata arrives.
          });
        }
        setCameraError("");
        setLightingStatus("checking");
        setCameraState("ready");
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Guided leaf camera could not start:", error);
        setCameraState("error");
        setCameraError(labels.cameraUnavailable);
      });

    return () => {
      active = false;
      stopStreamTracks(streamRef.current);
      streamRef.current = null;
    };
  }, [open, facingMode, capturedPreviewUrl, labels.cameraUnavailable]);

  useEffect(() => {
    if (!open || cameraState !== "ready" || capturedPreviewUrl) return;

    const inspectLiveFrame = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
        return;
      }

      if (!probeCanvasRef.current) {
        probeCanvasRef.current = document.createElement("canvas");
        probeCanvasRef.current.width = 48;
        probeCanvasRef.current.height = 48;
      }
      const canvas = probeCanvasRef.current;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;

      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let totalBrightness = 0;
      let squaredBrightness = 0;
      const count = pixels.length / 4;
      for (let i = 0; i < pixels.length; i += 4) {
        const brightness =
          0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
        totalBrightness += brightness;
        squaredBrightness += brightness * brightness;
      }
      const mean = totalBrightness / count;
      const variance = Math.max(0, squaredBrightness / count - mean * mean);
      const stdDev = Math.sqrt(variance);

      if (mean < 45) {
        setLightingStatus("dark");
      } else if (mean > 220 || stdDev < 18) {
        setLightingStatus("glare");
      } else {
        setLightingStatus("good");
      }
    };

    const timer = window.setInterval(inspectLiveFrame, 600);
    return () => window.clearInterval(timer);
  }, [open, cameraState, capturedPreviewUrl]);

  if (!open) return null;

  const handleClose = () => {
    stopStreamTracks(streamRef.current);
    streamRef.current = null;
    clearCapturedPreview();
    resetCameraStatus();
    onClose();
  };

  const handleRetake = () => {
    resetCameraStatus();
    clearCapturedPreview();
  };

  const handleSwitchCamera = () => {
    resetCameraStatus();
    setFacingMode((current) =>
      current === "environment" ? "user" : "environment"
    );
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }

    setIsCapturing(true);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setIsCapturing(false);
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        setIsCapturing(false);
        if (!blob) return;
        const file = new File([blob], `ayvam-leaf-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        if (capturedUrlRef.current) {
          URL.revokeObjectURL(capturedUrlRef.current);
        }
        const previewUrl = URL.createObjectURL(file);
        capturedUrlRef.current = previewUrl;
        setCapturedFile(file);
        setCapturedPreviewUrl(previewUrl);
      },
      "image/jpeg",
      0.92
    );
  };

  const handleConfirmPhoto = () => {
    if (!capturedFile) return;
    const selected = capturedFile;
    stopStreamTracks(streamRef.current);
    streamRef.current = null;
    clearCapturedPreview();
    resetCameraStatus();
    onCapture(selected);
    onClose();
  };

  const lightingText =
    lightingStatus === "good"
      ? labels.lightingGood
      : lightingStatus === "dark"
        ? labels.lightingDark
        : lightingStatus === "glare"
          ? labels.lightingGlare
          : labels.lightingChecking;

  const lightingToneClass =
    lightingStatus === "good"
      ? "border-emerald-400/50 bg-emerald-950/75 text-emerald-200"
      : lightingStatus === "dark" || lightingStatus === "glare"
        ? "border-amber-400/60 bg-amber-950/80 text-amber-200"
        : "border-white/25 bg-slate-950/70 text-slate-100";

  const tipIcons = ["🎯", "📏", "☀️"] as const;

  return (
    <div
      className={`fixed inset-0 z-[2100] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-3 backdrop-blur-sm sm:p-5 ${
        darkMode ? "dark" : ""
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="my-auto w-full max-w-2xl rounded-3xl border border-white/40 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-950 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              AYVAM AI
            </p>
            <h2
              id={titleId}
              className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white sm:text-2xl"
            >
              {labels.modalTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {labels.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            aria-label={labels.close}
            onClick={handleClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            ×
          </button>
        </div>

        <div className="relative mt-4 overflow-hidden rounded-2xl bg-slate-950 aspect-[4/3] min-h-[290px] w-full">
          {capturedPreviewUrl ? (
            <img
              src={capturedPreviewUrl}
              alt={labels.modalTitle}
              className="h-full w-full object-contain bg-slate-950"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover"
              />

              {cameraState === "starting" && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/75 text-sm font-medium text-white">
                  {labels.startingCamera}
                </div>
              )}

              {cameraState === "error" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-6 text-center text-white">
                  <span className="text-3xl" aria-hidden="true">
                    📷
                  </span>
                  <p className="max-w-md text-sm leading-relaxed text-slate-200">
                    {cameraError || labels.cameraUnavailable}
                  </p>
                  {onFallbackUpload && (
                    <button
                      type="button"
                      onClick={() => {
                        handleClose();
                        onFallbackUpload();
                      }}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500"
                    >
                      {labels.uploadInstead}
                    </button>
                  )}
                </div>
              )}

              {/* Semi-transparent leaf-framing guide overlay on the live camera feed */}
              {cameraState !== "error" && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex flex-col justify-between"
                >
                  {/* Dimmed outer mask leaving the center leaf-framing window bright */}
                  <svg
                    viewBox="0 0 400 300"
                    preserveAspectRatio="none"
                    className="absolute inset-0 h-full w-full"
                  >
                    <defs>
                      <mask id={maskId}>
                        <rect width="400" height="300" fill="white" />
                        <rect
                          x="76"
                          y="38"
                          width="248"
                          height="174"
                          rx="22"
                          fill="black"
                        />
                      </mask>
                    </defs>
                    <rect
                      width="400"
                      height="300"
                      fill="rgba(2, 6, 23, 0.48)"
                      mask={`url(#${maskId})`}
                    />
                  </svg>

                  {/* Top status HUD: real-time lighting feedback */}
                  <div className="relative z-10 flex justify-center px-3 pt-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-sm ${lightingToneClass}`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          lightingStatus === "good"
                            ? "bg-emerald-400"
                            : lightingStatus === "dark" || lightingStatus === "glare"
                              ? "bg-amber-400"
                              : "bg-slate-300"
                        }`}
                      />
                      {lightingText}
                    </span>
                  </div>

                  {/* Center leaf silhouette and framing brackets */}
                  <div className="relative z-10 mx-auto my-auto flex h-[58%] w-[62%] items-center justify-center">
                    <div className="absolute inset-0 rounded-2xl border border-dashed border-emerald-300/65" />
                    <span className="absolute left-0 top-0 h-6 w-6 rounded-tl-2xl border-l-[3px] border-t-[3px] border-emerald-400" />
                    <span className="absolute right-0 top-0 h-6 w-6 rounded-tr-2xl border-r-[3px] border-t-[3px] border-emerald-400" />
                    <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-2xl border-b-[3px] border-l-[3px] border-emerald-400" />
                    <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-2xl border-b-[3px] border-r-[3px] border-emerald-400" />

                    <svg
                      viewBox="0 0 180 180"
                      className="h-[82%] w-[82%] drop-shadow-[0_2px_10px_rgba(16,185,129,0.28)]"
                      fill="none"
                    >
                      {/* Semi-transparent leaf outline guide */}
                      <path
                        d="M90 18C124 40 142 74 136 112C131 140 112 156 90 162C68 156 49 140 44 112C38 74 56 40 90 18Z"
                        fill="rgba(16, 185, 129, 0.12)"
                        stroke="rgba(110, 231, 183, 0.88)"
                        strokeWidth="2.5"
                        strokeDasharray="6 4"
                      />
                      {/* Leaf midrib and stem */}
                      <path
                        d="M90 28V170"
                        stroke="rgba(167, 243, 208, 0.78)"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      {/* Lateral veins */}
                      <path
                        d="M90 58L114 48M90 84L122 72M90 110L120 98M90 134L112 124M90 58L66 48M90 84L58 72M90 110L60 98M90 134L68 124"
                        stroke="rgba(167, 243, 208, 0.52)"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                      <circle
                        cx="90"
                        cy="92"
                        r="4"
                        fill="rgba(110, 231, 183, 0.9)"
                      />
                    </svg>
                  </div>

                  {/* Bottom HUD: localized real-time framing tips */}
                  <div className="relative z-10 px-2.5 pb-2.5">
                    <ul className="mx-auto grid max-w-xl grid-cols-1 gap-1.5 rounded-2xl border border-white/15 bg-slate-950/75 px-3 py-2 text-xs text-white backdrop-blur-sm sm:grid-cols-3">
                      {labels.tips.map((tip, index) => {
                        const highlightLighting =
                          index === 2 &&
                          (lightingStatus === "dark" || lightingStatus === "glare");
                        return (
                          <li
                            key={tip}
                            className={`flex items-center gap-1.5 leading-snug ${
                              highlightLighting
                                ? "font-semibold text-amber-300"
                                : "text-slate-100"
                            }`}
                          >
                            <span aria-hidden="true">{tipIcons[index]}</span>
                            <span>{tip}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Accessible live tips summary for screen readers / small viewports */}
        {!capturedPreviewUrl && (
          <div className="sr-only" aria-live="polite">
            {labels.tips.join(". ")}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          {capturedPreviewUrl ? (
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                ↺ {labels.retake}
              </button>
              <button
                type="button"
                onClick={handleConfirmPhoto}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500"
              >
                ✓ {labels.usePhoto}
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  disabled={cameraState === "error"}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  🔄 {labels.switchCamera}
                </button>
                {onFallbackUpload && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClose();
                      onFallbackUpload();
                    }}
                    className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    📁 {labels.uploadInstead}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleCapturePhoto}
                disabled={cameraState !== "ready" || isCapturing}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                📸 {labels.capture}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
