// Copies the on-device text-reading engine and English data into public/ocr, so the photo feature loads
// everything from our own site and never from a third-party CDN. Runs before dev and build.
import { cpSync, existsSync, mkdirSync } from "node:fs";

const out = "public/ocr";
mkdirSync(out, { recursive: true });
const files: [string, string][] = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  ["node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js", "tesseract-core-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js"],
  ["node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"],
  ["node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
];
for (const [from, to] of files) {
  if (!existsSync(from)) throw new Error(`Missing ${from}. Run npm install.`);
  cpSync(from, `${out}/${to}`);
}
console.log(`Copied ${files.length} OCR files to ${out}`);
