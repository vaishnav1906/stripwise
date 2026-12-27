// Combinations that were prohibited and are before the courts. StripWise calls them neither banned nor fine: it says what
// the record holds, and links to no online shop, until a regulatory reviewer has checked the current status.
//   Source: data/curated/banned-fdcs.json, entry S.O. 4689(E), status "stayed": CDSCO's own list, footnote 4#.
//   Only the combination the owner decided on (27 Dec 2026) is here; the other stayed entries await the reviewer (G3).
import { banKey } from "./banned";

export type CourtCase = { salts: string[]; notification: string };
const CASES: CourtCase[] = [{ salts: ["paracetamol", "propyphenazone", "caffeine"], notification: "S.O. 4689(E)" }];

/** The court case about exactly this combination, whatever its strengths, or null */
export function courtCase(salts: string[]): CourtCase | null {
  const have = salts.map(banKey).sort().join("+");
  return CASES.find((c) => [...c.salts].sort().join("+") === have) ?? null;
}
