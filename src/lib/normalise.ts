// Turns a medicine name or the composition printed on a strip into a structured, comparable form.
// Official names look like "Aceclofenac 100mg and Paracetamol 325mg Tablets" or "Pregabalin Capsules IP 75 mg";
// a strip says things like "PANTOPRAZOLE-40MG" or "Paracetamol 500 mg". Both end up as the same structure.
import { isInsulin } from "./flags";
import { parsePackSize } from "./pack";
import type { Component, Form, PackUnit, Parsed, Release, Route, Strength } from "./types";

// ---------------------------------------------------------------- strengths

const UNIT: Record<string, string> = {
  mg: "mg", g: "g", gm: "g", mcg: "mcg", "µg": "mcg", "μg": "mcg", ug: "mcg", iu: "iu", "i.u": "iu", "i.u.": "iu",
  unit: "unit", units: "unit", ml: "ml", "%": "%", meq: "meq", mmol: "mmol",
};

const STRENGTH_RE = new RegExp(
  String.raw`(\d+(?:\.\d+)?)\s*(?:(mg|mcg|µg|μg|ug|gm|g|iu|i\.u\.?|units?|ml|meq|mmol)(?![a-z])|(%))` +
    String.raw`(?:\s*(?:\/|\bper\b)\s*(\d+(?:\.\d+)?)?\s*(ml|g|mg|dose|puff|actuation|spray|tablet|capsule|sachet)(?![a-z]))?` +
    String.raw`(?:\s*(w\/w|w\/v|v\/v))?`,
  "gi",
);

function strengthFrom(m: RegExpMatchArray): Strength {
  let value = Number(m[1]);
  const raw = (m[2] ?? m[3]).toLowerCase();
  let unit = UNIT[raw] ?? raw;
  const perUnit = m[5]?.toLowerCase();
  if (unit === "%" && m[6]) unit = `% ${m[6].toLowerCase()}`;
  if (unit === "g" && !perUnit) {
    value = Math.round(value * 1000 * 1e6) / 1e6; // keep every mass in milligrams so 1 g equals 1000 mg
    unit = "mg";
  }
  const strength: Strength = { value, unit };
  if (perUnit) strength.per = { value: m[4] ? Number(m[4]) : 1, unit: perUnit };
  return strength;
}

/** All strengths found in a piece of text, in order. */
export function findStrengths(text: string): Strength[] {
  const clean = text.replace(/(?<=\d),(?=\d)/g, ""); // 6,00,000 IU -> 600000 IU
  return [...clean.matchAll(STRENGTH_RE)].map(strengthFrom);
}

export function formatStrength(s: Strength): string {
  const num = (n: number) => String(Math.round(n * 1e6) / 1e6);
  const per = s.per ? `/${s.per.value === 1 ? "" : num(s.per.value) + " "}${s.per.unit}` : "";
  return `${num(s.value)} ${s.unit}${per}`;
}

export function sameStrength(a?: Strength, b?: Strength): boolean {
  if (!a || !b) return false;
  return comparableStrength(a) === comparableStrength(b);
}

const round9 = (n: number) => Math.round(n * 1e9) / 1e9;

/** One number for the same quantity in mg, mcg or g; null for units that aren't a mass (IU, ml, %). Check, search and
 *  the equivalence keys all use this one rule. */
export function massInMg(value: number, unit: string): number | null {
  const per = { mg: 1, mcg: 0.001, g: 1000 }[unit];
  return per === undefined ? null : round9(value * per);
}

/**
 * The mass strengths in a text written the other ways a name may print them: "levothyroxine 0.05 mg" ->
 * "levothyroxine 50 mcg", "meropenem 1000mg" -> "meropenem 1 g". Empty when the text has none. Grams are offered only
 * from 0.1 g up: nobody prints 0.00005 g.
 */
export function otherMassUnits(text: string): string[] {
  const written = (to: "mg" | "mcg" | "g" | "gm") =>
    text.replace(/(\d+(?:\.\d+)?)\s*(mg|mcg|gm?)(?![a-z])/gi, (all, n: string, unit: string) => {
      const mg = massInMg(Number(n), unit.toLowerCase().replace("gm", "g"))!;
      if (to === "mcg") return `${round9(mg * 1000)} mcg`;
      return to === "mg" ? `${mg} mg` : mg >= 100 ? `${round9(mg / 1000)} ${to}` : all;
    });
  const plain = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  return [...new Map((["mg", "mcg", "g", "gm"] as const).map((u) => [plain(written(u)), written(u)])).entries()].filter(([k]) => k !== plain(text)).map(([, v]) => v);
}

/** 500 mcg equals 0.5 mg and 125 mg/5 ml equals 25 mg/ml: the same quantity written two ways. */
export function comparableStrength(s: Strength): string {
  let value = s.value;
  let unit = s.unit;
  const mg = massInMg(value, unit);
  if (mg !== null) {
    value = mg;
    unit = "mg";
  }
  if (s.per) {
    value /= s.per.value || 1;
    unit = `${unit}/${s.per.unit}`;
  }
  return `${Math.round(value * 1e9) / 1e9} ${unit}`;
}

// ---------------------------------------------------------------- names of the active ingredients

export const SALT_SYNONYMS: Record<string, string> = {
  amoxycillin: "amoxicillin", acetaminophen: "paracetamol", "clavulanic acid": "potassium clavulanate",
  clavulanate: "potassium clavulanate", "clavulanate potassium": "potassium clavulanate", ciclosporin: "cyclosporine", cyclosporin: "cyclosporine", thyroxine: "levothyroxine",
  // "Thyroxine Sodium Tablets IP" is the Indian Pharmacopoeia name for levothyroxine sodium
  "thyroxine sodium": "levothyroxine", "levo thyroxine": "levothyroxine", "levo thyroxine sodium": "levothyroxine",
  "vitamin d3": "cholecalciferol", colecalciferol: "cholecalciferol", frusemide: "furosemide",
  albuterol: "salbutamol", glyburide: "glibenclamide", rifampin: "rifampicin", adrenaline: "epinephrine",
  // the official list has one pen named only "Glargine 100 IU": without this it carried no insulin caution
  glargine: "insulin glargine",
  "vitamin c": "ascorbic acid", "vitamin b12": "cyanocobalamin", "vitamin b6": "pyridoxine",
};

/** Salt words that are dropped for every medicine (they never change what the medicine is). */
const ALWAYS_DROPPED = /\b(hydrochloride|hcl|dihydrochloride|monohydrate|dihydrate|trihydrate|hemihydrate|anhydrous)\b/g;

/** For these, the salt word on the label (sodium, calcium ...) doesn't change the strength or the medicine. */
const SALT_INSENSITIVE = new Set([
  "pantoprazole", "esomeprazole", "rabeprazole", "atorvastatin", "rosuvastatin", "amlodipine", "losartan",
  "levothyroxine", "montelukast", "telmisartan", "olmesartan", "pitavastatin", "simvastatin", "pravastatin",
]);
const SALT_WORDS = /\b(sodium|potassium|calcium|magnesium|besylate|besilate|maleate|sesquihydrate)\b/g;

/** A salt word typed after an ingredient that doesn't change the medicine ("amlodipine besilate" is amlodipine,
 *  "metformin hydrochloride" is metformin): search may treat it as optional. "diclofenac potassium" is not. */
export function isOptionalSaltWord(ingredient: string, word: string): boolean {
  const w = word.toLowerCase();
  if (/^(hydrochloride|hcl|dihydrochloride|monohydrate|dihydrate|trihydrate|hemihydrate|anhydrous)$/.test(w)) return true;
  return SALT_INSENSITIVE.has(ingredient.toLowerCase()) && /^(sodium|potassium|calcium|magnesium|besylate|besilate|maleate|sesquihydrate)$/.test(w);
}

export function canonicalSalt(raw: string): string {
  let s = raw.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9+ ]+/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(ALWAYS_DROPPED, " ").replace(/\s+/g, " ").trim();
  const base = s.split(" ")[0];
  if (SALT_INSENSITIVE.has(base)) s = s.replace(SALT_WORDS, " ").replace(/\s+/g, " ").trim();
  return SALT_SYNONYMS[s] ?? s;
}

// ---------------------------------------------------------------- forms and release types

export const FORMS: [RegExp, Form][] = [
  // oral films and mouth-dissolving strips: a different form from tablets ("Ondansetron 4mg Oral Disintegrating Strips")
  [/\b(?:oral(?:ly)?\s+)?(?:disintegrating|dissolving)\s+(?:strips?|films?)\b|\boral\s+(?:thin\s+)?films?\b/i, "film"],
  [/\b(?:eye|ear|nasal|oral)?\s*drops?\b/i, "drops"],
  [/\binjections?\b|\binj\b\.?|\binection\b/i, "injection"], // "Cefepime 250 Mg Inection", as the official list prints it
  [/\binfusions?\b/i, "infusion"],
  [/\btablets?\b|\btabs?\b/i, "tablet"],
  [/\bcapsules?\b|\bcaps?\b|\bcapulses\b/i, "capsule"], // "Cyclosporin Capulses", likewise
  [/\bsyrups?\b/i, "syrup"],
  [/\bsuspensions?\b/i, "suspension"],
  [/\bsolutions?\b/i, "solution"],
  [/\bointments?\b/i, "ointment"],
  [/\bcreams?\b/i, "cream"],
  [/\bgels?\b/i, "gel"],
  [/\blotions?\b/i, "lotion"],
  [/\bsachets?\b/i, "sachet"],
  [/\bgranules?\b/i, "granules"],
  [/\boral rehydration salts?\b|\bpowders?\b/i, "powder"],
  [/\binhal(?:er|ers|ation)\b|\brotacaps?\b|\brespules?\b/i, "inhaler"],
  [/\bsuppositor(?:y|ies)\b/i, "suppository"],
  [/\blozenges?\b/i, "lozenge"],
  [/\bemulsions?\b/i, "emulsion"],
  [/\bsprays?\b/i, "spray"],
  [/\bshampoo\b/i, "shampoo"],
  [/\bmouth\s?wash\b|\bgargle\b/i, "mouthwash"],
  [/\bpatch(?:es)?\b/i, "patch"],
  [/\bliquid\b/i, "liquid"],
];

/** The form named in the text, and where in the text it starts. */
export function findForm(text: string): { form: Form; index: number } | null {
  let best: { form: Form; index: number } | null = null;
  for (const [re, form] of FORMS) {
    const m = re.exec(text);
    if (m && (best === null || m.index < best.index)) best = { form, index: m.index };
  }
  return best;
}

const RELEASE: [RegExp, Release][] = [
  // misspellings seen in the sources count too ("sustained relase", "sustain release", "prolong release")
  [/\b(?:sustain(?:ed)?|prolong(?:ed)?|extend(?:ed)?|control(?:led)?|modified|slow)[\s-]*(?:release|relase|realease|releas)\b|\((?:sr|er|xr|xl|cr|mr|pr)\)|\b(?:SR|ER|XR|XL|CR|MR|PR|DSR|LSR)\b|\bretard\b/i, "sustained"],
  // "DR" counts only next to the dosage form ("Tablet DR", "DR Capsule"): at the start of a brand ("DR Cvdol") it's a name
  [/\bgastro[\s-]*resistant\b|\benteric(?:[\s-]*coated)?\b|\bdelayed[\s-]*(?:release|relase|realease)\b|\((?:dr|ec)\)|\bEC\b|\b(?:tablets?|capsules?|tab|cap)\s+DR\b|\bDR\s+(?:tablets?|capsules?)\b/i, "delayed"],
  [/\bchewable\b/i, "chewable"],
  [/\bdispersible\b|\beffervescent\b|\bsoluble\b|\bDT\b/i, "dispersible"],
  [/\boral(?:ly)?[\s-]*disintegrating\b|\bmouth[\s-]*dissolving\b|\bsublingual\b|\bmelt\b|\((?:md|od)\)|\b(?:MD|ODT)\b/i, "dissolving"],
];

// ---------------------------------------------------------------- routes

/**
 * Where a product is used, when its label says so. Ear drops are not sterile eye products, a vaginal cream is not a
 * skin cream, a dental gel is not a skin gel: products for different routes are never the same medicine.
 * A route word only counts for forms that come in several routes, so a brand called "Otic" (a tablet) isn't an ear
 * product. Order matters: "Eye/Ear Drops" is checked before "eye" and "ear" alone.
 */
const ROUTES: [RegExp, Route, Form[] | null][] = [
  [/\beye\s*(?:\/|&|and|-|\+)\s*ear\b|\bear\s*(?:\/|&|and|-|\+)\s*eye\b|\bophthalmic\s*(?:\/|&|and)\s*otic\b/i, "eye/ear", null],
  [/\b(?:eyes?|ophthalmic|opthalmic|ophthalimic|ocular)\b/i, "eye", null],
  [/\b(?:ears?|otic|aural|auricular)\b/i, "ear", null],
  [/\b(?:nasal|nose|intranasal|intra-nasal)\b/i, "nose", null],
  [/\b(?:vaginal|vaginally|intravaginal|pessar(?:y|ies)|vaginal\s+inserts?)\b/i, "vaginal", null],
  [/\b(?:dental|gingival|gum\s+(?:gel|paint|astringent)|oral\s+(?:gel|paint|spray)|mouth\s+(?:ulcer|gel|paint|spray)|throat\s+spray|buccal|oromucosal|oro-?dental)\b/i, "mouth", null],
  [/\b(?:rectal|per[\s-]?rectal|anal|enema)\b/i, "rectal", null],
  [/\b(?:oral|paediatric|pediatric|infant)\s+drops?\b|\bdrops?\s+for\s+oral\b|\boral\s+(?:solution\s+)?drops?\b/i, "oral", ["drops"]],
];
/**
 * The form of a product whose name and pack use none of the words above. It used to be called a tablet, whatever it was:
 * insulin cartridges, needles, soap, a blood pressure monitor (QA batch 11A). What isn't recognised here is "other".
 * `device`: the official list files it under surgical and medical consumables.
 */
export function formOf(name: string, pack: string, device = false): Form {
  if (device) return "other";
  const text = `${name} ${pack}`;
  const known = findForm(name) ?? findForm(pack);
  if (known) return known.form;
  if (/\b(?:tabcaps?|captabs?|caplets?|dragees?|tabelts?)\b/i.test(text)) return "tablet";
  if (/\b(?:transpules?|pulmules?|nexcaps?|instacaps?|redicaps?)\b/i.test(text)) return "inhaler";
  if (/\b(?:pre-?\s?filled|pens?|cartri[dg]*es?|vials?|ampoules?|immunoglobulin)\b/i.test(text)) return "injection";
  return "other";
}
export const DEVICE_GROUP = "Surgical & Medical Consumables";

/** Forms that exist for more than one route; for tablets and capsules only "vaginal" counts. */
const ROUTE_SENSITIVE = new Set<Form>(["drops", "ointment", "cream", "gel", "lotion", "spray", "solution", "suspension", "emulsion", "suppository", "liquid"]);

export function findRoute(text: string, form: Form): Route | undefined {
  for (const [re, route, forms] of ROUTES) {
    if (!re.test(text)) continue;
    if (forms && !forms.includes(form)) continue;
    if (route === "vaginal" && (form === "tablet" || form === "capsule" || ROUTE_SENSITIVE.has(form))) return route;
    if (ROUTE_SENSITIVE.has(form)) return route;
  }
  return undefined;
}

export function findRelease(text: string): Release {
  for (const [re, release] of RELEASE) {
    if (!re.test(text)) continue;
    // "Soluble Insulin" is a kind of insulin, not a tablet that dissolves in water (38 insulins carried a "DT" label)
    if (release === "dispersible" && /\binsulin\b/i.test(text)) continue;
    return release;
  }
  return "immediate";
}

const NOISE =
  /\b(?:IP|BP|USP|JP|Ph\.?\s?Eur\.?)\b\.?|\bfilm[\s-]*coated\b|\bsugar[\s-]*coated\b|\buncoated\b|\bcoated\b|\b(?:sustain(?:ed)?|prolong(?:ed)?|extend(?:ed)?|control(?:led)?|modified|slow)[\s-]*(?:release|relase|realease|releas)\b|\bgastro[\s-]*resistant\b|\benteric(?:[\s-]*coated)?\b|\bdelayed[\s-]*(?:release|relase|realease)\b|\bchewable\b|\bdispersible\b|\beffervescent\b|\boral(?:ly)?[\s-]*disintegrating\b(?![\s-]*(?:strips?|films?))|\bmouth[\s-]*dissolving\b|\bsublingual\b|\(\s*(?:sr|er|xr|xl|cr|mr|pr|dr|ec|md|od)\s*\)|\b(?:SR|ER|XR|XL|CR|MR|PR|DSR|LSR|EC|DT|MD|ODT)\b/gi;

// ---------------------------------------------------------------- parse a name or a composition

const SPLIT_COMBO = /\s+and\s+|\s*\+\s*|\s*&\s*|\s*,\s*|\s+with\s+/i;

function cleanSaltText(chunk: string): string {
  return chunk
    .replace(STRENGTH_RE, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(?:in\s+)?pre-?\s?filled\s+(?:disposable\s+)?(?:pen|syringe)s?\b/gi, " ") // what it comes in is no part of the medicine's name
    .replace(/[-:–]+\s*$/g, " ")
    .replace(/^\s*[-:–]+/g, " ")
    .replace(/\b(?:for|of|each|contains?|oral|topical|nasal|eye|ear|external|rectal|vaginal)\b\s*$/i, " ")
    // route words are not part of the ingredient ("Timolol Ophthalmic", "Neomycin Sulphate Eye"): the route is kept separately
    .replace(/\b(?:ophthalmic|opthalmic|otic|topical|transdermal|dental|eye|ear)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The strengths insulin is sold in, in IU per ml */
const INSULIN_STRENGTHS = new Set([40, 100, 200, 300, 500]);

/**
 * An insulin's strength is always per ml, whatever the source leaves out (QA batch 11A):
 *  - a mixture is recorded only as its proportions ("30 % + 70 %"), so 40 and 100 IU/ml were "exactly the same". The
 *    strength printed in `text` (the name) becomes part of it: "30 % of 100 iu/ml". Not printed: left as it is, and
 *    never compared (strengthUnstated in compare.ts).
 *  - "100 IU" is 100 IU per ml, not per vial: a 10 ml vial was compared with a 3 ml cartridge, one for one.
 *  - the official list names some mixtures as one ingredient, with the proportions in brackets ("(50:50)"): they are
 *    part of the name, or a 50:50 mixture would answer for a 30:70 one, and for plain insulin.
 *  - "3.64 IU/ml" is 3.64 mg/ml written with the wrong unit: the strength in the name counts.
 */
export function insulinPerMl(p: Parsed, text: string): void {
  if (p.components.length === 0 || !p.components.every((c) => isInsulin(c.salt))) return;
  const mix = text.match(/\b(\d\d)\s*:\s*(\d\d)\b/) ?? text.match(/\b(\d\d)\s*%.*?\b(\d\d)\s*%/);
  if (p.components.length === 1 && mix && Number(mix[1]) + Number(mix[2]) === 100 && !p.components[0].salt.endsWith(`${mix[1]}/${mix[2]}`)) {
    p.components[0].salt += ` ${mix[1]}/${mix[2]}`;
  }
  const printed = Number(text.match(/(\d+)\s*(?:iu|units?)\b/i)?.[1]);
  const stated = INSULIN_STRENGTHS.has(printed) ? printed : undefined;
  for (const c of p.components) {
    const s = c.strength;
    if (s?.unit === "%" && stated) c.strength = { value: s.value, unit: `% of ${stated} iu/ml` };
    else if ((s?.unit === "iu" || s?.unit === "unit") && (!s.per || (s.per.unit === "ml" && s.per.value === 1))) {
      c.strength = { value: stated && !INSULIN_STRENGTHS.has(s.value) ? stated : s.value, unit: "iu", per: { value: 1, unit: "ml" } };
    }
  }
}

/**
 * Parse an official generic name or a strip's composition text.
 * `formHint` is used when the text itself doesn't say whether it's a tablet, syrup and so on.
 */
export function parseMedicine(text: string, formHint?: Form): Parsed {
  // "Pantoprazole Sodium IP equivalent to Pantoprazole 40 mg": the strength belongs to the active part after "equivalent to"
  const source = text
    .replace(/(?<=\d),(?=\d)/g, "")
    .replace(/(?<![a-z])[a-z][a-z-]*(?:\s+[a-z][a-z-]*){0,3}\s+(?:IP|BP|USP)?\s*(?:equivalent|equiv\.?|eq\.?)\s+to\s+/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const release = findRelease(source);
  const noBrackets = source.replace(/\(\s*\d[^)]*\)/g, (m) => ` ${m} `); // keep (500 mg + 125 mg) visible
  const cleaned = noBrackets.replace(NOISE, " ").replace(/\s+/g, " ").trim();

  const found = findForm(cleaned);
  // "other" was decided from the whole name: a "Knee Cap" is no capsule, a "Belt, Cream color" no cream
  const form: Form = formHint === "other" ? "other" : (found?.form ?? formHint ?? "tablet");
  const left = found ? cleaned.slice(0, found.index) : cleaned;
  const right = found ? cleaned.slice(found.index) : "";

  const chunks = left.split(SPLIT_COMBO).map((c) => c.trim()).filter(Boolean);
  let releaseType: Release = release;
  let components: Component[] = chunks
    .map((chunk): Component => {
      const strength = findStrengths(chunk)[0];
      return { salt: canonicalSalt(cleanSaltText(chunk)), strength };
    })
    .filter((c) => c.salt !== "");

  if (components.length === 0) {
    // names like "Oral Rehydration Salts IP": the whole name is the ingredient
    const whole = canonicalSalt(cleanSaltText(cleaned));
    if (whole) components = [{ salt: whole }];
  }

  // strengths given after the form ("... Tablets IP 100 mg") or in brackets ("(500 mg + 125 mg)")
  const missing = components.filter((c) => !c.strength);
  let total: Strength | undefined;
  if (missing.length > 0) {
    const outside = findStrengths(right.replace(/\([^)]*\)/g, " "));
    const bracketed = [...right.matchAll(/\(([^)]*)\)/g)]
      .map((m) => findStrengths(m[1]))
      .find((list) => components.length > 1 && list.length === components.length);
    if (bracketed) {
      components.forEach((c, i) => (c.strength = c.strength ?? bracketed[i]));
      total = outside[0];
    } else {
      const tail = outside.length > 0 ? outside : findStrengths(right);
      if (tail.length > 0) {
        if (components.length === 1) components[0].strength = tail[0];
        else if (tail.length === components.length) components.forEach((c, i) => (c.strength = c.strength ?? tail[i]));
        else total = tail[0];
      }
    }
  }
  // Acid reducers of this family only exist as gastro-resistant tablets and capsules, but pharmacy listings and strips
  // often just say "tablet". Treat them as gastro-resistant so they can match the official name.
  if (
    releaseType === "immediate" &&
    (form === "tablet" || form === "capsule") &&
    components.length > 0 &&
    components.every((c) => ALWAYS_GASTRO_RESISTANT.has(c.salt))
  ) {
    releaseType = "delayed";
  }
  if (releaseType === "immediate" && (form === "tablet" || form === "capsule") && components.some((c) => ONLY_DELAYED.has(c.salt))) {
    releaseType = "delayed";
  }
  const route = findRoute(source, form);
  const parsed: Parsed = { ...(route ? { route } : {}), components, total, form, release: releaseType };
  insulinPerMl(parsed, source);
  return parsed;
}

const ALWAYS_GASTRO_RESISTANT = new Set(["pantoprazole", "rabeprazole", "esomeprazole", "omeprazole", "lansoprazole"]);

/**
 * Medicines sold by mouth only in ONE modified-release form: a listing that doesn't say so is still that form.
 * Duloxetine and dimethyl fumarate exist only as delayed-release (gastro-resistant) capsules.
 * (A pharmacological fact recorded for pharmacist review: docs/qa/round2/pharmacist-review.)
 */
export const ONLY_DELAYED = new Set(["duloxetine", "dimethyl fumarate"]);
/**
 * Medicines sold by mouth in SEVERAL modified-release forms and no ordinary one: a listing that doesn't say which can't
 * be compared (divalproex: delayed- or extended-release; mesalazine: delayed- or prolonged-release).
 */
export const SEVERAL_MODIFIED = new Set(["divalproex", "mesalazine", "mesalamine"]);

/** Stable order so "paracetamol + aceclofenac" equals "aceclofenac + paracetamol". */
export function sortedComponents(p: Parsed): Component[] {
  return [...p.components].sort((a, b) => a.salt.localeCompare(b.salt));
}

/** A short readable label: "Aceclofenac 100 mg + Paracetamol 325 mg". */
export function describeComposition(p: Parsed): string {
  const title = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
  const parts = p.components.map((c) => (c.strength ? `${title(c.salt)} ${formatStrength(c.strength)}` : title(c.salt)));
  const base = parts.join(" + ");
  return p.total ? `${base} (${formatStrength(p.total)} total)` : base;
}

// ---------------------------------------------------------------- pack sizes

export function parsePack(unitSize: string, form: Form): { qty: number | null; unit: PackUnit } {
  const { qty, unit } = parsePackSize(unitSize, form);
  return { qty, unit };
}

export const UNIT_WORD: Record<PackUnit, string> = {
  tablet: "tablet", capsule: "capsule", ml: "ml", g: "g", vial: "vial", sachet: "sachet", dose: "dose", unit: "unit",
};
