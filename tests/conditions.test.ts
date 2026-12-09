import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rowsFromBrandCsv } from "../scripts/ingest/brands";
import { gateRow } from "../scripts/ingest/gate";
import { CONDITIONS, conditionsFor, isRestricted } from "../src/lib/conditions";
import { data } from "../src/lib/data";
import { LANGS } from "../src/lib/i18n";

describe("find by condition", () => {
  it("every ingredient listed is in the official Jan Aushadhi list (no dead ends)", () => {
    for (const c of CONDITIONS) {
      for (const i of c.ingredients) expect(data.search.search(i.query).length, `${c.id}: ${i.query}`).toBeGreaterThan(0);
    }
  });

  it("every condition has a name, ingredients and 'see a doctor' advice in every language", () => {
    for (const c of CONDITIONS) {
      if (!isRestricted(c)) expect(c.ingredients.length).toBeGreaterThan(0);
      for (const { code } of LANGS) {
        expect(c.name[code], `${c.id} ${code}`).toBeTruthy();
        expect(c.doctor[code], `${c.id} ${code}`).toBeTruthy();
        for (const i of c.ingredients) expect(i.name[code] && i.note[code], `${c.id}/${i.query} ${code}`).toBeTruthy();
      }
    }
  });

  it("conditions on the Drugs and Magic Remedies Act list, and long-term ones, list no medicines at all", () => {
    for (const id of ["fever", "diabetes", "blood-pressure", "cholesterol", "thyroid", "mouth-ulcer", "dry-eyes", "migraine"]) {
      const c = CONDITIONS.find((x) => x.id === id)!;
      expect(isRestricted(c), id).toBe(true);
      expect(c.ingredients, id).toEqual([]);
    }
    for (const c of CONDITIONS) if (c.kind === "doctor") expect(isRestricted(c), c.id).toBe(true);
  });

  it("no wording that puts a medicine forward for fever (paracetamol is described for pain only)", () => {
    for (const c of CONDITIONS) for (const i of c.ingredients) expect(i.note.en, `${c.id}/${i.query}`).not.toMatch(/fever|cure|treats? |relief/i);
  });

  it("matches the words people type, in English, Hindi, Marathi and Hinglish", () => {
    const ids = (q: string) => conditionsFor(q).map((c) => c.id);
    expect(ids("kabz")).toEqual(["constipation"]);
    expect(ids("कब्ज")).toEqual(["constipation"]);
    expect(ids("constipation")).toEqual(["constipation"]);
    expect(ids("bukhar")).toEqual(["fever"]);
    expect(ids("bp")).toEqual(["blood-pressure"]);
    expect(ids("loose motion")).toEqual(["diarrhoea"]);
    expect(ids("आम्लपित्त")).toEqual(["acidity"]);
  });

  it("medicine names are not mistaken for conditions", () => {
    for (const q of ["Dolo 650", "Pan 40", "paracetamol", "Storvas", "metformin"]) expect(conditionsFor(q)).toEqual([]);
  });
});

describe("hand-checked brands (data/curated/everyday-brands.csv)", () => {
  const text = readFileSync("data/curated/everyday-brands.csv", "utf8");
  const rows = rowsFromBrandCsv(text, { sourceName: "StripWise hand-checked brands", sourceDate: "unknown" });

  it("every row passes the same import checks as all other data", () => {
    for (const r of rows) {
      const g = gateRow(r);
      expect(g.ok, `${r.name}: ${g.ok ? "" : g.quarantined.reasons.join(",")}`).toBe(true);
    }
  });

  it("every row has a date and at least two source links, and its composition isn't treated as possibly cut short", () => {
    const lines = text.trim().split(/\r?\n/).slice(1);
    expect(lines.length).toBe(rows.length);
    for (const line of lines) expect((line.match(/https:\/\//g) ?? []).length, line.slice(0, 40)).toBeGreaterThanOrEqual(2);
    for (const r of rows) {
      expect(r.sourceDate).toMatch(/^\d{4}-\d{2}$/);
      expect(r.compositionMaybeTruncated).toBe(false);
    }
  });

  it("release types and forms that matter are read right", () => {
    const by = (n: string) => gateRow(rows.find((r) => r.name.startsWith(n))!);
    const rel = (n: string) => { const g = by(n); return g.ok ? g.sku.parsed.release : null; };
    expect(rel("Dulcoflex")).toBe("delayed");
    expect(rel("Disprin")).toBe("dispersible");
    expect(rel("Digene")).toBe("chewable");
    expect(rel("Combiflam")).toBe("immediate");
  });
});
