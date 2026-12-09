import { describe, expect, it } from "vitest";
import { canonicalSalt, describeComposition, findStrengths, formatStrength, parseMedicine, parsePack } from "../src/lib/normalise";

const comps = (p: ReturnType<typeof parseMedicine>) => p.components.map((c) => `${c.salt}${c.strength ? " " + formatStrength(c.strength) : ""}`);

describe("official names", () => {
  it("reads a combination with strengths written next to each ingredient", () => {
    const p = parseMedicine("Aceclofenac 100mg and Paracetamol 325mg Tablets");
    expect(comps(p)).toEqual(["aceclofenac 100 mg", "paracetamol 325 mg"]);
    expect(p).toMatchObject({ form: "tablet", release: "immediate" });
  });

  it("reads strengths that come after the form, and drops IP / BP / USP", () => {
    expect(comps(parseMedicine("Aceclofenac Tablets IP 100 mg"))).toEqual(["aceclofenac 100 mg"]);
    expect(parseMedicine("Pregabalin Capsules IP 75 mg")).toMatchObject({ form: "capsule", components: [{ salt: "pregabalin" }] });
    expect(comps(parseMedicine("Povidone Iodine Ointment USP 5% w/w"))).toEqual(["povidone iodine 5 % w/w"]);
  });

  it("knows release types", () => {
    expect(parseMedicine("Aspirin Gastro-resistant Tablets IP 150 mg").release).toBe("delayed");
    expect(parseMedicine("Metformin Hydrochloride Prolonged-release Tablets IP 500 mg").release).toBe("sustained");
    expect(parseMedicine("Glimepiride 2mg and Metformin Hydrochloride 500mg Tablets (SR)").release).toBe("sustained");
    expect(parseMedicine("Zinc Sulphate Dispersible Tablets IP 20 mg").release).toBe("dispersible");
    expect(parseMedicine("Ondansetron Orally Disintegrating Tablets IP 4 mg").release).toBe("dissolving");
    expect(parseMedicine("Paracetamol Tablets IP 500 mg").release).toBe("immediate");
  });

  it("knows liquids, injections and powders", () => {
    const syrup = parseMedicine("Paracetamol Oral Suspension IP 125 mg/5 ml");
    expect(syrup.form).toBe("suspension");
    expect(comps(syrup)).toEqual(["paracetamol 125 mg/5 ml"]);
    expect(parseMedicine("Ceftriaxone for Injection IP 1 g")).toMatchObject({ form: "injection", components: [{ salt: "ceftriaxone", strength: { value: 1000, unit: "mg" } }] });
    expect(parseMedicine("Oral Rehydration Salts IP (WHO Formula)")).toMatchObject({ form: "powder", components: [{ salt: "oral rehydration salts" }] });
    expect(comps(parseMedicine("Cholecalciferol Granules 60000 IU"))).toEqual(["cholecalciferol 60000 iu"]);
  });

  it("keeps a combined strength when the parts aren't given separately", () => {
    const p = parseMedicine("Amoxycillin and Potassium Clavulanate Tablets IP 625 mg");
    expect(p.components.map((c) => c.salt)).toEqual(["amoxicillin", "potassium clavulanate"]);
    expect(p.total).toMatchObject({ value: 625, unit: "mg" });
  });

  it("splits bracketed strengths across the parts", () => {
    const p = parseMedicine("Amoxycillin and Potassium Clavulanate Tablets IP 625 mg (500 mg + 125 mg)");
    expect(comps(p)).toEqual(["amoxicillin 500 mg", "potassium clavulanate 125 mg"]);
  });
});

describe("what a strip says", () => {
  it("reads the way strips are printed", () => {
    expect(comps(parseMedicine("PANTOPRAZOLE-40MG", "tablet"))).toEqual(["pantoprazole 40 mg"]);
    expect(comps(parseMedicine("Paracetamol 500 mg"))).toEqual(["paracetamol 500 mg"]);
    expect(comps(parseMedicine("AMOXYCILLIN-500MG + CLAVULANIC ACID-125MG"))).toEqual(["amoxicillin 500 mg", "potassium clavulanate 125 mg"]);
    expect(comps(parseMedicine("Vitamin D3 60,000 IU"))).toEqual(["cholecalciferol 60000 iu"]);
  });

  it("uses the form hint only when the text doesn't say", () => {
    expect(parseMedicine("Amoxicillin 250 mg", "capsule").form).toBe("capsule");
    expect(parseMedicine("Amoxicillin 250 mg capsules", "tablet").form).toBe("capsule");
  });
});

describe("ingredient names", () => {
  it("treats spelling variants as the same medicine", () => {
    expect(canonicalSalt("Amoxycillin")).toBe("amoxicillin");
    expect(canonicalSalt("Acetaminophen")).toBe("paracetamol");
    expect(canonicalSalt("Metformin Hydrochloride")).toBe("metformin");
    expect(canonicalSalt("Metformin HCl")).toBe("metformin");
    expect(canonicalSalt("Pantoprazole Sodium")).toBe("pantoprazole");
    expect(canonicalSalt("Levothyroxine Sodium")).toBe("levothyroxine");
  });
  it("keeps salts that are genuinely different products", () => {
    expect(canonicalSalt("Diclofenac Sodium")).not.toBe(canonicalSalt("Diclofenac Potassium"));
    expect(canonicalSalt("Metoprolol Tartrate")).not.toBe(canonicalSalt("Metoprolol Succinate"));
  });
});

describe("strengths", () => {
  it("normalises units: 1 g equals 1000 mg, micrograms are mcg", () => {
    expect(findStrengths("1 g")[0]).toMatchObject({ value: 1000, unit: "mg" });
    expect(findStrengths("50 µg")[0]).toMatchObject({ value: 50, unit: "mcg" });
    expect(findStrengths("6,00,000 IU")[0]).toMatchObject({ value: 600000, unit: "iu" });
  });
  it("formats readably", () => {
    expect(formatStrength({ value: 125, unit: "mg", per: { value: 5, unit: "ml" } })).toBe("125 mg/5 ml");
    expect(formatStrength({ value: 40, unit: "mg", per: { value: 1, unit: "ml" } })).toBe("40 mg/ml");
  });
  it("describes a composition for people", () => {
    expect(describeComposition(parseMedicine("Aceclofenac 100mg and Paracetamol 325mg Tablets"))).toBe("Aceclofenac 100 mg + Paracetamol 325 mg");
  });
});

describe("pack sizes", () => {
  it("counts tablets, measures liquids, counts vials", () => {
    expect(parsePack("10's", "tablet")).toEqual({ qty: 10, unit: "tablet" });
    expect(parsePack("100 ml", "syrup")).toEqual({ qty: 100, unit: "ml" });
    expect(parsePack("15 gm", "ointment")).toEqual({ qty: 15, unit: "g" });
    expect(parsePack("1 Vial", "injection")).toEqual({ qty: 1, unit: "vial" });
    expect(parsePack("1's", "injection")).toEqual({ qty: 1, unit: "vial" });
    expect(parsePack("", "tablet").qty).toBeNull();
  });
});

import { findStrengths as _fs } from "../src/lib/normalise";
describe("percent strengths", () => {
  it("reads 1%w/w and 0.025 % w/w", () => {
    expect(_fs("Clotrimazole 1%w/w")).toEqual([{ value: 1, unit: "% w/w" }]);
    expect(_fs("Adapalene Gel 0.1 % w/v")).toEqual([{ value: 0.1, unit: "% w/v" }]);
    expect(_fs("Xylometazoline 0.1%")).toEqual([{ value: 0.1, unit: "%" }]);
  });
});

import { guessFromText, findPrice, findPackQty } from "../src/lib/stripText";
describe("strip photo text", () => {
  const text = `PANTOCID 40
Each gastro-resistant tablet contains:
Pantoprazole Sodium IP ........ 40 mg
Batch No.: AB1234 Mfg: 08/2026 Exp: 07/2028
M.R.P. Rs. 120.50 per strip of 10 tablets
Store below 30 C`;
  it("finds composition, price and pack", () => {
    const g = guessFromText(text);
    expect(g.composition).toMatch(/Pantoprazole.*40 mg/i);
    expect(g.composition).not.toMatch(/batch|mrp/i);
    expect(g.price).toBe(120.5);
    expect(g.packQty).toBe(10);
  });
  it("copes with garbage and ₹", () => {
    expect(guessFromText("###\n~~").composition).toBe("");
    expect(findPrice("MRP ₹ 30")).toBe(30);
    expect(findPackQty("15's")).toBe(15);
  });
});

describe("equivalent-to wording", () => {
  it("uses the active part", async () => {
    const { parseMedicine, describeComposition } = await import("../src/lib/normalise");
    const p = parseMedicine("Pantoprazole Sodium IP equivalent to Pantoprazole 40 mg", "tablet");
    expect(describeComposition(p)).toMatch(/pantoprazole 40 mg/i);
    expect(p.components).toHaveLength(1);
  });
});

describe("oral films and disintegrating strips", () => {
  it("are their own form, never equal to tablets", async () => {
    const { parseMedicine } = await import("../src/lib/normalise");
    const { canonicalKey } = await import("../src/lib/canonical");
    const strip = parseMedicine("Ondansetron 4mg Oral Disintegrating Strips");
    expect(strip.form).toBe("film");
    expect(canonicalKey(strip)).not.toBe(canonicalKey(parseMedicine("Ondansetron Tablets IP 4 mg")));
    expect(parseMedicine("Donepezil Hydrochloride Orally Disintegrating Strips 10 mg").form).toBe("film");
    expect(parseMedicine("Ondansetron Orally Disintegrating Tablets 4 mg")).toMatchObject({ form: "tablet", release: "dissolving" });
  });
});
