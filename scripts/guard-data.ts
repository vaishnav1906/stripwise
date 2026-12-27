// Runs before every build. A medicine app must never ship made-up prices, so the SAMPLE data is refused on
// Vercel and in CI. Locally it only warns, so development works without the official file.
// It also checks the ingestion report matches the data being shipped.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { keyFromDescriptor, shardOf } from "../src/lib/canonical";
import { digestOf } from "./ingest/shards";
import { nameFile, type Manifest, type MovedFile, type NamesFile, type ShardFile } from "../src/lib/shardTypes";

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

// ---- the on-demand shards: every file present, unchanged, keys honest, nothing quarantined ----

const dataDir = "public/data";
if (!existsSync(`${dataDir}/manifest.json`)) fail(`${dataDir}/manifest.json is missing. Run \`npm run data\`.`);
const manifest = JSON.parse(readFileSync(`${dataDir}/manifest.json`, "utf8")) as Manifest;
const shardNames = readdirSync(`${dataDir}/shards`).filter((f) => /^[0-9a-z]{2}\.json$/.test(f)).map((f) => f.slice(0, 2));
if (shardNames.length !== manifest.counts.shards) fail(`Expected ${manifest.counts.shards} shards, found ${shardNames.length}.`);
const texts = new Map(shardNames.map((n) => [n, readFileSync(`${dataDir}/shards/${n}.json`, "utf8")]));
if (digestOf(texts) !== manifest.digest) fail("The shards don't match their manifest (a file changed or is missing). Run `npm run data`.");

const UNITS = new Set(["tablet", "capsule", "ml", "g", "vial", "sachet", "dose", "unit"]);
let items = 0;
const ids = new Set<string>();
for (const [name, text] of texts) {
  const file = JSON.parse(text) as ShardFile;
  for (const [key, [descriptor, , , , list]] of Object.entries(file.g)) {
    if (shardOf(key) !== name) fail(`Group ${key} is in the wrong shard (${name}).`);
    if (keyFromDescriptor(descriptor) !== key) fail(`Group ${key} doesn't match its composition "${descriptor}".`);
    for (const [id, src, , , , unitCount, unitType, mrp] of list) {
      if (ids.has(id)) fail(`${id} appears twice in the shards.`);
      ids.add(id);
      if (![0, 1, 2].includes(src) || !(unitCount > 0) || !UNITS.has(unitType) || !(mrp >= 0)) fail(`${id} in shard ${name} is malformed.`);
      items++;
    }
  }
}
if (items !== manifest.counts.skus || items !== summary.acceptedSkus) {
  fail(`The shards hold ${items} products but the gate accepted ${summary.acceptedSkus} (manifest: ${manifest.counts.skus}). Run \`npm run data\`.`);
}
if (manifest.quarantine.leaked !== 0 || manifest.quarantine.rows !== summary.quarantinedRows) fail("The manifest's quarantine check doesn't match the ingestion report.");
if (manifest.counts.brands + manifest.counts.chains > 0 && (!manifest.brands?.licence || !manifest.brands.author || !manifest.brands.url)) {
  fail("Branded data is present but its source, author or licence is missing from the manifest (CC BY-SA requires credit).");
}
// every name in the search index points at a real product in the shard it names
for (const f of readdirSync(`${dataDir}/names`).filter((x) => x.endsWith(".json"))) {
  const file = JSON.parse(readFileSync(`${dataDir}/names/${f}`, "utf8")) as NamesFile;
  if ("n" in file) for (const [, id, shard] of file.n) if (!ids.has(id) || !texts.has(shard)) fail(`Search entry ${id} in names/${f} points nowhere.`);
}
console.log(`Shards OK: ${shardNames.length} files, ${items} products (${manifest.counts.brands} brands, ${manifest.counts.chains} chain, ${manifest.counts.pmbi} official), digest ${manifest.digest}.`);
// the manifest's list of name files must match the files shipped (search relies on it to skip missing prefixes)
for (const p of manifest.namePrefixes ?? []) {
  if (!existsSync(`${dataDir}/names/${nameFile(p)}`)) fail(`The manifest lists names/${nameFile(p)} but the file is missing. Run \`npm run data\`.`);
}
// older links to products that moved must lead somewhere, and a product on hold must not be in the files as well
const movedFile = JSON.parse(readFileSync(`${dataDir}/moved.json`, "utf8")) as MovedFile;
for (const [id, name] of Object.entries(movedFile.moved)) if (!texts.get(name)?.includes(`"${id}"`)) fail(`moved.json sends ${id} to shard ${name}, which doesn't have it. Run \`npm run data\`.`);
for (const id of Object.keys(movedFile.held)) if (ids.has(id)) fail(`${id} is on hold but is in the shards. Run \`npm run data\`.`);
