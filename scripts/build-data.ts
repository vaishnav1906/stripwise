// Builds the app's data from every available source, all passed through the same normaliser gate.
//   required: data/raw/pmbi_janaushadhi.csv or data/raw/janaushadhi*.csv|json  (the official Jan Aushadhi list)
//   optional: data/raw/indian_brands_catalog.csv, generic_chains.csv, nppa_dpco_ceilings.csv, kendra_locations.csv
//   output:   src/data/medicines.json            (the official list, compact; the app parses names when it loads)
//             data/build/*.json                  (every SKU that passed the gate, ceilings, kendras: for the shards)
//             build-reports/ingestion-summary.json, build-reports/quarantined-rows.json
// With no official list it builds a clearly marked SAMPLE from data/fixtures/sample.csv, which the deploy guard refuses.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseCsv } from "./csv";
import { runPipeline, type PipelineInput } from "./ingest/pipeline";
import { buildShards, CURATED_SOURCE, genericBrandCounts } from "./ingest/shards";
import { loadBanned } from "./ingest/banned";
import { buildKendraShards } from "./ingest/kendraShards";
import { nameFile, type MovedFile, type ShardFile } from "../src/lib/shardTypes";
import { BRANDS_CREDIT } from "../src/lib/sources";
import type { DataFile } from "../src/lib/types";

export type RawRow = { drugCode: number; name: string; unitSize: string; mrp: number; group: string };

export const SOURCE = "Jan Aushadhi product and MRP list, Pharmaceuticals & Medical Devices Bureau of India (PMBI)";
export const SOURCE_URL = "https://janaushadhi.gov.in/product-portfolio/product-mrp-list";

const num = (v: unknown): number => {
  const n = Number(String(v ?? "").replace(/[₹,\s]|rs\.?/gi, ""));
  return Number.isFinite(n) ? n : 0;
};

/** Read rows from the portal's CSV, matching columns by name so a changed column order doesn't matter. */
export function rowsFromCsv(text: string): RawRow[] {
  const table = parseCsv(text);
  if (table.length < 2) throw new Error("The CSV has no data rows.");
  const header = table[0].map((h) => h.toLowerCase());
  const col = (re: RegExp) => header.findIndex((h) => re.test(h));
  const iCode = col(/drug\s*code/);
  const iName = [/generic/, /product\s*name/, /^name$/].map((re) => col(re)).find((i) => i >= 0) ?? -1;
  const iUnit = col(/unit/);
  const iMrp = col(/mrp|price/);
  const iGroup = col(/group/);
  if ([iCode, iName, iUnit, iMrp].some((i) => i < 0)) {
    throw new Error(`Couldn't find the expected columns (Drug Code, Generic Name, Unit Size, MRP). Found: ${table[0].join(" | ")}`);
  }
  return table.slice(1).map((r) => ({
    drugCode: num(r[iCode]),
    name: (r[iName] ?? "").replace(/\s+/g, " ").trim(),
    unitSize: (r[iUnit] ?? "").trim(),
    mrp: num(r[iMrp]),
    group: iGroup >= 0 ? (r[iGroup] ?? "").trim() : "",
  }));
}

/** Read rows from the portal's JSON (the same list the CSV is made from). */
export function rowsFromJson(text: string): { rows: RawRow[]; fetchedAt?: string } {
  const json = JSON.parse(text);
  const items: Record<string, unknown>[] = Array.isArray(json) ? json : (json.items ?? json.responseBody?.newProductResponsesList ?? []);
  return {
    fetchedAt: json.fetchedAt,
    rows: items.map((i) => ({
      drugCode: num(i.drugCode),
      name: String(i.genericName ?? i.name ?? "").replace(/\s+/g, " ").trim(),
      unitSize: String(i.unitSize ?? "").trim(),
      mrp: num(i.mrp),
      group: String(i.groupName ?? i.group ?? "").trim(),
    })),
  };
}

export function toDataFile(rows: RawRow[], asOf: string, sample: boolean): DataFile {
  const seen = new Set<number>();
  const groups: string[] = [];
  const out: DataFile["rows"] = [];
  for (const r of rows) {
    if (!r.name || !(r.drugCode > 0) || seen.has(r.drugCode)) continue; // skip blanks and repeats
    seen.add(r.drugCode);
    let g = groups.indexOf(r.group || "Other");
    if (g < 0) g = groups.push(r.group || "Other") - 1;
    out.push([r.drugCode, r.name, r.unitSize, Math.max(0, Math.round(r.mrp * 100) / 100), g]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return { meta: { source: SOURCE, sourceUrl: SOURCE_URL, asOf, count: out.length, sample }, groups, rows: out };
}

function main() {
  const rawDir = "data/raw";
  const files = existsSync(rawDir) ? readdirSync(rawDir).filter((f) => /^(?:pmbi_)?janaushadhi.*\.(csv|json)$/i.test(f)) : [];
  files.sort((a, b) => statSync(path.join(rawDir, b)).mtimeMs - statSync(path.join(rawDir, a)).mtimeMs);
  const asOfArg = process.argv.find((a) => a.startsWith("--as-of="))?.slice(8);

  let rows: RawRow[];
  let asOf: string;
  let sample = false;
  let from: string;
  if (files.length > 0) {
    from = path.join(rawDir, files[0]);
    const text = readFileSync(from, "utf8");
    const mtime = statSync(from).mtime.toISOString().slice(0, 10);
    if (/\.json$/i.test(from)) {
      const parsed = rowsFromJson(text);
      rows = parsed.rows;
      asOf = asOfArg ?? parsed.fetchedAt?.slice(0, 10) ?? mtime;
    } else {
      rows = rowsFromCsv(text);
      asOf = asOfArg ?? mtime;
    }
  } else {
    from = "data/fixtures/sample.csv";
    rows = rowsFromCsv(readFileSync(from, "utf8"));
    asOf = "sample";
    sample = true;
    console.warn("\n  ! No official list found in data/raw/. Building the SAMPLE data (not real prices). \n");
  }

  const data = toDataFile(rows, asOf, sample);
  if (!sample && data.meta.count < 1000) throw new Error(`Only ${data.meta.count} medicines found: that doesn't look like the full official list.`);
  mkdirSync("src/data", { recursive: true });
  writeFileSync("src/data/medicines.json", JSON.stringify(data));
  const noPrice = data.rows.filter((r) => r[3] <= 0).length;
  console.log(`Built ${data.meta.count} medicines from ${from} (as of ${asOf}); ${data.groups.length} groups; ${noPrice} without a price yet.`);

  // every source through the normaliser gate
  const optional = (file: string) => (existsSync(path.join(rawDir, file)) ? readFileSync(path.join(rawDir, file), "utf8") : undefined);
  const input: PipelineInput = { pmbi: { rows, asOf, sourceName: SOURCE } };
  const brands = optional("indian_brands_catalog.csv");
  // a downloaded catalogue's prices are as of when the DATASET was made, not when the file was saved: never guess
  const brandsAsOf = process.argv.find((a) => a.startsWith("--brands-as-of="))?.slice(15) ?? "unknown";
  if (brands && brandsAsOf !== BRANDS_CREDIT.asOf) console.warn(`  ! --brands-as-of=${brandsAsOf} differs from the dataset's recorded date (${BRANDS_CREDIT.asOf}).`);
  if (brands) input.brands = { text: brands, sourceName: BRANDS_CREDIT.name, sourceDate: brandsAsOf };
  // hand-checked brands: committed to the repo (data/curated), each row with its own sources and date
  const curatedFile = "data/curated/everyday-brands.csv";
  if (existsSync(curatedFile)) input.curated = { text: readFileSync(curatedFile, "utf8"), sourceName: CURATED_SOURCE, sourceDate: "unknown" };
  const chains = optional("generic_chains.csv");
  if (chains) input.chains = { text: chains, sourceName: "Generic pharmacy chain catalogue", sourceDate: process.argv.find((a) => a.startsWith("--chains-as-of="))?.slice(15) ?? "unknown" };
  const ceilings = optional("nppa_dpco_ceilings.csv");
  if (ceilings) input.ceilings = { text: ceilings, sourceName: "NPPA ceiling prices (DPCO)" };
  const kendras = optional("kendra_locations.csv");
  if (kendras) input.kendras = { text: kendras };

  const out = runPipeline(input);
  // the prohibited-combination rules, for the app's warnings (small: a few hundred rules)
  writeFileSync("public/data/banned.json", JSON.stringify({ v: 1, asOf: "2026-12", rules: loadBanned() }));
  mkdirSync("data/build", { recursive: true });
  writeFileSync("data/build/skus.json", JSON.stringify(out.skus));
  writeFileSync("data/build/ceilings.json", JSON.stringify(out.ceilings));
  writeFileSync("data/build/kendras.json", JSON.stringify(out.kendras));
  mkdirSync("build-reports", { recursive: true });
  writeFileSync("build-reports/ingestion-summary.json", `${JSON.stringify({ sample, ...out.summary }, null, 2)}
`);
  writeFileSync("build-reports/quarantined-rows.json", `${JSON.stringify(out.quarantined, null, 1)}
`);
  // the on-demand files the app loads: replaced as a whole so no stale shard survives
  const shardBuild = buildShards(out.skus, out.quarantined, {
    pmbi: { name: SOURCE, asOf, url: SOURCE_URL },
    brands: brands ? { name: BRANDS_CREDIT.name, author: BRANDS_CREDIT.author, licence: BRANDS_CREDIT.licence, url: BRANDS_CREDIT.url, asOf: brandsAsOf } : null,
  });
  for (const dir of ["public/data/shards", "public/data/names"]) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
  }
  for (const [name, text] of shardBuild.shards) writeFileSync(`public/data/shards/${name}.json`, text);
  for (const [name, text] of shardBuild.names) writeFileSync(`public/data/names/${nameFile(name)}`, text);
  // how many brands share each official generic's composition (search shows it on the generic's card)
  writeFileSync("public/data/generic-brands.json", JSON.stringify({ v: 1, c: genericBrandCounts(shardBuild.shards) }));
  // where a product went when its link names another file, and which products are on hold (the app then says so)
  const inShard = new Map([...shardBuild.shards].flatMap(([name, text]) => Object.values((JSON.parse(text) as ShardFile).g).flatMap((g) => g[4].map((i) => [i[0], name] as const))));
  const curatedMoves = (JSON.parse(readFileSync("data/curated/moved-products.json", "utf8")) as { moved: Record<string, string> }).moved;
  const moved = Object.fromEntries(Object.keys(curatedMoves).filter((id) => inShard.has(id)).map((id) => [id, inShard.get(id)!]));
  const held = Object.fromEntries(out.quarantined.filter((q) => q.reasons.includes("HELD_PENDING_VERIFICATION")).map((q) => [q.id, q.name]));
  writeFileSync("public/data/moved.json", JSON.stringify({ v: 1, moved, held } satisfies MovedFile));
  // the Kendra directory (only when the official list was supplied: no store is ever made up)
  rmSync("public/data/kendras", { recursive: true, force: true });
  const kendraFiles = buildKendraShards(out.kendras);
  if (kendraFiles.size > 0) {
    mkdirSync("public/data/kendras", { recursive: true });
    for (const [name, text] of kendraFiles) writeFileSync(`public/data/kendras/${name}`, text);
  }
  shardBuild.manifest.counts.kendras = out.kendras.length;
  shardBuild.manifest.kendraFiles = [...kendraFiles.keys()];
  writeFileSync("public/data/manifest.json", `${JSON.stringify(shardBuild.manifest, null, 2)}
`);
  const sizes = [...shardBuild.shards.values()].map((t) => t.length).sort((a, b) => a - b);
  const kb = (n: number) => `${Math.round(n / 1024)} KB`;
  console.log(`Shards: ${sizes.length} files, median ${kb(sizes[sizes.length >> 1])}, largest ${kb(sizes.at(-1) ?? 0)}, total ${kb(sizes.reduce((a, b) => a + b, 0))}; ${shardBuild.names.size} name files.`);

  const s = out.summary;
  console.log(`Gate: ${s.acceptedSkus} of ${s.totalRows} rows accepted, ${s.quarantinedRows} quarantined, ${s.canonicalGroups} equivalence groups (${s.groupsWithAlternatives} with alternatives).`);
  for (const [kind, st] of Object.entries(s.sources)) {
    console.log(`  ${kind}: ${st.accepted}/${st.rows} accepted, packs read ${st.packParseRate}%, quarantine ${JSON.stringify(st.byReason)}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"))) main();
