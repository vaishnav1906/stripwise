// The shapes shared by the app, the data build and the tests.

export type Form =
  | "tablet" | "capsule" | "syrup" | "suspension" | "solution" | "injection" | "infusion" | "ointment" | "cream"
  | "gel" | "lotion" | "drops" | "powder" | "sachet" | "granules" | "inhaler" | "suppository" | "lozenge"
  | "emulsion" | "spray" | "shampoo" | "mouthwash" | "patch" | "liquid" | "film" | "other";

/** How the medicine releases: a slow-release tablet is not interchangeable with an ordinary one. */
export type Release = "immediate" | "sustained" | "delayed" | "chewable" | "dispersible" | "dissolving";

export type Strength = {
  value: number;
  /** mg, mcg, g, iu, ml, "%", "% w/w", "% w/v" ... (grams are stored as mg) */
  unit: string;
  /** For liquids: 125 mg per 5 ml */
  per?: { value: number; unit: string };
};

export type Component = { salt: string; strength?: Strength };

/** Where the medicine is used, when the label says so. Absent = the form's usual route (oral for tablets, skin for creams). */
export type Route = "eye" | "ear" | "eye/ear" | "nose" | "mouth" | "vaginal" | "rectal" | "oral";

export type Parsed = {
  /** set when the label states a route ("Ear Drops", "Vaginal Cream") */
  route?: Route;
  components: Component[];
  /** One strength for a combination when the parts aren't given separately (e.g. 625 mg for amoxicillin + clavulanate) */
  total?: Strength;
  form: Form;
  release: Release;
};

export type PackUnit = "tablet" | "capsule" | "ml" | "g" | "vial" | "sachet" | "dose" | "unit";

export type FlagKind = "nti" | "sustained" | "delayed" | "injection" | "combination" | "no-price";
export type Flag = { kind: FlagKind; text: string };

export type Medicine = {
  id: string;
  drugCode: number;
  /** The official generic name exactly as published */
  name: string;
  /** The official group, e.g. "Analgesic/Antipyretic/Anti-Inflammatory" */
  group: string;
  parsed: Parsed;
  /** Same key = same ingredients, strengths, form and release type. null when a strength can't be read. */
  canonicalKey: string | null;
  unitSize: string;
  packQty: number | null;
  packUnit: PackUnit;
  /** Price of the pack in rupees (0 means the official list says the price is still being processed) */
  mrp: number;
  /** Price per tablet / ml / g ..., null when unknown */
  perUnit: number | null;
  flags: Flag[];
};

/** The compact file the app loads: one array per medicine to keep it small. */
export type DataFile = {
  meta: DataMeta;
  groups: string[];
  /** [drugCode, name, unitSize, mrp, groupIndex] */
  rows: [number, string, string, number, number][];
};

export type DataMeta = {
  source: string;
  sourceUrl: string;
  /** The date the official list was downloaded (YYYY-MM-DD) */
  asOf: string;
  count: number;
  /** True when this is the small test sample and NOT the real official list */
  sample: boolean;
};

export type MatchLevel = "exact" | "probable" | "similar";
