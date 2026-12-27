// Makes the compact schedule list the app bundles (src/data/schedule-names.json) from the full, sourced record
// (data/curated/drug-schedules.json). Run after editing the record: npx tsx scripts/build-schedules.ts
import { readFileSync, writeFileSync } from "node:fs";

type Entry = { name: string; qualifier?: string; status?: string };
const full = JSON.parse(readFileSync("data/curated/drug-schedules.json", "utf8")) as Record<string, unknown> & Record<"X" | "H1" | "H" | "G", Entry[]>;
const keep = (e: Entry) => !/not_yet_in_force|section_26B/i.test(e.status ?? "");
const compact = {
  asOf: full.asOf,
  // class entries (antibiotics, corticosteroids ...) are matched by rule in src/lib/schedules.ts, not by name
  X: full.X.filter(keep).map((e) => e.name),
  H1: full.H1.filter(keep).map((e) => e.name),
  // (an entry IS a class entry when its note starts so; Promethazine's only mentions one, and was dropped until batch 6A)
  H: full.H.filter((e) => keep(e) && !/^class entry/i.test(e.qualifier ?? "")).map((e) => e.name),
  G: full.G.filter((e) => keep(e) && !/^class entry/i.test(e.qualifier ?? "")).map((e) => e.name),
};
writeFileSync("src/data/schedule-names.json", JSON.stringify(compact) + "\n");
console.log(`schedule-names.json: X ${compact.X.length}, H1 ${compact.H1.length}, H ${compact.H.length}, G ${compact.G.length}`);
