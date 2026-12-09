import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { data } from "../src/lib/data";
import {
  correctLine,
  correctWord,
  editDistance,
  findBrandWords,
  findCompositionLines,
  findPackQty,
  findPrice,
  findStripForm,
  findStripRelease,
  saltAndNearbyStrength,
  guessFromText,
  catalogVocabulary,
} from "../src/lib/stripText";

const vocab = catalogVocabulary(data.catalog);

// What the on-device reader really produced from a phone photo of a Storvas 10 strip (embossed foil, a pharmacy
// price sticker printed sideways). Saved so the clean-up can be tested without running the reader.
const storvas: Record<"enhanced" | "original", string> = JSON.parse(readFileSync("tests/fixtures/ocr-storvas-10.json", "utf8"));

describe("a real strip photo (Storvas 10)", () => {
  it("Enhanced reading: composition, pack size, price and brand", () => {
    const g = guessFromText(storvas.enhanced, vocab);
    expect(g.composition).toBe("Atorvastatin 10 mg");
    expect(g.form).toBe("tablet");
    expect(g.packQty).toBe(15);
    expect(g.price).toBe(80.14);
    expect(g.brandWords.slice(0, 3)).toContain("storvas");
  });

  it("Original reading: still the right composition, never a junk price", () => {
    const g = guessFromText(storvas.original, vocab);
    expect(g.composition).toBe("Atorvastatin 10 mg");
    expect(g.price).toBeNull();
  });
});

describe("salt name correction", () => {
  it("edit distance", () => {
    expect(editDistance("atorvastatin", "atorvastatin")).toBe(0);
    expect(editDistance("atopsstatin", "atorvastatin")).toBe(3);
    expect(editDistance("abc", "xyzxyzxyz", 2)).toBe(3); // stops early
  });

  it("fixes misread salts and joins split words; leaves label words and junk alone", () => {
    expect(correctWord("AtopsStatin", vocab)).toBe("atorvastatin");
    expect(correctWord("Pantoprazo1e", vocab)).toBe("pantoprazole");
    expect(correctWord("zoptains", vocab)).toBeNull(); // "contains" is a label word, not a salt
    expect(correctWord("ERIRTECeTP", vocab)).toBeNull();
    expect(correctLine("equivalent to Ator yastatin: 10 mg", vocab).from).toBe("atorvastatin: 10 mg");
  });

  it("composition lines need a recognised salt and a strength, and drop junk after the strength", () => {
    expect(findCompositionLines("Store below 30°C\nParacetamo1 IP 500 mg xx Ql Zz\nB.No. 12 mg", vocab)).toEqual(["paracetamol IP 500 mg"]);
    expect(guessFromText("Each tablet contains:\nAmlodipine Besylate IP\neq. to Amlodipine 5 mg", vocab).composition).toBe("Amlodipine 5 mg");
    // the "equivalent (to)" wording never leaks into the composition, even when "to" is misread
    expect(guessFromText("Pantoprazole\nEquivalent Pantoprazole 40 mg", vocab).composition).toBe("Pantoprazole 40 mg");
    expect(guessFromText("Pantoprazole Sodium IP equivalent to Pantoprazole 40 mg", vocab).composition).toBe("Pantoprazole 40 mg");
  });
});

describe("price and pack", () => {
  it("M.R.P. labels, a rupee amount with paise, or an amount printed twice", () => {
    expect(findPrice("M.R.P. Rs. 30.00 per strip")).toBe(30);
    expect(findPrice("Rs. 80.14")).toBe(80.14);
    expect(findPrice("Rs 3 something")).toBeNull();
    expect(findPrice("x 80.14 y\nz 80.14")).toBe(80.14);
    expect(findPrice("Exp 10.2028 and 12.50")).toBeNull();
  });

  it("pack size from labels and pharmacy stickers", () => {
    expect(findPackQty("per 15 Tablets")).toBe(15);
    expect(findPackQty("STORVAS 10MG 15T")).toBe(15);
    expect(findPackQty("strip of 10")).toBe(10);
  });

  it("brand candidates favour a word printed with a strength", () => {
    expect(findBrandWords("Scan QR code\nSTORVAS 10MG 15T\nManufactured in India", vocab)[0]).toBe("storvas");
  });
});

describe("camera shots (blurrier than a photo)", () => {
  // what the reader produced from a 1080p video frame of the same strip
  const camera = readFileSync("tests/fixtures/ocr-storvas-10-camera.txt", "utf8");

  it("salt read most often + the strength next to it, when no line reads cleanly", () => {
    expect(guessFromText(camera, vocab).composition).toBe("Atorvastatin 10 mg");
    expect(saltAndNearbyStrength(camera, vocab, "tablet")).toBe("Atorvastatin 10 mg");
  });

  it("a stray form word in the noise doesn't beat the form printed again and again", () => {
    expect(findStripForm("Gel xx\nfilm coated tablet\nAtorvastatin Tablets\nper 15 Tablets")).toBe("tablet");
    expect(findStripForm("Diclofenac Gel 1% w/w\n30 g gel tube")).toBe("gel");
    expect(findStripForm("tab cap inj")).toBeNull(); // short words are too easy to misread
    expect(guessFromText(camera, vocab).form).toBe("tablet");
  });

  it("label words never count as a salt", () => {
    expect(correctWord("products", vocab)).toBeNull();
  });
});

describe("readings of other strips (printed mock-ups) and junk photos", () => {
  const R: Record<string, string> = JSON.parse(readFileSync("tests/fixtures/ocr-strips.json", "utf8"));
  const g = (k: string) => guessFromText(R[k], vocab);
  const cases: [string, string, string, number, number][] = [
    ["other-amlokind-at-combo.jpg", "Amlodipine 5 mg + Atenolol 50 mg", "tablet", 15, 41.2],
    ["other-augmentin-625-combo.jpg", "Amoxicillin 500 mg + Potassium Clavulanate 125 mg", "tablet", 10, 223.4],
    ["other-dolo-650.jpg", "Paracetamol 650 mg", "tablet", 15, 33.6],
    ["other-glycomet-sr-500.jpg", "Metformin 500 mg prolonged-release", "tablet", 10, 21.7],
    ["other-omez-20-capsule.jpg", "Omeprazole 20 mg gastro-resistant", "capsule", 15, 62],
    ["other-pan-40-gastro-resistant.jpg", "Pantoprazole 40 mg gastro-resistant", "tablet", 15, 155],
    ["other-telma-40.jpg", "Telmisartan 40 mg", "tablet", 15, 225.5],
    ["other-thyronorm-50.jpg", "Levothyroxine 50 mcg", "tablet", 120, 168],
  ];
  it.each(cases)("%s", (k, composition, form, pack, price) => {
    const r = g(k);
    expect(r.composition).toBe(composition); // combinations keep every ingredient; release is carried along
    expect(r.form).toBe(form);
    expect(r.packQty).toBe(pack);
    expect(r.price).toBe(price);
  });

  it("brand words: PAN 40 (3 letters, capitals, 2-digit number), not 'Gastro' from gastro-resistant", () => {
    expect(g("other-pan-40-gastro-resistant.jpg").brandWords[0]).toBe("pan");
    expect(g("other-pan-40-gastro-resistant.jpg").brandWords).not.toContain("gastro");
    expect(findBrandWords("Dolo-650\nParacetamol Tablets IP", vocab)[0]).toBe("dolo");
  });

  it("junk photos give nothing rather than something wrong", () => {
    for (const k of Object.keys(R).filter((x) => x.startsWith("junk-"))) expect(g(k).composition).toBe("");
  });

  it("all four turns of a sideways photo: the real medicine, never an ingredient made up from noise", () => {
    expect(g("storvas-upside-down-all-turns").composition).toBe("Atorvastatin 10 mg");
    expect(g("storvas-sideways-all-turns-enhanced").composition).not.toMatch(/renal/i);
  });

  it("a release type only from words spelled out in full", () => {
    expect(findStripRelease("Pantoprazole Gastro-resistant Tablets")).toBe("gastro-resistant");
    expect(findStripRelease("Sun pharmaceutical Indus Ad at PR ©")).toBe(""); // stray "PR" in noise
  });
});

describe("is this a strip at all?", () => {
  it("needs two different strip words; one stray 'Rs' from noise is not enough", async () => {
    const { looksLikeStrip } = await import("../src/lib/readPhoto");
    expect(looksLikeStrip("Each film coated tablet contains: Atorvastatin 10 mg")).toBe(true);
    expect(looksLikeStrip("ZI >my on ao 38 rs 3")).toBe(false);
    expect(looksLikeStrip("Happy Birthday Riya! See you at 7 pm")).toBe(false);
  });
});
