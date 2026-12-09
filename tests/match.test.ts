import { describe, expect, it } from "vitest";
import { compare, findMatches } from "../src/lib/match";
import { parseMedicine } from "../src/lib/normalise";
import { byName, sampleCatalog } from "./helpers";

describe("what counts as the same medicine", () => {
  it("matches the same salt, strength, form and release exactly", () => {
    expect(compare(parseMedicine("Paracetamol 500 mg tablet"), parseMedicine("Paracetamol Tablets IP 500 mg"))).toBe("exact");
  });

  it("knows pantoprazole-type tablets are always gastro-resistant, even when a listing doesn't say so", () => {
    expect(compare(parseMedicine("PANTOPRAZOLE-40MG"), parseMedicine("Pantoprazole Gastro-resistant Tablets IP 40 mg"))).toBe("exact");
    expect(parseMedicine("Rabeprazole 20 mg tablet").release).toBe("delayed");
  });

  it("does not call a plain tablet the same as a gastro-resistant one for other medicines", () => {
    expect(compare(parseMedicine("Aspirin 150 mg tablet"), parseMedicine("Aspirin Gastro-resistant Tablets IP 150 mg"))).toBe("similar");
  });

  it("never calls a different strength, form or release type equivalent", () => {
    const base = parseMedicine("Paracetamol Tablets IP 500 mg");
    expect(compare(base, parseMedicine("Paracetamol Tablets IP 650 mg"))).toBe("similar");
    expect(compare(base, parseMedicine("Paracetamol Oral Suspension IP 125 mg/5 ml"))).toBe("similar");
    expect(compare(parseMedicine("Metformin Tablets 500 mg"), parseMedicine("Metformin Prolonged-release Tablets IP 500 mg"))).toBe("similar");
  });

  it("returns nothing for a different ingredient", () => {
    expect(compare(parseMedicine("Paracetamol 500 mg"), parseMedicine("Ibuprofen 400 mg"))).toBeNull();
  });

  it("ignores the order of a combination and spelling variants", () => {
    expect(compare(parseMedicine("Paracetamol 325 mg + Aceclofenac 100 mg"), parseMedicine("Aceclofenac 100mg and Paracetamol 325mg Tablets"))).toBe("exact");
    expect(
      compare(
        parseMedicine("Amoxycillin 500 mg + Clavulanic acid 125 mg"),
        parseMedicine("Amoxycillin and Potassium Clavulanate Tablets IP 625 mg (500 mg + 125 mg)"),
      ),
    ).toBe("exact");
  });

  it("calls a combination 'probable' when one side only knows the combined strength", () => {
    expect(
      compare(parseMedicine("Amoxycillin 500 mg + Clavulanic acid 125 mg"), parseMedicine("Amoxycillin and Potassium Clavulanate Tablets IP 625 mg")),
    ).toBe("probable");
  });

  it("does not match a combination to a single ingredient", () => {
    expect(compare(parseMedicine("Paracetamol 325 mg"), parseMedicine("Aceclofenac 100mg and Paracetamol 325mg Tablets"))).toBeNull();
  });
});

describe("finding matches in the list", () => {
  it("separates exact matches from similar medicines", () => {
    const result = findMatches(parseMedicine("Paracetamol 500 mg tablet"), sampleCatalog);
    expect(result.exact.map((m) => m.name)).toEqual(["Paracetamol Tablets IP 500 mg"]);
    expect(result.similar.map((m) => m.name)).toEqual(
      expect.arrayContaining(["Paracetamol Tablets IP 650 mg", "Paracetamol Oral Suspension IP 125 mg/5 ml"]),
    );
    expect(result.similar.every((m) => !result.exact.includes(m))).toBe(true);
  });

  it("can exclude the medicine you are looking at", () => {
    const here = byName("Paracetamol Tablets IP 500 mg");
    expect(findMatches(here.parsed, sampleCatalog, here.id).exact).toEqual([]);
  });
});

import { data as realData } from "../src/lib/data";
describe("canonical key and the matcher agree", () => {
  it("calls two official medicines exact only when their keys are equal, for every pair sharing ingredients", () => {
    const bySalt = new Map<string, typeof realData.catalog>();
    for (const m of realData.catalog) {
      const k = [...m.parsed.components].map((c) => c.salt).sort().join("|");
      bySalt.set(k, [...(bySalt.get(k) ?? []), m]);
    }
    let pairs = 0;
    for (const group of bySalt.values()) {
      for (const a of group) for (const b of group) {
        if (a === b) continue;
        pairs++;
        const sameKey = a.canonicalKey !== null && a.canonicalKey === b.canonicalKey;
        expect(compare(a.parsed, b.parsed) === "exact", `${a.name} vs ${b.name}`).toBe(sameKey);
      }
    }
    expect(pairs).toBeGreaterThan(1000);
  });
});
