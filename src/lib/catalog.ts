import { canonicalKey } from "./canonical";
import { flagsFor } from "./flags";
import { DEVICE_GROUP, formOf, parseMedicine } from "./normalise";
import { parsePackSize, unitBasis } from "./pack";
import type { DataFile, Medicine } from "./types";

/**
 * The official list files thyroxine under "Anti-Thyroid", together with carbimazole and methimazole. Those reduce the
 * thyroid's hormone; thyroxine IS that hormone, so on its card the label said the opposite of what it does. Shown as
 * "Thyroid hormone" instead (deep QA, D4). No other official group name is changed.
 */
function groupOf(official: string, salts: string[]): string {
  return official === "Anti-Thyroid" && salts.every((s) => /^(?:levo)?thyroxine\b|^liothyronine\b/.test(s)) ? "Thyroid hormone" : official;
}

/** Builds the full list of medicines from the compact data file (parses every official name). */
export function buildCatalog(data: DataFile): Medicine[] {
  return data.rows.map(([drugCode, name, unitSize, mrp, groupIndex]) => {
    const parsed = parseMedicine(name, formOf(name, unitSize, data.groups[groupIndex] === DEVICE_GROUP));
    const pack = unitBasis(parsed, parsePackSize(unitSize, parsed.form));
    const perUnit = mrp > 0 && pack.qty ? Math.round((mrp / pack.qty) * 10000) / 10000 : null;
    return {
      id: `ja-${drugCode}`,
      drugCode,
      name,
      group: groupOf(data.groups[groupIndex] ?? "Other", parsed.components.map((c) => c.salt)),
      parsed,
      canonicalKey: canonicalKey(parsed),
      unitSize,
      packQty: pack.qty,
      packUnit: pack.unit,
      mrp,
      perUnit,
      flags: flagsFor(parsed, mrp),
    };
  });
}

export function groupCounts(catalog: Medicine[]) {
  // the official list writes some groups two ways ("Anti-Viral", "Anti-viral"): one row, under the commoner spelling
  const spelt = new Map<string, number>();
  for (const m of catalog) spelt.set(m.group, (spelt.get(m.group) ?? 0) + 1);
  const map = new Map<string, { group: string; total: number; priced: number; forms: Map<string, number> }>();
  for (const m of catalog) {
    const key = m.group.toLowerCase();
    const row = map.get(key) ?? { group: m.group, total: 0, priced: 0, forms: new Map() };
    if (spelt.get(m.group)! > spelt.get(row.group)!) row.group = m.group;
    row.total += 1;
    if (m.mrp > 0) row.priced += 1;
    row.forms.set(m.parsed.form, (row.forms.get(m.parsed.form) ?? 0) + 1);
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total || a.group.localeCompare(b.group));
}
