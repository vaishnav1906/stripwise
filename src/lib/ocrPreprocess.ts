// Cleans up a strip photo before the text reader sees it, entirely on this device (plain arrays, no network).
//   1. crop to the viewfinder box (with a safety margin)
//   2. luminance greyscale: 0.299 R + 0.587 G + 0.114 B
//   3. contrast stretch that clips the brightest 2%: specular glare on silver foil becomes plain background
//   4. adaptive threshold (Bradley-Roth, local mean over a window): dark print becomes black, everything else white,
//      even where the foil is unevenly lit
// "Original crop" skips 3-4 for strips that read better as they are.

/** A box in fractions of the image (0..1), e.g. the on-screen viewfinder. */
export type Frame = { x: number; y: number; w: number; h: number };
export type Rect = { x: number; y: number; w: number; h: number };

/**
 * The viewfinder drawn on the camera: a large box the whole strip fits in. Only the background around it is cropped
 * away: the brand, composition and price sticker can be anywhere on a strip, so all of it is read.
 */
export const VIEWFINDER: Frame = { x: 0.04, y: 0.12, w: 0.92, h: 0.76 };

/** Pixel rectangle for a frame, grown by `margin` (fraction of the frame) on each side and kept inside the image. */
export function cropRect(width: number, height: number, frame: Frame, margin = 0.06): Rect {
  const mx = frame.w * margin;
  const my = frame.h * margin;
  const x0 = Math.max(0, Math.floor((frame.x - mx) * width));
  const y0 = Math.max(0, Math.floor((frame.y - my) * height));
  const x1 = Math.min(width, Math.ceil((frame.x + frame.w + mx) * width));
  const y1 = Math.min(height, Math.ceil((frame.y + frame.h + my) * height));
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/** RGBA pixels -> one luminance byte per pixel. */
export function grayscale(rgba: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; p < out.length; i += 4, p++) out[p] = Math.round(0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]);
  return out;
}

/** The value below which `fraction` of the pixels fall (from a 256-bin histogram). */
export function percentile(gray: Uint8ClampedArray, fraction: number): number {
  const hist = new Uint32Array(256);
  for (const v of gray) hist[v]++;
  const target = fraction * gray.length;
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[v];
    if (seen >= target) return v;
  }
  return 255;
}

/**
 * Spreads the middle 96% of brightness over 0..255. The brightest 2% (foil glare, flash hot spots) is clipped to
 * white, the darkest 2% to black, so a few glints can't squash the contrast of the printed text.
 */
export function stretchContrast(gray: Uint8ClampedArray, low = 0.02, high = 0.98): Uint8ClampedArray {
  const lo = percentile(gray, low);
  const hi = percentile(gray, high);
  const out = new Uint8ClampedArray(gray.length);
  if (hi <= lo) {
    out.set(gray);
    return out;
  }
  const k = 255 / (hi - lo);
  for (let i = 0; i < gray.length; i++) out[i] = Math.round((gray[i] - lo) * k); // the clamped array clips to 0..255
  return out;
}

/**
 * Bradley-Roth adaptive threshold: a pixel is "ink" (0) when it is `t` darker than the mean of its neighbourhood,
 * otherwise paper (255). Uses an integral image, so it is fast even on large photos.
 */
export function adaptiveThreshold(gray: Uint8ClampedArray, width: number, height: number, windowSize = Math.max(15, Math.round(width / 24)), t = 0.15): Uint8ClampedArray {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 1; y <= height; y++) {
    let row = 0;
    for (let x = 1; x <= width; x++) {
      row += gray[(y - 1) * width + (x - 1)];
      integral[y * (width + 1) + x] = integral[(y - 1) * (width + 1) + x] + row;
    }
  }
  const half = Math.floor(windowSize / 2);
  const out = new Uint8ClampedArray(gray.length);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(height - 1, y + half);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(width - 1, x + half);
      const count = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[(y1 + 1) * (width + 1) + (x1 + 1)] - integral[y0 * (width + 1) + (x1 + 1)] - integral[(y1 + 1) * (width + 1) + x0] + integral[y0 * (width + 1) + x0];
      out[y * width + x] = gray[y * width + x] * count <= sum * (1 - t) ? 0 : 255;
    }
  }
  return out;
}

/** One grey byte per pixel -> RGBA, for putting back on a canvas. */
export function toRgba(gray: Uint8ClampedArray): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length * 4);
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
    out[i] = out[i + 1] = out[i + 2] = gray[p];
    out[i + 3] = 255;
  }
  return out;
}

export type Mode = "enhanced" | "original";

/** The whole clean-up on an RGBA buffer of the (already cropped) image. "original" returns it unchanged. */
export function preprocess(rgba: Uint8ClampedArray, width: number, height: number, mode: Mode): Uint8ClampedArray {
  if (mode === "original") return rgba;
  return toRgba(adaptiveThreshold(stretchContrast(grayscale(rgba, width, height)), width, height));
}
