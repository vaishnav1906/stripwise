// The normaliser gate. EVERY row from EVERY source goes through the same parser as the app. A row is let into the
// equivalence index only when its ingredients, every strength, its form and its pack are read with confidence.
// Anything less goes to the quarantine log with a reason, and is never offered as an equivalent.
import { canonicalKey } from "../../src/lib/canonical";
import { findRelease, parseMedicine } from "../../src/lib/normalise";
import { parsePackSize } from "../../src/lib/pack";
import type { Quarantined, QuarantineReason, Sku, SourceRow } from "./types";

export type GateResult = { ok: true; sku: Sku } | { ok: false; quarantined: Quarantined };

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
  if (row.composition && row.composition !== row.name) {
    const fromName = findRelease(row.name);
    if (fromName !== "immediate") {
      if (parsed.release === "immediate") parsed.release = fromName;
      else if (parsed.release !== fromName) reasons.push("AMBIGUOUS_RELEASE");
    }
  }
  if (parsed.components.length === 0 || !parsed.components.every((c) => trustworthySalt(c.salt))) reasons.push("AMBIGUOUS_SALT");
  const key = canonicalKey(parsed);
  if (key === null && !reasons.includes("AMBIGUOUS_SALT")) reasons.push("MISSING_STRENGTH");

  const pack = parsePackSize(row.unitSize, parsed.form);
  if (pack.qty === null || !(pack.qty > 0)) reasons.push("UNPARSED_PACK");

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
    },
  };
}
