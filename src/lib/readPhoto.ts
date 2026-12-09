// Reads text from a photo ON THIS DEVICE. The image is never uploaded, stored or sent anywhere.
// The reading engine is loaded only when it is needed, from our own site.
import { cropRect, preprocess, type Frame, type Mode } from "./ocrPreprocess";

const MAX_SIDE = 1800;
/** Small crops are enlarged: the reader does best with letters ~30 px tall. */
const MIN_WIDTH = 1200;

/**
 * Crops (to the viewfinder, for camera shots), resizes and cleans up the photo on a canvas, and returns a PNG.
 * `mode` "enhanced" removes foil glare and sharpens print; "original" keeps the crop as it is.
 */
export async function prepareImage(source: Blob, opts: { mode: Mode; frame?: Frame }): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const crop = opts.frame ? cropRect(bitmap.width, bitmap.height, opts.frame) : { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
  let scale = Math.min(1, MAX_SIDE / Math.max(crop.w, crop.h));
  if (crop.w * scale < MIN_WIDTH) scale = Math.min(3, MIN_WIDTH / crop.w);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(crop.w * scale));
  canvas.height = Math.max(1, Math.round(crop.h * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, crop.x, crop.y, crop.w, crop.h, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (opts.mode === "enhanced") {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    img.data.set(preprocess(img.data, canvas.width, canvas.height, "enhanced"));
    ctx.putImageData(img, 0, 0);
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

export async function readPhoto(source: Blob, opts: { mode: Mode; frame?: Frame }, onProgress?: (fraction: number) => void): Promise<{ text: string; image: Blob }> {
  const image = await prepareImage(source, opts);
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    gzip: true,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(image);
    return { text: data.text, image };
  } finally {
    await worker.terminate();
  }
}
