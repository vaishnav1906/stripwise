// Reads the pack size printed on a medicine ("10's", "1x15", "10x10", "60 ml bottle", "Vial", "Pair in Mono-Pack").
// The goal is an honest number of single units (tablets, capsules, ml, g, vials ...) so price per unit is right.
// When a pack can't be read with confidence we return null rather than guess: a wrong count means a wrong saving.
import type { Form, PackUnit, Parsed } from "./types";

export type PackInfo = {
  /** Total single units in the pack: 100 tablets for "10x10", 60 for "60 ml". null when it can't be read. */
  qty: number | null;
  unit: PackUnit;
  /** "10x10" -> 10 strips of 10. Present only when the text says so. */
  strips?: number;
  /** Injections and infusions: how many vials / ampoules / syringes / bags */
  containers?: number;
  /** Injections and infusions: total volume in ml, when the pack says it */
  volumeMl?: number;
  /** How it was read: "stated" is written out; "implied" is the natural count (a "Vial" is one vial). */
  basis: "stated" | "implied" | "unreadable";
};

const INJECTABLE = new Set<Form>(["injection", "infusion"]);
/** Forms sold by volume or weight: their pack must say how many ml or g */
const MEASURED_FORMS = new Set<Form>(["syrup", "suspension", "solution", "drops", "emulsion", "liquid", "mouthwash", "cream", "ointment", "gel", "lotion", "shampoo"]);
const CONTAINER =
  "strip|bottle|box|packet|pack|vial|ampoule|amp|tube|jar|prefilled syringe|pre-filled syringe|syringe|sachet|can|pouch|tin|carton|bag|cartridge|pen|dropper bottle|container|blister|respule|kit";

/**
 * The unit to compare prices in. Injections dosed per container ("ceftriaxone 1000 mg") are compared per vial;
 * injections and infusions given as a concentration ("75 mg/ml") are compared per ml, and only when the volume is known.
 */
export function unitBasis(parsed: Parsed, pack: PackInfo): { qty: number | null; unit: PackUnit } {
  if (INJECTABLE.has(parsed.form)) {
    const concentration = parsed.components.some((c) => c.strength?.per || c.strength?.unit.startsWith("%")) || Boolean(parsed.total?.per);
    if (concentration) return pack.volumeMl ? { qty: pack.volumeMl, unit: "ml" } : { qty: null, unit: "ml" };
    return pack.containers ? { qty: pack.containers, unit: "vial" } : { qty: null, unit: "vial" };
  }
  // a spray dosed per spray ("50 mcg") is compared per dose: a bottle's ml doesn't say how many sprays it holds
  if (parsed.form === "spray") {
    const concentration = parsed.components.every((c) => c.strength?.per || c.strength?.unit.startsWith("%"));
    if (!concentration && pack.unit !== "dose") return { qty: null, unit: "dose" };
  }
  return { qty: pack.qty, unit: pack.unit };
}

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
  const m = s.match(new RegExp(String.raw`(?:^|[^\d.])${NUM}\s*(ml|ltr|l|litre|liter|kg|gms|gm|g|mg)(?![a-z])`));
  if (!m) return null;
  const n = Number(m[1]);
  switch (m[2]) {
    case "ml": return { qty: n, unit: "ml" };
    case "l": case "ltr": case "litre": case "liter": return { qty: n * 1000, unit: "ml" };
    case "kg": return { qty: n * 1000, unit: "g" };
    case "gms": case "gm": case "g": return { qty: n, unit: "g" };
    default: return null; // "4mg/vial" is a strength, not a pack
  }
}

export function parsePackSize(unitSize: string, form: Form): PackInfo {
  const s = unitSize.toLowerCase().replace(/,/g, "").replace(/\s+/g, " ").replace(/pre-\s+/g, "pre-").trim();
  const unit = unitFor(form);
  const unreadable: PackInfo = { qty: null, unit, basis: "unreadable" };
  if (!s) return unreadable;

  // inhalers are compared per dose: "1 inhaler" of 120 puffs and one of 200 puffs are not the same amount
  if (form === "spray" && /\d\s*(?:mdi|md|metered\s*doses?|doses?|sprays?|actuations?)\b/.test(s)) {
    const d = s.match(new RegExp(String.raw`${NUM}\s*(?:mdi|md|metered\s*doses?|doses?|sprays?|actuations?)\b`));
    if (d && Number(d[1]) >= 10) return { qty: Number(d[1]), unit: "dose", basis: "stated" };
  }
  if (form === "inhaler") {
    const doses = s.match(new RegExp(String.raw`${NUM}\s*(?:mdi|md|metered\s*doses?|doses?|puffs?|actuations?)\b`));
    // "200 MD" is 200 doses; "packet of 1 mdi inhaler" is one device with an unknown number of doses
    if (doses && Number(doses[1]) >= 10) return { qty: Number(doses[1]), unit: "dose", basis: "stated" };
    if (doses) return unreadable;
    // rotacaps and respules are one dose each: "30's", "60 s in container", "packet of 30 rotacaps", "2 ml respules"
    const caps = s.match(new RegExp(String.raw`^(?:(?:${CONTAINER})s? of )?${NUM}\s*(?:'s|’s|s\b|rotacaps?|respules?|capsules?|transpules?|nebulisers?|nexcaps?|instacaps?|redicaps?)`));
    if (caps) return { qty: Number(caps[1]), unit: "dose", basis: "stated" };
    // an inhaled medicine sold as just "2 ml" is a single nebuliser respule
    if (/^\d+(?:\.\d+)?\s*ml\b(?!.*\b(?:bottle|vial)\b)/.test(s)) return { qty: 1, unit: "dose", basis: "stated" };
    return unreadable;
  }

  // "4mg/vial": a strength written where the pack should be: one vial
  if (/^\d+(?:\.\d+)?\s*(?:mg|mcg|g|iu)\s*\/\s*(?:vial|amp|ampoule)/.test(s)) return { qty: 1, unit: "vial", containers: 1, basis: "implied" };

  // 10x10, 1 x 15, 5x2ml, 1x1 PFS: N packs of M. For liquids in ampoules the count is the ampoules.
  const grid = s.match(new RegExp(String.raw`^${NUM}\s*[x×]\s*${NUM}\s*(ml|gm|g)?`));
  if (grid) {
    const a = Number(grid[1]);
    const b = Number(grid[2]);
    if (/amp|vial|syringe|pfs/.test(s) || INJECTABLE.has(form)) {
      return { qty: a, unit: "vial", strips: a, containers: a, ...(grid[3] === "ml" ? { volumeMl: a * b } : {}), basis: "stated" };
    }
    if (grid[3] === "ml") return { qty: a * b, unit: "ml", strips: a, basis: "stated" };
    if (grid[3]) return { qty: a * b, unit: "g", strips: a, basis: "stated" };
    return { qty: a * b, unit, strips: a, basis: "stated" };
  }

  // "strip of 10 soft gelatin capsules", "vial of 2 ml injection", "box of 5 injection", "bottle of 100 ml syrup"
  const ofN = s.match(new RegExp(String.raw`^(?:${CONTAINER})s? of ${NUM}\s*(ml|ltr|l|litre|liter|gms|gm|g|kg)?(?![a-z])`));
  if (ofN) {
    const n = Number(ofN[1]);
    const injectable = INJECTABLE.has(form) || (/inject/.test(s) && !MEASURED_FORMS.has(form));
    if (ofN[2]) {
      const m = measured(`${n} ${ofN[2]}`);
      if (!m) return unreadable;
      // one container holding a measured amount
      if (injectable) return { qty: 1, unit: "vial", containers: 1, ...(m.unit === "ml" ? { volumeMl: m.qty } : {}), basis: "stated" };
      // "packet of 1 gm Sachet", "sachet of 5.9 gm Powder": one sachet (the strength is per sachet)
      if ((form === "sachet" || form === "granules" || form === "powder") && /sachet/.test(s)) return { qty: 1, unit: "sachet", basis: "stated" };
      // "strip of 60 ml Tablet": a solid dose measured in ml or g is a broken label, not a pack size. Nor is a form we don't
      // know compared by weight: a soap, a face wash and a mouth paste can hold the same ingredient at the same strength
      if (form === "tablet" || form === "capsule" || form === "other") return unreadable;
      return { ...m, basis: "stated" };
    }
    if (injectable) return { qty: n, unit: "vial", containers: n, basis: "stated" };
    if (MEASURED_FORMS.has(form)) return unreadable; // "packet of 1 Eye Drop", "tube of 1 Gel": how many ml or g?
    const rest = s.slice(ofN[0].length);
    // "strip of 10 tablets" -> tablets; "pack of 10 sanitary napkins" -> single items, whatever form the name fell back to
    const itemUnitHere: PackUnit = (form === "tablet" || form === "capsule") && (/tab|cap/.test(rest) || rest.trim() === "") ? unit : /\btab|caplet/.test(rest) ? "tablet" : /cap/.test(rest) ? "capsule" : /sachet/.test(rest) ? "sachet" : rest.trim() === "" ? unit : "unit";
    return { qty: n, unit: itemUnitHere, basis: "stated" };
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

  // "1gm Sachet" is one sachet (the strength is per sachet)
  if ((form === "sachet" || form === "granules" || form === "powder") && /\bsachets?\b/.test(s) && !/\bof\b/.test(s)) {
    const n = s.match(new RegExp(String.raw`^${NUM}\s*sachets?`));
    return { qty: n ? Number(n[1]) : 1, unit: "sachet", basis: n ? "stated" : "implied" };
  }
  // a measured amount: "60 ml bottle", "10gm tube", "1kg jar". "2 ml Vial" is one container of 2 ml.
  const meas = measured(s);
  if (meas) {
    if (/vial|amp|syringe|pfs|cartridge/.test(s) || INJECTABLE.has(form)) {
      return { ...meas, containers: 1, ...(meas.unit === "ml" ? { volumeMl: meas.qty } : {}), basis: "stated" };
    }
    return { ...meas, basis: "stated" };
  }

  // "10's", "10 tabs", "15 capsules", "10 nos", "10 pcs", "10 s in bottle"
  const count = s.match(new RegExp(String.raw`^${NUM}\s*(?:'s|’s|s\b|tabs?\b|tablets?\b|caps?\b|capsules?\b|vials?\b|amps?\b|ampoules?\b|sachets?\b|units?\b|nos?\b|pcs?\b|pieces?\b)?`));
  if (count) {
    const n = Number(count[1]);
    return INJECTABLE.has(form) ? { qty: n, unit: "vial", containers: n, basis: "stated" } : { qty: n, unit, basis: "stated" };
  }

  // "One in Mono-Pack", "Pair in Mono-Pack", "Three in Mono-Carton", "Pair"
  const word = s.match(new RegExp(`^(${WORD_RE})\\b`));
  if (word) {
    const n = WORDS[word[1]];
    const u = itemUnit(form, s);
    return u === "vial" ? { qty: n, unit: u, containers: n, basis: "stated" } : { qty: n, unit: u, basis: "stated" };
  }

  // "Vial", "Vial & Wfi", "Vial with WFI and Transfer canula in Mono Carton", "Pre-filled syringe in mono blister"
  if (/^(?:vial|amp|ampoule|pre-filled syringe|prefilled syringe|syringe|cartridge|pen|bottle|tube|jar)\b/.test(s)) {
    const container = /vial|amp|syringe|cartridge|pen/.test(s);
    return container ? { qty: 1, unit: "vial", containers: 1, basis: "implied" } : { qty: 1, unit, basis: "implied" };
  }
  return unreadable;
}
