// The release label a product's name carries (SR, ER, XR, XL, CR, MR, PR). All of them are "modified release" in the
// equivalence key, but they are not automatically interchangeable: they can differ in how the medicine is released
// and how often it is taken. Until a pharmacist decides otherwise (QA verdict after round 3, item 2), a
// modified-release product is listed as "exactly the same" only when it carries the SAME label as the one it is
// compared with; any other label is listed separately, with "ask your pharmacist", and never in a saving.

export type ReleaseLabel = "SR" | "ER" | "XR" | "XL" | "XT" | "CR" | "MR" | "PR" | "OD" | "TR" | "Retard";

// spelled-out forms first, so "Prolonged release" reads as PR; the misspellings are those seen in the sources
const WORDS: [RegExp, ReleaseLabel][] = [
  [/\bsustain(?:ed)?[\s-]*(?:release|relase|realease|releas)\b/i, "SR"],
  [/\bslow[\s-]*(?:release|relase|realease|releas)\b/i, "SR"],
  [/\bextend(?:ed)?[\s-]*(?:release|relase|realease|releas)\b/i, "ER"],
  [/\bprolong(?:ed)?[\s-]*(?:release|relase|realease|releas)\b/i, "PR"],
  [/\bcontrol(?:led)?[\s-]*(?:release|relase|realease|releas)\b/i, "CR"],
  [/\bmodified[\s-]*(?:release|relase|realease|releas)\b/i, "MR"],
];
// "Pan DSR", "Rabcro ISR" and "Buffet-DXR" name a sustained-release part of a combination (one letter for the other
// ingredient, then SR or XR). "NCR" and "IPR" are
// makers' spellings of CR and PR. A label may be written straight against the strength ("Protol-XL100").
const at = (label: string) => new RegExp(`(?:\\b|\\d)${label}(?=\\b|\\d)`, "i");
const ABBREVIATIONS: [RegExp, ReleaseLabel][] = [
  [at("[A-Z]?S\\.?R"), "SR"],
  [at("ER"), "ER"],
  [at("[A-Z]?XR"), "XR"],
  [at("XL"), "XL"],
  [at("XT"), "XT"],
  [at("N?CR"), "CR"],
  [at("MR"), "MR"],
  [at("I?PR"), "PR"],
  [at("TR"), "TR"],
  [at("OD"), "OD"],
  [/\bretard\b/i, "Retard"],
];

/** The release label in a name, or null when it states none. */
export function releaseLabel(name: string): ReleaseLabel | null {
  for (const [re, label] of WORDS) if (re.test(name)) return label;
  for (const [re, label] of ABBREVIATIONS) if (re.test(name)) return label;
  return null;
}
