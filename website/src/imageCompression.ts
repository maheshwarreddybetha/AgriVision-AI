/**
 * Client-side leaf-photo compression for Crop Disease Detection.
 *
 * Mobile camera photos are routinely 4-12 MB and 3000-4000px wide. Sending
 * them raw to the backend (Render free tier) risks hitting payload/timeout
 * limits and wastes metered data. We downscale on a <canvas> to at most
 * 1024px on either side and re-encode as JPEG quality 0.8 — plenty of detail
 * for both the server ML/vision models and the on-device heuristic — before
 * anything leaves the phone.
 *
 * The pure sizing helper (`computeCompressedSize`) is DOM-free so it can be
 * unit-tested in Node; the canvas work (`compressLeafImage`) degrades
 * gracefully to the original file whenever decoding/encoding is unavailable
 * (e.g. an exotic format the browser cannot decode), so compression can
 * never turn a usable photo into a failure.
 */

export type CompressionOptions = {
  /** Maximum width AND height in pixels. */
  maxDimension?: number;
  /** JPEG quality 0..1 used when re-encoding. */
  quality?: number;
};

export const LEAF_IMAGE_MAX_DIMENSION = 1024;
export const LEAF_IMAGE_JPEG_QUALITY = 0.8;

/** Generous ceiling used at selection time: anything larger is not a photo
 *  this flow can plausibly compress (kept well above the 10 MB server cap). */
export const MAX_SELECTABLE_IMAGE_BYTES = 25 * 1024 * 1024;

/**
 * Compute the downscaled dimensions that fit `width` x `height` inside a
 * `maxDimension` square, preserving aspect ratio. Never upscales.
 */
export function computeCompressedSize(
  width: number,
  height: number,
  maxDimension: number = LEAF_IMAGE_MAX_DIMENSION,
): { width: number; height: number; scaled: boolean } {
  const safeWidth = Number.isFinite(width) && width > 0 ? Math.round(width) : 0;
  const safeHeight =
    Number.isFinite(height) && height > 0 ? Math.round(height) : 0;
  const safeMax =
    Number.isFinite(maxDimension) && maxDimension > 0
      ? Math.round(maxDimension)
      : LEAF_IMAGE_MAX_DIMENSION;

  if (safeWidth <= 0 || safeHeight <= 0) {
    return { width: safeWidth, height: safeHeight, scaled: false };
  }

  const longest = Math.max(safeWidth, safeHeight);
  if (longest <= safeMax) {
    return { width: safeWidth, height: safeHeight, scaled: false };
  }

  const scale = safeMax / longest;
  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
    scaled: true,
  };
}

/** True when the image exceeds the size ceiling and should be re-encoded. */
export function shouldCompressImage(
  width: number,
  height: number,
  maxDimension: number = LEAF_IMAGE_MAX_DIMENSION,
): boolean {
  return computeCompressedSize(width, height, maxDimension).scaled;
}

async function decodeImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Resize/re-encode a leaf photo on a canvas (max 1024px, JPEG 0.8).
 * Returns the original file unchanged when no scaling is needed or when
 * the browser cannot decode/re-encode it — callers can always proceed.
 */
export async function compressLeafImage(
  file: Blob,
  options: CompressionOptions = {},
): Promise<File> {
  const maxDimension = options.maxDimension ?? LEAF_IMAGE_MAX_DIMENSION;
  const quality = options.quality ?? LEAF_IMAGE_JPEG_QUALITY;

  const originalName =
    file instanceof File ? file.name : "ayvam-leaf.jpg";

  try {
    const image = await decodeImage(file);
    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    const target = computeCompressedSize(
      naturalWidth,
      naturalHeight,
      maxDimension,
    );

    // Already small enough: keep the original bytes (also preserves PNG
    // screenshots etc. exactly as the user picked them).
    if (!target.scaled) {
      return file instanceof File
        ? file
        : new File([file], originalName, {
            type: file.type || "image/jpeg",
            lastModified: Date.now(),
          });
    }

    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext("2d");
    if (!context) return file instanceof File ? file : new File([file], originalName, { type: file.type || "image/jpeg" });

    // White matte so transparent PNGs do not turn black as JPEG.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, target.width, target.height);

    const blob = await canvasToBlob(canvas, "image/jpeg", quality);
    if (!blob) {
      return file instanceof File ? file : new File([file], originalName, { type: file.type || "image/jpeg" });
    }

    const baseName = originalName.replace(/\.[^.]+$/, "") || "ayvam-leaf";
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch (error) {
    // Undecodable input (rare): upload the original and let the server /
    // offline analyzer deal with it rather than failing here.
    console.warn(
      "Leaf image compression skipped; using the original photo:",
      error,
    );
    return file instanceof File
      ? file
      : new File([file], originalName, {
          type: file.type || "image/jpeg",
          lastModified: Date.now(),
        });
  }
}
