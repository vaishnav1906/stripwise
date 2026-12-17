// Fixed-dose combinations prohibited under Section 26A of the Drugs and Cosmetics Act, 1940.
//   Specific bans: data/curated/banned-fdcs.json (compiled from CDSCO's lists and the Gazette notifications, each entry
//   with its notification and source). Only bans in force count: stayed or quashed ones are skipped.
//   Category bans: data/curated/banned-classes.json makes the category entries of the same list machine-checkable, with
//   members by WHO ATC class. Its notification and date always come from the official entry it names.
import { readFileSync } from "node:fs";
import { canonicalSalt, findForm, findRelease } from "../../src/lib/normalise";
import { formFamily, INTERNAL_FAMILIES, ORAL_FAMILIES, type BannedRule } from "../../src/lib/banned";
export { banFor, bannedRuleFor, type BannedRule, type BanMatch } from "../../src/lib/banned";

type Fdc = { ingredients: string[]; notification: string; date: string; status: string; type: string; as_notified?: string };
type ClassRule = {
  entry: string;
  kind: "banned" | "review";
  positions: string[][];
  extra: BannedRule["extra"];
  forms: null | "internal" | "oral" | string[];
  except?: string[][];
  allowedVariants?: number[][];
};
type ClassFile = { groups: Record<string, string[]>; rules: ClassRule[] };

const TYPOS: Record<string, string> = { chlopheniramine: "chlorpheniramine", terfinadine: "terfenadine", cefadroxyl: "cefadroxil", paracetamole: "paracetamol" };

/** "Glimepiride 1mg/2mg/3mg" -> name "glimepiride", strengths in mg [1, 2, 3]; "Metformin1000mg/1000mg" works too */
function parseIngredient(text: string): { salt: string; mg: number[] } {
  let m = text.match(/^(.*?)(\d[\d.]*\s*(?:mg|mcg|g|iu|%)?(?:\s*\/\s*\d[\d.]*\s*(?:mg|mcg|g|iu|%)?)*)\s*$/i);
  // a bare number glued to the name is part of it ("Vitamin D3", "Vitamin K1", "Vitamin B12"), not a strength
  if (m && /[a-z]$/i.test(m[1]) && !/(?:mg|mcg|g|iu|%)/i.test(m[2])) m = null;
  const name = (m ? m[1] : text).replace(/\(.*?\)/g, " ").trim();
  const mg = m
    ? m[2].split("/").map((x) => {
        const v = parseFloat(x);
        return /mcg/i.test(x) ? v / 1000 : /\bg\b/i.test(x) && !/mg/i.test(x) ? v * 1000 : v;
      })
    : [];
  let salt = canonicalSalt(name);
  salt = salt.split(" ").map((w) => TYPOS[w] ?? w).join(" ");
  return { salt, mg };
}

function specificRules(fdcs: Fdc[]): BannedRule[] {
  const rules: BannedRule[] = [];
  for (const f of fdcs) {
    if (f.status !== "in force" || f.type !== "specific" || f.ingredients.length < 2) continue;
    const parts = f.ingredients.map(parseIngredient);
    if (parts.some((p) => p.salt.length < 3)) continue;
    // strengths given as alternatives line up by position: "1mg/2mg" + "15mg/15mg" = (1, 15) or (2, 15)
    const n = Math.max(0, ...parts.map((p) => p.mg.length));
    const variants = n === 0 || parts.some((p) => p.mg.length === 0) ? [] : Array.from({ length: n }, (_, i) => parts.map((p) => p.mg[Math.min(i, p.mg.length - 1)]));
    const text = `${f.as_notified ?? ""} ${f.ingredients.join(" ")}`;
    const form = findForm(text)?.form ?? null;
    const rel = findRelease(text);
    rules.push({
      kind: "banned",
      salts: parts.map((p) => [p.salt]),
      extra: "exact",
      variants,
      forms: form ? [formFamily(form)] : null,
      release: rel === "immediate" ? null : rel,
      notification: f.notification,
      date: f.date,
    });
  }
  return rules;
}

function classRules(fdcs: Fdc[], file: ClassFile): BannedRule[] {
  const classes = fdcs.filter((f) => f.type === "class" && f.status === "in force");
  const expand = (list: string[]) =>
    list.flatMap((m) => {
      if (!m.startsWith("@")) return [m];
      const g = file.groups[m.slice(1)];
      if (!g) throw new Error(`banned-classes.json: unknown group ${m}`);
      return g;
    });
  return file.rules.map((r) => {
    const official = classes.find((f) => f.ingredients.join(" ").toLowerCase().includes(r.entry.toLowerCase()));
    if (!official) throw new Error(`banned-classes.json: no official category entry contains "${r.entry}"`);
    return {
      kind: r.kind,
      salts: r.positions.map(expand),
      extra: r.extra,
      variants: [],
      ...(r.allowedVariants ? { allowedVariants: r.allowedVariants } : {}),
      forms: r.forms === "internal" ? INTERNAL_FAMILIES : r.forms === "oral" ? ORAL_FAMILIES : r.forms,
      release: null,
      ...(r.except ? { except: r.except } : {}),
      notification: official.notification,
      date: official.date,
      label: official.ingredients.join(" "),
    };
  });
}

type SingleFile = { rules: { entry: string; salts: string[]; kind: "banned" | "review"; forms: string[] | null; release?: string; above_mg?: number; why?: string; evidence?: "gazette" | "consolidated-list" }[] };

/** Single-drug prohibitions (banned-fdcs.json "singles"), applied as set out, entry by entry, in banned-singles.json */
function singleRules(path: string, file: SingleFile): BannedRule[] {
  const singles = (JSON.parse(readFileSync(path, "utf8")) as { singles: { name: string; notification: string; date: string; status: string }[] }).singles;
  return file.rules.map((r) => {
    const official = singles.find((x) => x.status === "in force" && x.name.toLowerCase().replace(/\s+/g, " ").includes(r.entry.toLowerCase()));
    if (!official) throw new Error(`banned-singles.json: no single prohibition in force contains "${r.entry}"`);
    return {
      kind: r.kind,
      salts: [r.salts],
      extra: "allowed" as const,
      variants: [],
      forms: r.forms,
      release: (r.release ?? null) as BannedRule["release"],
      ...(r.above_mg !== undefined ? { above: [r.above_mg] } : {}),
      ...(r.why ? { why: r.why } : {}),
      ...(r.evidence ? { evidence: r.evidence } : {}),
      notification: official.notification,
      date: official.date,
      label: official.name,
    };
  });
}

export function loadBanned(path = "data/curated/banned-fdcs.json", classPath = "data/curated/banned-classes.json", singlesPath = "data/curated/banned-singles.json"): BannedRule[] {
  const fdcs = (JSON.parse(readFileSync(path, "utf8")) as { fdcs: Fdc[] }).fdcs;
  const file = JSON.parse(readFileSync(classPath, "utf8")) as ClassFile;
  const singles = JSON.parse(readFileSync(singlesPath, "utf8")) as SingleFile;
  return [...specificRules(fdcs), ...classRules(fdcs, file), ...singleRules(path, singles)];
}
