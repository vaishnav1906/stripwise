// Runs before every build. A medicine app must never ship made-up prices, so the SAMPLE data is refused on
// Vercel and in CI. Locally it only warns, so development works without the official file.
// It also checks the ingestion report matches the data being shipped.
import { existsSync, readFileSync } from "node:fs";

const fail = (msg: string) => {
  console.error(`\n${msg}\n`);
  process.exit(1);
};
const strict = Boolean(process.env.VERCEL || process.env.CI);

const file = "src/data/medicines.json";
if (!existsSync(file)) fail("src/data/medicines.json is missing. Run `npm run data` first.");
const { meta } = JSON.parse(readFileSync(file, "utf8"));
if (meta.sample) {
  if (strict) fail("Refusing to build: src/data/medicines.json is the SAMPLE data, not the official list.\nAdd the official CSV to data/raw/ and run `npm run data`.");
  console.warn("\n  ! Building with SAMPLE data. Do not deploy this.\n");
}

const report = "build-reports/ingestion-summary.json";
if (!existsSync(report)) fail(`${report} is missing. Run \`npm run data\` to rebuild the data and its report.`);
const summary = JSON.parse(readFileSync(report, "utf8"));
const pmbi = summary.sources?.pmbi;
if (!pmbi || pmbi.rows < meta.count || summary.pmbiAsOf !== meta.asOf || Boolean(summary.sample) !== Boolean(meta.sample)) {
  fail(`${report} doesn't match src/data/medicines.json (as of ${meta.asOf}). Run \`npm run data\` again.`);
}
if (summary.acceptedSkus + summary.quarantinedRows + (summary.duplicateRows ?? 0) !== summary.totalRows) fail(`${report} doesn't add up. Run \`npm run data\` again.`);
console.log(`Data OK: ${meta.count} official medicines as of ${meta.asOf}; ${summary.acceptedSkus} SKUs passed the gate, ${summary.quarantinedRows} quarantined; packs read ${pmbi.packParseRate}%.`);
