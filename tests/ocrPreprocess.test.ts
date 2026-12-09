import { describe, expect, it } from "vitest";
import { adaptiveThreshold, cropRect, grayscale, percentile, preprocess, stretchContrast, toRgba, VIEWFINDER } from "../src/lib/ocrPreprocess";

/** A width x height RGBA image filled by a function of (x, y) -> [r, g, b]. */
function image(width: number, height: number, fill: (x: number, y: number) => [number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fill(x, y);
      data.set([r, g, b, 255], (y * width + x) * 4);
    }
  }
  return data;
}

describe("crop to the viewfinder", () => {
  it("keeps a margin around the frame and stays inside the image", () => {
    const r = cropRect(1000, 800, VIEWFINDER, 0.06);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w).toBeLessThanOrEqual(1000);
    expect(r.y + r.h).toBeLessThanOrEqual(800);
    expect(r.w).toBeGreaterThan(VIEWFINDER.w * 1000); // the margin makes it a little bigger than the frame
    expect(r.h).toBeGreaterThan(VIEWFINDER.h * 800);
    const edge = cropRect(100, 100, { x: 0, y: 0, w: 1, h: 1 }, 0.2);
    expect(edge).toEqual({ x: 0, y: 0, w: 100, h: 100 });
  });
});

describe("greyscale", () => {
  it("uses luminance weights 0.299, 0.587, 0.114 and keeps one byte per pixel", () => {
    const rgba = image(3, 1, (x) => (x === 0 ? [255, 0, 0] : x === 1 ? [0, 255, 0] : [0, 0, 255]));
    const g = grayscale(rgba, 3, 1);
    expect(g.length).toBe(3);
    expect([...g]).toEqual([76, 150, 29]);
    expect([...grayscale(image(1, 1, () => [255, 255, 255]), 1, 1)]).toEqual([255]);
  });
});

describe("contrast stretch", () => {
  it("spreads a dull image over the full 0..255 range and clips glare to white", () => {
    // a dull grey strip (100..140) with a few blinding glints (255)
    const gray = new Uint8ClampedArray(1000);
    for (let i = 0; i < gray.length; i++) gray[i] = 100 + (i % 41);
    for (let i = 0; i < 15; i++) gray[i * 60] = 255;
    const out = stretchContrast(gray);
    expect(Math.min(...out)).toBe(0);
    expect(Math.max(...out)).toBe(255);
    for (const v of out) expect(v >= 0 && v <= 255).toBe(true);
    // the glints did not set the top of the range: ordinary bright paper is already white
    expect(percentile(out, 0.9)).toBeGreaterThan(200);
  });
  it("leaves a flat image alone", () => {
    const flat = new Uint8ClampedArray(50).fill(128);
    expect([...stretchContrast(flat)]).toEqual([...flat]);
  });
});

describe("adaptive threshold", () => {
  it("turns dark print into black and paper into white, even under uneven light", () => {
    // paper that brightens from left (120) to right (230), with dark text strokes 60 darker than the paper
    const w = 120;
    const h = 40;
    const gray = new Uint8ClampedArray(w * h);
    const isInk = (x: number, y: number) => y >= 15 && y < 25 && x % 12 < 3;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) gray[y * w + x] = Math.round(120 + (110 * x) / w) - (isInk(x, y) ? 60 : 0);
    const out = adaptiveThreshold(gray, w, h, 15, 0.15);
    expect(new Set(out)).toEqual(new Set([0, 255])); // only two values
    let inkRight = 0;
    let inkTotal = 0;
    let paperWrong = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (isInk(x, y)) {
          inkTotal++;
          if (out[y * w + x] === 0) inkRight++;
        } else if (out[y * w + x] === 0) paperWrong++;
      }
    }
    expect(inkRight / inkTotal).toBeGreaterThan(0.95); // dark text found on both the dim and the bright side
    expect(paperWrong / (w * h - inkTotal)).toBeLessThan(0.02);
  });
});

describe("the whole clean-up", () => {
  it("keeps the dimensions and returns RGBA with only black and white in enhanced mode", () => {
    const w = 64;
    const h = 24;
    const rgba = image(w, h, (x, y) => (y > 8 && y < 16 && x % 8 < 2 ? [40, 40, 40] : [200, 205, 210]));
    const out = preprocess(rgba, w, h, "enhanced");
    expect(out.length).toBe(w * h * 4);
    const values = new Set<number>();
    for (let i = 0; i < out.length; i += 4) {
      values.add(out[i]);
      expect(out[i]).toBe(out[i + 1]);
      expect(out[i + 3]).toBe(255);
    }
    expect([...values].every((v) => v === 0 || v === 255)).toBe(true);
  });
  it("returns the crop untouched in original mode", () => {
    const rgba = image(4, 4, () => [10, 200, 30]);
    expect(preprocess(rgba, 4, 4, "original")).toBe(rgba);
    expect(toRgba(new Uint8ClampedArray([7]))).toEqual(new Uint8ClampedArray([7, 7, 7, 255]));
  });
});
