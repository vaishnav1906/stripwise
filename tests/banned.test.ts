import { describe, expect, it } from "vitest";
import { bannedRuleFor, loadBanned } from "../scripts/ingest/banned";
import { parseMedicine } from "../src/lib/normalise";

const rules = loadBanned();
const banned = (text: string, form: Parameters<typeof parseMedicine>[1] = "tablet") => bannedRuleFor(parseMedicine(text, form), rules)?.notification ?? null;

describe("prohibited fixed-dose combinations (Section 26A)", () => {
  it("well-known banned combinations are caught", () => {
    expect(banned("Azithromycin 250 mg + Cefixime 200 mg")).not.toBeNull();
    expect(banned("Amoxicillin 250 mg + Dicloxacillin 250 mg", "capsule")).not.toBeNull();
    expect(banned("Nimesulide 100 mg + Serratiopeptidase 15 mg")).not.toBeNull();
  });

  it("only exactly the banned combination: a single ingredient, or one more ingredient, is not that ban", () => {
    expect(banned("Azithromycin 500 mg")).toBeNull();
    expect(banned("Cefixime 200 mg")).toBeNull();
  });

  it("a ban limited to a release type leaves the ordinary product alone", () => {
    expect(banned("Aceclofenac 100 mg + Paracetamol 325 mg")).toBeNull(); // legal (e.g. Zerodol-P)
    expect(banned("Aceclofenac 200 mg + Paracetamol 325 mg sustained release")).toBe("S.O. 4420(E)"); // "Aceclofenac (SR) + Paracetamol"
    expect(banned("Nimesulide 100 mg + Paracetamol 325 mg")).toBeNull();
    expect(banned("Nimesulide 100 mg + Paracetamol 325 mg dispersible")).toBe("S.O. 2394(E)"); // "... dispersible tablets"
  });

  it("a ban that names strengths applies to those strengths only", () => {
    expect(banned("Camylofin 25 mg + Paracetamol 300 mg")).toBe("S.O. 3412(E)");
    expect(banned("Camylofin 50 mg + Paracetamol 325 mg")).toBeNull();
  });

  it("stayed or quashed bans are not applied (Saridon-type paracetamol + propyphenazone + caffeine is stayed)", () => {
    expect(banned("Paracetamol 250 mg + Propyphenazone 150 mg + Caffeine 50 mg")).toBeNull();
    expect(banned("Pioglitazone 30 mg + Metformin 500 mg")).toBeNull(); // quashed by the Delhi High Court
  });

  it("every rule cites its notification and date", () => {
    expect(rules.length).toBeGreaterThan(500);
    for (const r of rules) {
      // official citations, including amendments the CDSCO list writes as "Substituted vide G.S.R. ..."
      expect(r.notification).toMatch(/^(Substituted vide )?(S\.O\.|G\.S\.R\.)/);
      expect(r.date).toMatch(/\d{2}\.\d{2}\.\d{4}/);
    }
  });
});
