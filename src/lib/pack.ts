// Reads the pack size printed on a medicine ("10's", "1x15", "10x10", "60 ml bottle", "Vial", "Pair in Mono-Pack").
// The goal is an honest number of single units (tablets, capsules, ml, g, vials ...) so price per unit is right.
// When a pack can't be read with confidence we return null rather than guess: a wrong count means a wrong saving.
import type { Form, PackUnit } from "./types";

export type PackInfo = {
  /** Total single units in the pack: 100 tablets for "10x10", 60 for "60 ml". null when it can't be read. */
  qty: number | null;
  unit: PackUnit;
  /** "10x10" -> 10 strips of 10. Present only when the text says so. */
  strips?: number;
  /** How it was read: "stated" is written out; "implied" is the natural count (a "Vial" is one vial). */
  basis: "stated" | "implied" | "unreadable";
};

export const COUNT_UNIT: Partial<Record<Form, PackUnit>> = {
  tablet: "tablet", capsule: "capsule", sachet: "sachet", injection: "vial", infusion: "vial",
  granules: "unit", suppository: "unit", lozenge: "unit", patch: "unit",
};

const WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, pair: 2, single: 1,
};
const WORD_RE = "(?:one|two|three|four|five|six|seven|eight|nine|ten|pair|single)";
const NUM = String.raw`(\d+(?:\.\d+)?)`;

function unitFor(form: Form): PackUnit {
  return COUNT_UNIT[form] ?? "unit";
}

/** Napkins, wipes, pairs and "one in a mono-pack" are single items, not tablets, whatever form the name fell back to. */
function itemUnit(form: Form, s: string): PackUnit {
  if (/\b(?:tabs?|tablets?)\b/.test(s)) return "tablet";
  if (/\b(?:caps?|capsules?)\b/.test(s)) return "capsule";
  return form === "injection" || form === "infusion" ? "vial" : "unit";
}

/** A measured amount ("60 ml", "100gm", "1 kg", "2 L") in ml or g. */
function measured(s: string): { qty: number; unit: PackUnit } | null {
  const m = s.match(new RegExp(String.raw`(?:^|[^\d.])${NUM}\s*(ml|l|litre|liter|kg|gm|g|mg)(?![a-z])`));
  if (!m) return null;
  const n = Number(m[1]);
  switch (m[2]) {
    case "ml": return { qty: n, unit: "ml" };
    case "l": case "litre": case "liter": return { qty: n * 1000, unit: "ml" };
    case "kg": return { qty: n * 1000, unit: "g" };
    case "gm": case "g": return { qty: n, unit: "g" };
    default: return null; // "4mg/vial" is a strength, not a pack
  }
}

export function parsePackSize(unitSize: string, form: Form): PackInfo {
  const s = unitSize.toLowerCase().replace(/,/g, "").replace(/\s+/g, " ").replace(/pre-\s+/g, "pre-").trim();
  const unit = unitFor(form);
  const unreadable: PackInfo = { qty: null, unit, basis: "unreadable" };
  if (!s) return unreadable;

  // "4mg/vial": a strength written where the pack should be: one vial
  if (/^\d+(?:\.\d+)?\s*(?:mg|mcg|g|iu)\s*\/\s*(?:vial|amp|ampoule)/.test(s)) return { qty: 1, unit: "vial", basis: "implied" };

  // 10x10, 1 x 15, 5x2ml, 1x1 PFS: N packs of M. For liquids in ampoules the count is the ampoules.
  const grid = s.match(new RegExp(String.raw`^${NUM}\s*[x×]\s*${NUM}\s*(ml|gm|g)?`));
  if (grid) {
    const a = Number(grid[1]);
    const b = Number(grid[2]);
    if (grid[3] && /amp|vial|syringe|pfs/.test(s)) return { qty: a, unit: "vial", strips: a, basis: "stated" };
    if (grid[3] === "ml") return { qty: a * b, unit: "ml", strips: a, basis: "stated" };
    if (grid[3]) return { qty: a * b, unit: "g", strips: a, basis: "stated" };
    return { qty: a * b, unit, strips: a, basis: "stated" };
  }

  // "Five in Mono-Pack X 100" and "Four Strips in Mono-Pack": a multiple we can't turn into one number safely
  if (/\bx\s*\d+\s*$/.test(s) && new RegExp(`^${WORD_RE}\\b`).test(s)) return unreadable;
  if (/\bstrips?\b/.test(s) && !/\d\s*(?:tabs?|tablets?|caps?|capsules?)|pack size/.test(s)) return unreadable;
  if (/^kit$/.test(s) || /^screw-cap plastic container$/.test(s)) return unreadable;

  // combi packs: "Combipack of 6 Tablets", "Combikit of 20 Tablets"
  const combi = s.match(new RegExp(String.raw`combi(?:pack|kit)\s+of\s+${NUM}`));
  if (combi) return { qty: Number(combi[1]), unit: "tablet", basis: "stated" };

  // "Pack of 10 Sanitary Napkins", "Pack of 20 wipes", "Pack of 100 in a Zip Lock Bag"
  const packOf = s.match(new RegExp(String.raw`^pack of ${NUM}`));
  if (packOf) return { qty: Number(packOf[1]), unit: itemUnit(form, s), basis: "stated" };

  // "1 Strip in Foil Wrap Pack Size: 25's": the pack size is written out
  const packSize = s.match(new RegExp(String.raw`pack size:?\s*${NUM}`));
  if (packSize) return { qty: Number(packSize[1]), unit, basis: "stated" };

  // "strip of 10 tablets"
  const stripOf = s.match(new RegExp(String.raw`strip of ${NUM}`));
  if (stripOf) return { qty: Number(stripOf[1]), unit, basis: "stated" };

  // a measured amount: "60 ml bottle", "10gm tube", "1kg jar". Injections in ampoules are counted per vial instead.
  const meas = measured(s);
  if (meas) return { ...meas, basis: "stated" };

  // "10's", "10 tabs", "15 capsules", "10 nos", "10 pcs", "10 s in bottle"
  const count = s.match(new RegExp(String.raw`^${NUM}\s*(?:'s|’s|s\b|tabs?\b|tablets?\b|caps?\b|capsules?\b|vials?\b|amps?\b|ampoules?\b|sachets?\b|units?\b|nos?\b|pcs?\b|pieces?\b)?`));
  if (count) return { qty: Number(count[1]), unit, basis: "stated" };

  // "One in Mono-Pack", "Pair in Mono-Pack", "Three in Mono-Carton", "Pair"
  const word = s.match(new RegExp(`^(${WORD_RE})\\b`));
  if (word) return { qty: WORDS[word[1]], unit: itemUnit(form, s), basis: "stated" };

  // "Vial", "Vial & Wfi", "Vial with WFI and Transfer canula in Mono Carton", "Pre-filled syringe in mono blister"
  if (/^(?:vial|amp|ampoule|pre-filled syringe|prefilled syringe|syringe|cartridge|pen|bottle|tube|jar)\b/.test(s)) {
    return { qty: 1, unit: /vial|amp|syringe|cartridge|pen/.test(s) ? "vial" : unit, basis: "implied" };
  }
  return unreadable;
}
