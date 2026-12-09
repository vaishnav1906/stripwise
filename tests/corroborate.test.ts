import { describe, expect, it } from "vitest";
import { corroborate, nameStrengthList } from "../scripts/ingest/corroborate";
import { gateRow } from "../scripts/ingest/gate";
import { findForm, parseMedicine } from "../src/lib/normalise";

const check = (name: string, composition: string) => corroborate(name, parseMedicine(composition, "tablet"));

describe("confirming a two-ingredient row from its name", () => {
  it("reads strength lists in names", () => {
    expect(nameStrengthList("Eripar SP 100mg/325mg/15mg Tablet")).toEqual([100, 325, 15]);
    expect(nameStrengthList("Alkem Cold 5 mg/500 mg/5 mg Tablet")).toEqual([5, 500, 5]);
    expect(nameStrengthList("Azithral Junior 200mg/5ml Drop")).toBeNull();
  });
  it("flags a name listing more strengths than the row has ingredients", () => {
    expect(check("Acenac SP 100mg/325mg/15mg Tablet", "Aceclofenac (100mg) + Paracetamol (325mg)")).toBe("truncated");
    expect(check("Glycinova-GP 1mg/500mg/15mg Tablet ER", "Glimepiride (1mg) + Metformin (500mg)")).toBe("truncated");
  });
  it("confirms when the name lists exactly those strengths", () => {
    expect(check("Rabref D 10mg/20mg Tablet", "Domperidone (10mg) + Rabeprazole (20mg)")).toBe("confirmed");
    expect(check("Uzimet G 2mg/500mg Tablet SR", "Glimepiride (2mg) + Metformin (500mg)")).toBe("confirmed");
  });
  it("confirms when one number in the name is the total", () => {
    expect(check("Augmentin 625 Duo Tablet", "Amoxycillin (500mg) + Clavulanic Acid (125mg)")).toBe("confirmed");
    expect(check("Megamox-CV 375 Tablet", "Amoxycillin (250mg) + Clavulanic Acid (125mg)")).toBe("confirmed");
  });
  it("leaves everything else unverified", () => {
    expect(check("RBT-Plus Tablet", "Bromelain (90mg) + Trypsin (48mg)")).toBe("unverified");
    expect(check("Telma-H 40 Tablet", "Telmisartan (40mg) + Hydrochlorothiazide (12.5mg)")).toBe("unverified");
    expect(check("Rabref D 10mg/40mg Tablet", "Domperidone (10mg) + Rabeprazole (20mg)")).toBe("unverified");
  });
});

describe("the gate uses it", () => {
  const row = (name: string, composition: string, truncated = true, unitSize = "strip of 10 tablets") => ({
    source: "brand" as const, id: name, rowNumber: 2, name, composition, formHint: "tablet" as const, unitSize, mrp: 50,
    compositionMaybeTruncated: truncated, sourceName: "t", sourceDate: "unknown",
  });
  it("quarantines truncated and unverified combinations, and admits confirmed ones", () => {
    const t = gateRow(row("Acenac SP 100mg/325mg/15mg Tablet", "Aceclofenac (100mg) + Paracetamol (325mg)"));
    expect(!t.ok && t.quarantined.reasons).toContain("TRUNCATED_COMPOSITION");
    const u = gateRow(row("RBT-Plus Tablet", "Bromelain (90mg) + Trypsin (48mg)"));
    expect(!u.ok && u.quarantined.reasons).toContain("UNVERIFIED_COMBINATION");
    expect(gateRow(row("Augmentin 625 Duo Tablet", "Amoxycillin (500mg) + Clavulanic Acid (125mg)")).ok).toBe(true);
  });
  it("trusts a combination from a source with a single composition column", () => {
    expect(gateRow(row("Telma-H 40 Tablet", "Telmisartan (40mg) + Hydrochlorothiazide (12.5mg)", false)).ok).toBe(true);
  });
  it("reads release codes from the pack label and treats OD as ambiguous", () => {
    const dt = gateRow(row("Quincef 200mg Tablet", "Cefixime (200mg)", false, "strip of 10 tablet dt"));
    expect(dt.ok && dt.sku.parsed.release).toBe("dispersible");
    const od = gateRow(row("Nicardia 20 OD Tablet", "Nifedipine (20mg)", false));
    expect(!od.ok && od.quarantined.reasons).toContain("AMBIGUOUS_RELEASE");
  });
});

describe("more catalogue cautions", () => {
  const row = (name: string, composition: string, unitSize = "strip of 10 tablets") => ({
    source: "brand" as const, id: name, rowNumber: 2, name, composition, formHint: "tablet" as const, unitSize, mrp: 50,
    sourceName: "t", sourceDate: "unknown",
  });
  it("sets aside a single ingredient sold under a 'Plus' name", () => {
    const r = gateRow(row("Respik Plus 3mg Tablet", "Risperidone (3mg)"));
    expect(!r.ok && r.quarantined.reasons).toContain("NAME_SUGGESTS_COMBINATION");
  });
  it("counts caplets as tablets, reads litres, and rejects a tablet measured in ml", () => {
    const c = gateRow(row("Bepamol 500mg Caplet", "Paracetamol (500mg)", "strip of 10 caplets"));
    expect(c.ok && c.sku.unitType).toBe("tablet");
    const bad = gateRow(row("OH Flox 200mg Tablet", "Ofloxacin (200mg)", "strip of 60 ml Tablet"));
    expect(!bad.ok && bad.quarantined.reasons).toContain("UNPARSED_PACK");
  });
});

describe("forms that only look like tablets, and sprays", () => {
  const row = (name: string, composition: string, unitSize: string, formHint: "tablet" | "spray" = "tablet") => ({
    source: "brand" as const, id: name, rowNumber: 2, name, composition, formHint, unitSize, mrp: 50, sourceName: "t", sourceDate: "unknown",
  });
  it("gives mouth-dissolving strips their own form, so they never match tablets", () => {
    // the adapter takes the form hint from the name and pack label, as here
    const hint = findForm("Vomikind-Fast Strip packet of 1 Disintegrating Strip")?.form;
    const r = gateRow({ ...row("Vomikind-Fast Strip", "Ondansetron (4mg)", "packet of 1 Disintegrating Strip"), formHint: hint as never });
    expect(r.ok && r.sku.parsed.form).toBe("film");
  });
  it("counts a capsule as a capsule even when its label says tablet", () => {
    const r = gateRow({ ...row("Gasorab-DSR 30mg/20mg Capsule", "Domperidone (30mg) + Rabeprazole (20mg)", "strip of 10 tablet sr"), formHint: "capsule" as never });
    expect(r.ok && r.sku.unitType).toBe("capsule");
  });
  it("compares a nasal spray dosed per spray only by its dose count", () => {
    const ml = gateRow(row("Clearmist F Nasal Spray", "Fluticasone Propionate (50mcg)", "packet of 10 ml Nasal Spray", "spray"));
    expect(!ml.ok && ml.quarantined.reasons).toContain("UNPARSED_PACK");
    const md = gateRow(row("Flutispray Nasal Spray", "Fluticasone Propionate (50mcg)", "120 MD", "spray"));
    expect(md.ok && md.sku).toMatchObject({ unitCount: 120, unitType: "dose" });
  });
});

describe("film-coated tablets are ordinary tablets", () => {
  it("does not mistake 'film-coated' for an oral film", () => {
    const r = gateRow({ source: "brand", id: "x", rowNumber: 2, name: "Atorva 10 Film Coated Tablet", composition: "Atorvastatin (10mg)", formHint: "tablet", unitSize: "strip of 10 tablets", mrp: 50, sourceName: "t", sourceDate: "unknown" });
    expect(r.ok).toBe(true);
  });
});

describe("sachets and inhalation devices", () => {
  const row = (name: string, composition: string, unitSize: string) => ({
    source: "brand" as const, id: name, rowNumber: 2, name, composition, formHint: findForm(`${name} ${unitSize}`)?.form as never,
    unitSize, mrp: 50, sourceName: "t", sourceDate: "unknown",
  });
  it("counts sachets by the sachet whatever their weight", () => {
    const r = gateRow(row("AD 10mg Sachet", "Racecadotril (10mg)", "packet of 1 gm Sachet"));
    expect(r.ok && r.sku).toMatchObject({ unitCount: 1, unitType: "sachet" });
  });
  it("sets aside inhalation devices the parser can't name", () => {
    const r = gateRow(row("Budate 200 Transhaler", "Budesonide (200mcg)", "packet of 200 MDI Transhaler"));
    expect(!r.ok && r.quarantined.reasons).toContain("AMBIGUOUS_FORM");
  });
});
