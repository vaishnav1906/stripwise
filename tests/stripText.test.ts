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
  guessFromText,
  saltVocabulary,
} from "../src/lib/stripText";

const vocab = saltVocabulary(data.catalog.flatMap((m) => m.parsed.components.map((c) => c.salt)));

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
