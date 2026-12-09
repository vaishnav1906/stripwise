// Runs before every build. A medicine app must never ship made-up prices, so the SAMPLE data is refused on
// Vercel and in CI. Locally it only warns, so development works without the official file.
import { existsSync, readFileSync } from "node:fs";

const file = "src/data/medicines.json";
if (!existsSync(file)) {
  console.error("src/data/medicines.json is missing. Run `npm run data` first.");
  process.exit(1);
}
const { meta } = JSON.parse(readFileSync(file, "utf8"));
if (meta.sample) {
  if (process.env.VERCEL || process.env.CI) {
    console.error("\nRefusing to build: src/data/medicines.json is the SAMPLE data, not the official list.\nAdd the official CSV to data/raw/ and run `npm run data`.\n");
    process.exit(1);
  }
  console.warn("\n  ! Building with SAMPLE data. Do not deploy this.\n");
}
