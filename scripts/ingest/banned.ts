// Fixed-dose combinations prohibited under Section 26A of the Drugs and Cosmetics Act, 1940 (data/curated/banned-fdcs.json,
// compiled from CDSCO's lists and the Gazette notifications, each entry with its notification and source). A product
// whose ingredients are EXACTLY a banned combination (and, where the ban names them, its strengths and dosage form) is
// never offered as an alternative. Only bans in force count: stayed or quashed ones are skipped. Broad category bans
// ("type": "class") can't be matched by ingredient list and are left to review.
import { readFileSync } from "node:fs";
import { canonicalSalt, findForm, findRelease } from "../../src/lib/normalise";
import type { BannedRule } from "../../src/lib/banned";
export { bannedRuleFor, type BannedRule } from "../../src/lib/banned";

type Fdc = { ingredients: string[]; notification: string; date: string; status: string; type: string; as_notified?: string };

const TYPOS: Record<string, string> = { chlopheniramine: "chlorpheniramine", terfinadine: "terfenadine", cefadroxyl: "cefadroxil", paracetamole: "paracetamol" };

/** "Glimepiride 1mg/2mg/3mg" -> name "glimepiride", strengths in mg [1, 2, 3]; "Metformin1000mg/1000mg" works too */
function parseIngredient(text: string): { salt: string; mg: number[] } {
  const m = text.match(/^(.*?)(\d[\d.]*\s*(?:mg|mcg|g|iu|%)?(?:\s*\/\s*\d[\d.]*\s*(?:mg|mcg|g|iu|%)?)*)\s*$/i);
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


export function loadBanned(path = "data/curated/banned-fdcs.json"): BannedRule[] {
  const data = JSON.parse(readFileSync(path, "utf8")) as { fdcs: Fdc[] };
  const rules: BannedRule[] = [];
  for (const f of data.fdcs) {
    if (f.status !== "in force" || f.type !== "specific" || f.ingredients.length < 2) continue;
    const parts = f.ingredients.map(parseIngredient);
    if (parts.some((p) => p.salt.length < 3)) continue;
    // strengths given as alternatives line up by position: "1mg/2mg" + "15mg/15mg" = (1, 15) or (2, 15)
    const n = Math.max(0, ...parts.map((p) => p.mg.length));
    const variants = n === 0 || parts.some((p) => p.mg.length === 0) ? [] : Array.from({ length: n }, (_, i) => parts.map((p) => p.mg[Math.min(i, p.mg.length - 1)]));
    const text = `${f.as_notified ?? ""} ${f.ingredients.join(" ")}`;
    const form = findForm(text)?.form ?? null;
    const rel = findRelease(text);
    rules.push({ salts: parts.map((p) => p.salt), variants, form, release: rel === "immediate" ? null : rel, notification: f.notification, date: f.date });
  }
  return rules;
}

