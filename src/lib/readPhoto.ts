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

/** The picture turned clockwise by `quarters` quarter turns. */
async function rotated(image: Blob, quarters: number): Promise<Blob> {
  const bmp = await createImageBitmap(image);
  const swap = quarters % 2 === 1;
  const canvas = document.createElement("canvas");
  canvas.width = swap ? bmp.height : bmp.width;
  canvas.height = swap ? bmp.width : bmp.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((quarters * Math.PI) / 2);
  ctx.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}

/** Words that show the photo is of a medicine strip at all (even if no medicine could be made out). */
const STRIP_WORDS = /\b(tablets?|capsules?|mg|mcg|batch|mfg|m\.?\s?r\.?\s?p|schedule|prescription|pharmaceuticals?|manufactured|contains|composition|excipients)\b/gi;
export function looksLikeStrip(text: string): boolean {
  return new Set([...text.matchAll(STRIP_WORDS)].map((m) => m[1].toLowerCase())).size >= 2;
}

/** Extra steps stop being tried after this long: on a slow phone, a stuck photo shouldn't keep people waiting. */
const EXTRA_STEPS_BUDGET_MS = 45_000;

export type ReadProgress = { fraction: number; retrying: boolean };

/**
 * Reads the photo in steps, stopping as soon as `good(text so far)` says the medicine (and its brand) was found:
 *   1. the chosen version, upright and a quarter turn (price stickers are often printed sideways);
 *   then, only if needed and within the time budget:
 *   - nothing strip-like read at all: upside down (180 and 270), the way strips are often held; if that also reads
 *     nothing strip-like, stop: it's probably not a strip;
 *   - strip words but no medicine: the other version (Enhanced/Original), which rescues blurry and tilted photos,
 *     then upside down.
 * A clear photo costs only step 1. `signal` stops reading at once. Returns everything read, joined; `image` is the
 * chosen version, upright.
 */
export async function readPhoto(
  source: Blob,
  opts: { mode: Mode; frame?: Frame; signal?: AbortSignal },
  onProgress?: (p: ReadProgress) => void,
  good: (text: string) => boolean | Promise<boolean> = () => true,
): Promise<{ text: string; image: Blob }> {
  const started = Date.now();
  const image = await prepareImage(source, opts);
  const other: Mode = opts.mode === "enhanced" ? "original" : "enhanced";
  const upright = async () => [image, await rotated(image, 1)];
  const otherVersion = async () => {
    const alt = await prepareImage(source, { ...opts, mode: other });
    return [alt, await rotated(alt, 1)];
  };
  const upsideDown = async () => [await rotated(image, 2), await rotated(image, 3)];
  // The reader treats a photo as one block of text by default, which drops a big heading in a different size from the
  // lines under it: the brand ("Dolo-650" above "Paracetamol Tablets IP 650 mg", Stage 3, D7-02). Read as scattered
  // text, the heading is kept. Only tried when needed.
  const sparse = async () => [image];

  let planned = 2;
  let done = 0;
  let retrying = false;
  // Stop must work at once: shutting the reader down leaves its pending work unanswered, so everything we wait on
  // races against this
  const stopped = new Promise<never>((_, reject) => {
    const fail = () => reject(new DOMException("stopped", "AbortError"));
    if (opts.signal?.aborted) fail();
    opts.signal?.addEventListener("abort", fail);
  });
  stopped.catch(() => {});
  const orStop = <T,>(p: Promise<T>) => (opts.signal ? Promise.race([p, stopped]) : p);
  const { createWorker } = await orStop(import("tesseract.js"));
  const starting = createWorker("eng", 1, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr",
    langPath: "/ocr",
    gzip: true,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") onProgress?.({ fraction: Math.min(1, (done + m.progress) / planned), retrying });
    },
  }, { debug_file: "/dev/null" } as never); // the engine's own notices ("Estimating resolution as 638") are not errors
  // stopped while the reader was still loading: shut it down once it's up, so nothing keeps running
  starting
    .then((w) => {
      if (opts.signal?.aborted) void w.terminate();
    })
    .catch(() => {});
  const worker = await orStop(starting);
  const stop = () => void worker.terminate();
  opts.signal?.addEventListener("abort", stop);
  const texts: string[] = [];
  const run = async (step: () => Promise<Blob[]>) => {
    // the sparse-text step reads the same image laid out as scattered text (see `sparse` below)
    const psm = step === sparse ? "11" : "6";
    if (psm !== "6") await orStop(worker.setParameters({ tessedit_pageseg_mode: psm as never }));
    for (const img of await step()) {
      if (opts.signal?.aborted) throw new DOMException("stopped", "AbortError");
      texts.push((await orStop(worker.recognize(img))).data.text);
      done++;
    }
    if (psm !== "6") await orStop(worker.setParameters({ tessedit_pageseg_mode: "6" as never }));
    return texts.join("\n");
  };
  try {
    let text = await run(upright);
    const plan = (await good(text)) ? [] : looksLikeStrip(text) ? [sparse, otherVersion, upsideDown] : [upsideDown];
    const stepTime = Date.now() - started;
    for (const step of plan) {
      if (Date.now() - started + stepTime > EXTRA_STEPS_BUDGET_MS) break;
      retrying = true;
      planned += step === sparse ? 1 : 2;
      text = await run(step);
      if (await good(text)) break;
      if (step === upsideDown && plan.length === 1 && !looksLikeStrip(text)) break;
    }
    return { text, image };
  } catch (e) {
    if (opts.signal?.aborted) throw new DOMException("stopped", "AbortError");
    throw e;
  } finally {
    opts.signal?.removeEventListener("abort", stop);
    await worker.terminate().catch(() => {});
  }
}
