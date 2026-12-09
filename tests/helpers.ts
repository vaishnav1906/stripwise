import { readFileSync } from "node:fs";
import { buildCatalog } from "../src/lib/catalog";
import { rowsFromCsv, toDataFile } from "../scripts/build-data";

/** The small test sample (NOT real prices). */
export const sampleData = toDataFile(rowsFromCsv(readFileSync("data/fixtures/sample.csv", "utf8")), "sample", true);
export const sampleCatalog = buildCatalog(sampleData);
export const byName = (part: string) => {
  const m = sampleCatalog.find((x) => x.name.toLowerCase().includes(part.toLowerCase()));
  if (!m) throw new Error(`no sample medicine containing "${part}"`);
  return m;
};
