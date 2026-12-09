// Reads text from a photo ON THIS DEVICE. The image is never uploaded, stored or sent anywhere.
// The reading engine is loaded only when it is needed, from our own site.
import { cropRect, preprocess, type Frame, type Mode } from "./ocrPreprocess";

const MAX_SIDE = 2600;
/** Photos are enlarged to ~2400 px wide: small print on embossed foil reads much better (tested on a real strip). */
const MIN_WIDTH = 2400;

/**
 * Crops (to the viewfinder, for camera shots), resizes and cleans up the photo on a canvas, and returns a PNG.
 * `mode` "enhanced" removes foil glare and sharpens print; "original" keeps the crop as it is.
 */
export async function prepareImage(source: Blob, opts: { mode: Mode; frame?: Frame; minWidth?: number }): Promise<Blob> {
  const bitmap = await createImageBitmap(source);
  const crop = opts.frame ? cropRect(bitmap.width, bitmap.height, opts.frame) : { x: 0, y: 0, w: bitmap.width, h: bitmap.height };
  const minWidth = opts.minWidth ?? MIN_WIDTH;
  let scale = Math.min(1, Math.max(MAX_SIDE, minWidth) / Math.max(crop.w, crop.h));
  if (crop.w * scale < minWidth) scale = Math.min(3, minWidth / crop.w);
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

/** The same picture turned a quarter turn clockwise: price stickers and batch panels are often printed sideways. */
async function rotated(image: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(image);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.height;
  canvas.height = bmp.width;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

/**
 * Reads the photo as it is, then turned sideways (whole photos only: a camera shot is already cropped to the
 * composition line). Returns both readings joined; `image` is the upright picture the reader saw.
 */
export async function readPhoto(source: Blob, opts: { mode: Mode; frame?: Frame }, onProgress?: (fraction: number) => void): Promise<{ text: string; image: Blob }> {
  const image = await prepareImage(source, opts);
  const passes = opts.frame ? 1 : 2;
  let pass = 0;
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    gzip: true,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.((pass + m.progress) / passes);
    },
  });
  try {
    const upright = (await worker.recognize(image)).data.text;
    if (passes === 1) return { text: upright, image };
    pass = 1;
    const sideways = (await worker.recognize(await rotated(image))).data.text;
    return { text: `${upright}\n${sideways}`, image };
  } finally {
    await worker.terminate();
  }
}
