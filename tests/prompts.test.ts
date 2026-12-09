import { describe, expect, it } from "vitest";
import { buildNotFoundPrompt, buildPrompt, googleUrl, medicineSearches, notFoundSearches } from "../src/lib/prompts";
import { byName } from "./helpers";

describe("the Ask-an-AI prompt", () => {
  it("fills in the facts, names the official sources and bans dosage advice", () => {
    const p = buildPrompt({
      have: "Pantoprazole 40 mg tablet",
      havePack: "strip of 15",
      havePrice: 192.5,
      medicine: byName("Pantoprazole Gastro-resistant Tablets IP 40"),
      asOf: "2026-12-09",
    });
    expect(p).toContain("I have: Pantoprazole 40 mg tablet, strip of 15, price ₹192.50.");
    expect(p).toContain("Pantoprazole Gastro-resistant Tablets IP 40 mg, ₹10 for 10's");
    expect(p).toContain("as of 2026-12-09");
    expect(p).toMatch(/CDSCO, NPPA, Jan Aushadhi/);
    expect(p).toMatch(/Do not give dosage advice/);
  });

  it("contains no personal data fields at all, only medicine facts", () => {
    const p = buildPrompt({ have: "Paracetamol 500 mg" });
    expect(p).not.toMatch(/\b(name|email|phone|address)\b/i);
  });

  it("asks about a medicine that wasn't found", () => {
    const p = buildNotFoundPrompt("Pan 40");
    expect(p).toContain('I searched for "Pan 40"');
    expect(p).toMatch(/active ingredients/);
  });
});

describe("Google searches", () => {
  it("makes short searches, safely encoded", () => {
    expect(notFoundSearches("Pan  40")).toEqual(["Pan 40 composition", "Pan 40 generic alternative", "Pan 40 Jan Aushadhi"]);
    expect(googleUrl("Pan 40 composition")).toBe("https://www.google.com/search?q=Pan%2040%20composition");
    expect(googleUrl("a&b=c")).toBe("https://www.google.com/search?q=a%26b%3Dc");
  });
  it("makes searches for a listed medicine", () => {
    expect(medicineSearches(byName("Paracetamol Tablets IP 500"))[0]).toBe("Paracetamol 500 mg price");
  });
});
