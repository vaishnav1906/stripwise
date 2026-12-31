// The normaliser gate. EVERY row from EVERY source goes through the same parser as the app. A row is let into the
// equivalence index only when its ingredients, every strength, its form and its pack are read with confidence.
// Anything less goes to the quarantine log with a reason, and is never offered as an equivalent.
import { canonicalKey } from "../../src/lib/canonical";
import { isInsulin } from "../../src/lib/flags";
import { findRelease, findRoute, insulinPerMl, parseMedicine, SEVERAL_MODIFIED } from "../../src/lib/normalise";
import { parsePackSize, unitBasis } from "../../src/lib/pack";
import { corroborate } from "./corroborate";
import { banFor, loadBanned, type BannedRule } from "./banned";

/** Fixed-dose combinations prohibited in India: never let into any comparison (loaded once) */
let BANNED: BannedRule[] | null = null;
import { readFileSync } from "node:fs";

/** Release B: products held until a pack label or a qualified reviewer settles their identity or scope
 *  (data/curated/held-pending-verification.json), matched by exact name and manufacturer */
let HELD: Set<string> | null = null;
const heldKey = (name: string, maker?: string) => `${name.trim().toLowerCase()}|${(maker ?? "").trim().toLowerCase()}`;
export function heldPendingVerification(path = "data/curated/held-pending-verification.json"): Set<string> {
  const file = JSON.parse(readFileSync(path, "utf8")) as { items: { name: string; manufacturer: string }[] };
  return new Set(file.items.map((i) => heldKey(i.name, i.manufacturer)));
}
import type { Quarantined, QuarantineReason, Sku, SourceRow } from "./types";

const SOLVENT_WORD = /\b(?:solvent|diluent)\b/i;
const SOLVENT_KIT = /\b(?:powder|lyophili[sz]ed)\b[^,]*\b(?:and|&|with|\+)\s*(?:solvent|diluent)\b|\bwith\s+(?:solvent|diluent)\b/i;
const PARENTERAL_PACK = /\b(?:vial|ampoule|injection)/i;

export type GateResult ={ ok: true; sku: Sku } | { ok: false; quarantined: Quarantined };

/** A salt name we can trust: letters, at least 3 of them, and not a leftover of noise like "x" or "and". */
function trustworthySalt(salt: string): boolean {
  return /[a-z]{3,}/.test(salt) && !/^(?:and|with|plus|of|in|the|each|tablet|capsule|injection|syrup)$/.test(salt);
}

export function gateRow(row: SourceRow): GateResult {
  const reasons: QuarantineReason[] = [];
  if (!row.name.trim()) reasons.push("MISSING_NAME");
  if (row.discontinued) reasons.push("DISCONTINUED");

  const parsed = parseMedicine(row.composition || row.name, row.formHint);
  // catalogues often say "SR" or "Gastro-resistant" only in the product name, not in the composition column
  // (and catalogues put it on the pack label too: "strip of 10 tablet sr")
  if (row.composition && row.composition !== row.name) {
    const fromName = findRelease(row.name);
    const fromLabel = findRelease(row.unitSize);
    const stated = fromName !== "immediate" ? fromName : fromLabel;
    if (fromName !== "immediate" && fromLabel !== "immediate" && fromName !== fromLabel) reasons.push("AMBIGUOUS_RELEASE");
    else if (stated !== "immediate") {
      if (parsed.release === "immediate") parsed.release = stated;
      else if (parsed.release !== stated) reasons.push("AMBIGUOUS_RELEASE");
    }
    // "OD" (once daily) is often, but not always, an extended-release tablet: we can't tell which
    if (/\bOD\b/.test(row.name) && parsed.release === "immediate") reasons.push("AMBIGUOUS_RELEASE");
  }
  // divalproex and mesalazine come in more than one modified-release form: a listing that doesn't say which can't be compared
  if (parsed.release === "immediate" && ["tablet", "capsule", "granules", "sachet", "other"].includes(parsed.form) && parsed.components.some((c) => SEVERAL_MODIFIED.has(c.salt)) && !reasons.includes("AMBIGUOUS_RELEASE")) {
    reasons.push("AMBIGUOUS_RELEASE");
  }
  // the catalogue gives an insulin mixture's strength per ml only in its name
  insulinPerMl(parsed, row.name);
  if (parsed.components.length === 0 || !parsed.components.every((c) => trustworthySalt(c.salt))) reasons.push("AMBIGUOUS_SALT");
  // a combination from a source that may have dropped a third ingredient must be confirmed by the product name
  if (row.compositionMaybeTruncated && parsed.components.length >= 2) {
    const check = corroborate(row.name, parsed);
    if (check === "truncated") reasons.push("TRUNCATED_COMPOSITION");
    else if (check === "unverified") reasons.push("UNVERIFIED_COMBINATION");
  }
  // "Respik Plus" listed as risperidone alone, while "Sizodon Plus" is risperidone + trihexyphenidyl: a single
  // ingredient under a "Plus" name may be a combination the source didn't record
  if (row.composition && row.composition !== row.name && parsed.components.length === 1 && /\bplus\b/i.test(row.name)) {
    reasons.push("NAME_SUGGESTS_COMBINATION");
  }
  // "Xsulin 30/70" recorded as plain insulin: a mixture whose parts the source left out
  if (row.composition !== row.name && parsed.components.length === 1 && isInsulin(parsed.components[0].salt) && /\b\d\d\/\d\d\b/.test(row.name)) {
    reasons.push("NAME_SUGGESTS_COMBINATION");
  }
  // forms the parser has no exact word for (pessaries, gummies, kits, wafers ...) look like tablets but aren't
  if (/rapitab|\bwafer|pessar|gumm(?:y|ies)|\bkit\b|aplicap|transhaler|transcaps?|respicaps?|diskettes?|diskus|pastilles?|nano\s*shots?|oral\s*jelly/i.test(`${row.name} ${row.unitSize}`)) {
    reasons.push("AMBIGUOUS_FORM");
  }
  // the route is usually only in the product name or on the pack label ("Ciprovit Ear Drop", "bottle of 5 ml Eye Drop")
  if (!parsed.route) {
    const route = findRoute(`${row.name} ${row.unitSize}`, parsed.form);
    if (route) parsed.route = route;
  }
  // drops whose label doesn't say eye, ear, nose or oral could be any of them: never compared
  if (parsed.form === "drops" && !parsed.route) reasons.push("AMBIGUOUS_ROUTE");
  // a solvent or diluent sold on its own is not the medicine it is meant for ("Solvent for Docetaxel 120 mg"); a kit of
  // "powder and solvent" is the medicine and stays
  if (SOLVENT_WORD.test(row.name) && !SOLVENT_KIT.test(row.name)) {
    reasons.push("SOLVENT_ONLY");
  }
  HELD ??= heldPendingVerification();
  if (HELD.has(heldKey(row.name, row.manufacturer))) reasons.push("HELD_PENDING_VERIFICATION");
  BANNED ??= loadBanned();
  const ban = banFor(parsed, BANNED);
  if (ban?.kind === "banned") reasons.push(ban.rule.salts.length === 1 ? "BANNED_SINGLE" : "BANNED_FDC");
  const key = canonicalKey(parsed);
  if (key === null && !reasons.includes("AMBIGUOUS_SALT") && !reasons.includes("AMBIGUOUS_ROUTE")) reasons.push("MISSING_STRENGTH");

  const read = parsePackSize(row.unitSize, parsed.form);
  let pack = unitBasis(parsed, read);
  if (pack.qty === null && read.containers && parsed.components.every((c) => isInsulin(c.salt))) {
    // "packet of 3 cartridges", with "3ml" in the name; if the volume isn't given, a price per cartridge, which is never
    // compared with one per ml
    const each = Number(row.name.match(/(\d+(?:\.\d+)?)\s*ml\b/i)?.[1]);
    pack = each > 0 ? { qty: read.containers * each, unit: "ml" } : { qty: read.containers, unit: "vial" };
  }
  if (pack.qty === null || !(pack.qty > 0)) reasons.push("UNPARSED_PACK");
  // "Merocare 250mg Injection | vial of 250 injections": a pack count equal to the strength, 50 or more, is the
  // strength misread as a count
  const only = parsed.components.length === 1 ? parsed.components[0].strength : undefined;
  if (pack.qty !== null && pack.qty >= 50 && only && only.value === pack.qty && PARENTERAL_PACK.test(row.unitSize) && !reasons.includes("UNPARSED_PACK")) {
    reasons.push("UNPARSED_PACK");
  }

  if (reasons.length > 0 || key === null || pack.qty === null) {
    return {
      ok: false,
      quarantined: {
        source: row.source,
        sourceName: row.sourceName,
        rowNumber: row.rowNumber,
        id: row.id,
        name: row.name,
        composition: row.composition,
        unitSize: row.unitSize,
        reasons,
      },
    };
  }
  return {
    ok: true,
    sku: {
      id: row.id,
      source: row.source,
      name: row.name,
      manufacturer: row.manufacturer,
      chain: row.chain,
      parsed,
      canonicalKey: key,
      unitSize: row.unitSize,
      unitCount: pack.qty,
      unitType: pack.unit,
      mrp: row.mrp,
      unitPrice: row.mrp > 0 ? Math.round((row.mrp / pack.qty) * 10000) / 10000 : null,
      drugCode: row.drugCode,
      sourceName: row.sourceName,
      sourceDate: row.sourceDate,
      // a category ban that needs a reviewer's judgement: listed, but never compared or given a saving
      // a single-drug rule is marked "single:" so the app explains it as a medicine, not a combination
      ...(ban?.kind === "review" ? { review: `${ban.rule.salts.length === 1 ? "single:" : ""}${ban.rule.notification} (${ban.rule.date})` } : {}),
    },
  };
}
