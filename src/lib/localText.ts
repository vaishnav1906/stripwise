// Facts from the data files said in the reader's language: forms, packs, unit prices, treatment types. English is returned
// exactly as the source has it, and so is anything not recognised here: a pack is never guessed at.
import { DICTS, translate, unitName, type Lang } from "./i18n";
import { perUnitText, rupees } from "./money";
import type { Medicine } from "./types";

const known = (lang: Lang, key: string) => lang !== "en" && key in DICTS[lang];

/** "tablet" -> "टैबलेट" */
export function formName(lang: Lang, form: string): string {
  return known(lang, `form.${form}`) ? translate(lang, `form.${form}`) : form;
}

/** The official list's own heading ("Antibiotics"); the rarer ones stay in English */
export function groupName(lang: Lang, group: string): string {
  const key = `group.${group.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")}`;
  return known(lang, key) ? translate(lang, key) : group;
}

const HOLDER = /^(strip|bottle|vial|tube|packet|box|ampoule|prefilled syringe) of (\d+(?:\.\d+)?)\s*(ml|gm|g)?\b\s*(.*)$/i;
const UNIT: Record<string, string> = { ml: "ml", gm: "g", g: "g" };

/** "strip of 15 tablets" -> "15 गोलियों की स्ट्रिप". A release label is kept as printed: "strip of 10 tablet sr" -> "10 गोलियों की स्ट्रिप (SR)" */
export function packText(lang: Lang, pack: string): string {
  if (lang === "en") return pack;
  const s = pack.trim();
  const amount = (n: string, unit: string) => `${n} ${unitName(lang, UNIT[unit.toLowerCase()])}`;
  const plain = s.match(/^(\d+(?:\.\d+)?)\s*('s|ml|gm|g)$/i);
  if (plain) return plain[2] === "'s" ? translate(lang, "pack.pieces", { n: plain[1] }) : amount(plain[1], plain[2]);
  const m = s.match(HOLDER);
  if (!m) return pack;
  const [, holder, n, unit, rest] = m;
  const solid = unit ? null : rest.match(/^(tablet|capsule)s?(?:\s+([a-z]{2,3}))?$/i);
  const holding = (what: string) => translate(lang, `pack.${holder.toLowerCase().replace(" ", "-")}`, { what });
  if (solid) {
    const kind = solid[1].toLowerCase();
    const label = solid[2] ? ` (${solid[2].toUpperCase()})` : "";
    return holding(n === "1" ? `1 ${unitName(lang, kind)}` : translate(lang, `pack.${kind}s`, { n })) + label;
  }
  const form = formName(lang, rest.toLowerCase());
  return holding([unit ? amount(n, unit) : n, form === rest.toLowerCase() ? rest : form].filter(Boolean).join(" "));
}

/** "₹0.91 per tablet" -> "₹0.91 प्रति गोली" */
export function perUnitLabel(lang: Lang, perUnit: number | null, unit: Medicine["packUnit"]): string {
  const en = perUnitText(perUnit, unit);
  if (lang === "en" || perUnit === null) return en;
  return translate(lang, "tiers.perUnit", { price: en.split(" ")[0], unit: unitName(lang, unit) });
}

/** An official generic's price for its pack */
export function priceText(lang: Lang, m: Medicine): string {
  return m.mrp > 0 ? translate(lang, "tiers.for", { price: rupees(m.mrp), pack: packText(lang, m.unitSize) }) : translate(lang, "price.processing");
}
