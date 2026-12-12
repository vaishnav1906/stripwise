// Round 2 regression tests for the five P0 failures of the Round 1 QA audit (docs/QA-report.md, section 16).
// Each test names the failure it guards. They must keep passing: a failure here means a safety regression.
import { describe, expect, it } from "vitest";
import { banFor, loadBanned } from "../scripts/ingest/banned";
import { corroborate } from "../scripts/ingest/corroborate";
import { gateRow } from "../scripts/ingest/gate";
import type { SourceRow } from "../scripts/ingest/types";
import { canonicalDescriptor } from "../src/lib/canonical";
import { compareGroup } from "../src/lib/compare";
import { findRoute, parseMedicine } from "../src/lib/normalise";
import { scheduleFor } from "../src/lib/schedules";
import type { ProductGroup } from "../src/lib/shardTypes";
import type { Form, Route } from "../src/lib/types";

const rules = loadBanned();
const ban = (text: string, form: Form = "tablet", route?: Route) => {
  const p = parseMedicine(text, form);
  if (route) p.route = route;
  const m = banFor(p, rules);
  return m ? `${m.kind}:${m.rule.notification}` : null;
};
const row = (name: string, composition: string, unitSize: string, extra: Partial<SourceRow> = {}): SourceRow => ({
  source: "brand", id: `t-${name}`, rowNumber: 1, name, composition, unitSize, mrp: 50, sourceName: "test", sourceDate: "2026-12-12", ...extra,
});

describe("F-03: specific bans are caught across forms, strength formats and spellings", () => {
  it("ofloxacin + ornidazole suspension ban covers the syrup (S.O. 4684(E))", () => {
    expect(ban("Ofloxacin 50 mg/5 ml + Ornidazole 125 mg/5 ml", "syrup")).toBe("banned:S.O. 4684(E)");
    expect(ban("Ofloxacin 10 mg/ml + Ornidazole 25 mg/ml", "suspension")).toBe("banned:S.O. 4684(E)");
  });
  it("ofloxacin + ornidazole injection ban covers the infusion (S.O. 4703(E))", () => {
    expect(ban("Ofloxacin 200 mg + Ornidazole 500 mg", "infusion")).toBe("banned:S.O. 4703(E)");
  });
  it("aceclofenac 50 mg + paracetamol 125 mg oral liquid, written per 5 ml or per ml (S.O. 3408(E))", () => {
    expect(ban("Aceclofenac 50 mg/5 ml + Paracetamol 125 mg/5 ml", "suspension")).toBe("banned:S.O. 3408(E)");
    expect(ban("Aceclofenac 10 mg/ml + Paracetamol 25 mg/ml", "syrup")).toBe("banned:S.O. 3408(E)");
  });
  it("escitalopram + L-methylfolate, however methylfolate is written (S.O. 4456(E))", () => {
    expect(ban("Escitalopram 10 mg + L-Methylfolate 7.5 mg")).toBe("banned:S.O. 4456(E)");
    expect(ban("Escitalopram 10 mg + L-5-Methyltetrahydrofolate Calcium 7.5 mg")).toBe("banned:S.O. 4456(E)");
  });
  it("chlorphenamine is chlorpheniramine (S.O. 2398(E))", () => {
    expect(ban("Chlorphenamine Maleate 4 mg/5 ml + Codeine Phosphate 10 mg/5 ml", "syrup")).toBe("banned:S.O. 2398(E)");
  });
  it("flupenthixol is flupentixol (S.O. 4462(E))", () => {
    expect(ban("Flupenthixol 0.5 mg + Escitalopram 10 mg")).toBe("banned:S.O. 4462(E)");
  });
  it("vitamin names with numbers and 'eq. to' wording are read as substances (found by the frozen validation set)", () => {
    expect(ban("Tranexamic acid 500 mg + Mefenamic acid 250 mg + Vitamin K1 10 mg")).toBe("banned:S.O. 3344(E)");
    // two notifications ban this combination (S.O. 244(E) of 2019 and S.O. 3430(E)): either citation is right
    expect(ban("Glucosamine Sulphate Potassium Chloride 750 mg + Calcium Carbonate 500 mg + Vitamin D3 200 IU")).toMatch(/^banned:S\.O\. (244|3430)\(E\)$/);
    expect(ban("Etofylline 77 mg + Theophylline 23 mg + Ambroxol 30 mg")).toBe("banned:S.O. 3396(E)");
  });
  it("bans limited to a release type or a kit don't reach ordinary products", () => {
    expect(ban("Metformin 500 mg + Pioglitazone 5 mg")).toBeNull(); // S.O. 4487(E) is the SR form only
    expect(ban("Metformin 500 mg + Pioglitazone 5 mg sustained release")).toBe("banned:S.O. 4487(E)");
  });
  it("a single ingredient is never an FDC ban", () => {
    expect(ban("Ofloxacin 200 mg")).toBeNull();
    expect(ban("Escitalopram 10 mg")).toBeNull();
  });
});

describe("F-04: category bans", () => {
  it("haloperidol with an anticholinergic (G.S.R. 170(E))", () => {
    expect(ban("Haloperidol 5 mg + Trihexyphenidyl 2 mg")).toBe("banned:G.S.R. 170(E)");
    expect(ban("Haloperidol 1.5 mg + Benzhexol 2 mg")).toBe("banned:G.S.R. 170(E)");
  });
  it("nalidixic acid with an anti-amoebic; loperamide with furazolidone (G.S.R. 170(E))", () => {
    expect(ban("Nalidixic Acid 300 mg + Metronidazole 200 mg")).toBe("banned:G.S.R. 170(E)");
    expect(ban("Loperamide 2 mg + Furazolidone 100 mg", "capsule")).toBe("banned:G.S.R. 170(E)");
  });
  it("analgin with any other drug; salbutamol with an antihistamine; doxycycline with vitamin C", () => {
    expect(ban("Analgin 500 mg + Paracetamol 325 mg")).toMatch(/^banned:G\.S\.R\. 405\(E\)/);
    expect(ban("Salbutamol 2 mg + Chlorpheniramine Maleate 2 mg")).toMatch(/^banned:.*G\.S\.R\. 290\(E\)/);
    expect(ban("Doxycycline 100 mg + Ascorbic Acid 500 mg", "injection")).toMatch(/^banned:G\.S\.R\. 578\(E\)/);
  });
  it("flupentixol + melitracen (G.S.R. 377(E) and 498(E))", () => {
    expect(ban("Flupentixol 0.5 mg + Melitracen 10 mg")).toMatch(/^banned:G\.S\.R\. 377\(E\)/);
  });
  it("the notification's own exceptions are respected", () => {
    expect(ban("Isoniazid 300 mg + Ethambutol 800 mg")).toBeNull(); // allowed strengths
    expect(ban("Isoniazid 300 mg + Ethambutol 600 mg")).toMatch(/^banned:G\.S\.R\. 69\(E\)/);
    expect(ban("Tamsulosin 0.4 mg + Deflazacort 30 mg", "capsule")).toBeNull();
  });
  it("internal-use bans leave eye and ear drops alone", () => {
    expect(ban("Chloramphenicol 0.5% w/v + Dexamethasone 0.1% w/v", "drops", "eye/ear")).toBeNull();
    expect(ban("Gentamicin 0.3% w/v + Dexamethasone 0.1% w/v", "drops", "eye")).toBeNull();
    expect(ban("Betamethasone 0.5 mg + Dexchlorpheniramine 2 mg")).toMatch(/^banned:.*G\.S\.R\. 255\(E\)/); // oral
  });
  it("categories that need a judgement are 'review', never 'banned'", () => {
    expect(ban("Thiamine 100 mg + Pyridoxine 100 mg + Cyanocobalamin 1 mg")).toMatch(/^review:/);
    expect(ban("Loratadine 5 mg + Pseudoephedrine 120 mg")).toMatch(/^review:/);
  });
  it("a group under review gets no alternatives and no saving badge", () => {
    const p = (id: string, mrp: number) => ({ id, source: "brand" as const, name: id, manufacturer: "x", unitSize: "10", unitCount: 10, unitType: "tablet" as const, mrp, unitPrice: mrp / 10 });
    const g: ProductGroup = { key: "k", descriptor: "a=1 mg; b=2 mg | tablet | immediate", form: "tablet", release: "immediate", nti: false, products: [p("A", 100), p("B", 10)], review: "G.S.R. 702(E) (14.10.1999)" };
    const c = compareGroup(g, "A");
    expect(c.tier2).toHaveLength(0);
    expect(c.bestSavingId).toBeNull();
    expect(c.review).toBe("G.S.R. 702(E) (14.10.1999)");
  });
});

describe("F-05 / F-06: prescription status of eye, ear, nose and topical preparations", () => {
  const kind = (s: string[], f: Form) => { const r = scheduleFor(s, f); return r.kind === "scheduled" ? r.schedule : r.kind; };
  it("antibiotic or steroid eye/ear drops are never 'no prescription' (Schedule H Note 2)", () => {
    expect(kind(["loteprednol etabonate"], "drops")).toBe("H");
    expect(kind(["amikacin"], "drops")).toBe("H");
    expect(kind(["tobramycin", "dexamethasone"], "drops")).toBe("H");
    expect(kind(["fluticasone propionate"], "spray")).toBe("H");
  });
  it("other eye drops keep the Note 2 exemption", () => {
    expect(kind(["timolol"], "drops")).toBe("external-exempt");
  });
  it("hydroquinone for external use is covered (Schedule H Note 4)", () => {
    expect(kind(["hydroquinone"], "cream")).toBe("H");
  });
});

describe("F-01: the route is part of what a medicine is", () => {
  const d = (text: string, form?: Form) => canonicalDescriptor(parseMedicine(text, form));
  it("eye drops, ear drops, eye/ear drops and nasal drops never share a key (EQ-R-01..03)", () => {
    const eye = d("Ciprofloxacin 0.3% w/v Eye Drops");
    const ear = d("Ciprofloxacin 0.3% w/v Ear Drops");
    const both = d("Ciprofloxacin 0.3% w/v Eye/Ear Drops");
    expect(new Set([eye, ear, both]).size).toBe(3);
    expect(d("Xylometazoline 0.1% w/v Nasal Drops")).not.toBe(d("Xylometazoline 0.1% w/v Eye Drops"));
  });
  it("drops with no stated route get no key at all", () => {
    expect(d("Ciprofloxacin 0.3% w/v Drops")).toBeNull();
  });
  it("vaginal, dental and eye products differ from skin and oral ones (EQ-R-04, EQ-R-06)", () => {
    expect(d("Clotrimazole 100 mg Vaginal Tablet")).not.toBe(d("Clotrimazole 100 mg Tablet"));
    expect(d("Lignocaine 2% w/w Dental Gel")).not.toBe(d("Lignocaine 2% w/w Gel"));
    expect(d("Tacrolimus 0.03% w/w Eye Ointment")).not.toBe(d("Tacrolimus 0.03% w/w Ointment"));
  });
  it("brand names and release words are not routes", () => {
    expect(findRoute("Otic 200mg Tablet", "tablet")).toBeUndefined();
    expect(findRoute("Clonazepam Mouth Dissolving Tablets", "tablet")).toBeUndefined();
  });
  it("the import holds back drops whose label states no route", () => {
    const r = gateRow(row("Cinfax Drop", "Ciprofloxacin (0.3% w/v)", "packet of 5 ml Drop", { formHint: "drops" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.quarantined.reasons).toContain("AMBIGUOUS_ROUTE");
    const e = gateRow(row("Ciprovit Ear Drop", "Ciprofloxacin (0.3% w/v)", "packet of 10 ml Ear Drop", { formHint: "drops" }));
    expect(e.ok && e.sku.parsed.route).toBe("ear");
  });
});

describe("F-02: truncated combinations are not let in", () => {
  it("a two-ingredient row under a name that usually means three is not confirmed by matching numbers", () => {
    expect(corroborate("Rosutor Gold 10/75 Capsule", parseMedicine("Rosuvastatin (10mg) + Clopidogrel (75mg)", "capsule"))).toBe("unverified");
    expect(corroborate("Augpen LB 625 Tablet", parseMedicine("Amoxycillin (500mg) + Clavulanic Acid (125mg)"))).toBe("unverified");
  });
  it("ordinary two-ingredient names are still confirmed by their strengths", () => {
    expect(corroborate("Zerodol-P 100mg/325mg Tablet", parseMedicine("Aceclofenac (100mg) + Paracetamol (325mg)"))).toBe("confirmed");
  });
});
