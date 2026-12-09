import { describe, expect, it } from "vitest";
import { scheduleFor, type ScheduleInfo } from "../src/lib/schedules";

const code = (i: ScheduleInfo) => (i.kind === "unlisted" ? "none" : i.kind === "injection" ? "injection" : i.kind === "external-exempt" ? `exempt-${i.schedule}` : i.schedule);
const s = (salts: string[], form: Parameters<typeof scheduleFor>[1] = "tablet") => code(scheduleFor(salts, form));

describe("prescription schedules (Drugs Rules, 1945)", () => {
  it("named substances", () => {
    expect(s(["atorvastatin"])).toBe("H");
    expect(s(["metformin"])).toBe("G");
    expect(s(["alprazolam"])).toBe("H1");
    expect(s(["pregabalin"], "capsule")).toBe("H1"); // added to H1 in 2026
    expect(s(["hydroxychloroquine"])).toBe("H1"); // Section 26B order: sold under H1 conditions
  });

  it("spelling slips in the published text still match (\"Pantopiazole\")", () => {
    expect(s(["pantoprazole"])).toBe("H");
  });

  it("a combination takes the strictest schedule of its ingredients", () => {
    expect(s(["ibuprofen", "paracetamol"])).toBe("H");
    expect(s(["tramadol", "paracetamol"])).toBe("H1");
  });

  it("antibiotics and corticosteroids are covered as a class even when not named", () => {
    const amox = scheduleFor(["amoxicillin", "potassium clavulanate"], "tablet");
    expect(code(amox)).toBe("H");
    expect(amox.kind === "scheduled" && amox.byClass).toBe("antibiotic");
    expect(s(["azithromycin"])).toBe("H");
    expect(s(["budesonide"], "inhaler")).toBe("H");
  });

  it("creams, gels and drops for external use are exempt, except antibiotics and steroids", () => {
    expect(s(["clotrimazole"], "cream")).toBe("exempt-H");
    expect(s(["diclofenac"], "gel")).toBe("exempt-H");
    expect(s(["clobetasol propionate"], "cream")).toBe("H");
    expect(s(["prednisolone"], "drops")).toBe("H"); // named, and a steroid: stays covered
    expect(s(["ciprofloxacin"], "drops")).toBe("H");
    expect(s(["mupirocin"], "ointment")).toBe("H");
  });

  it("H1 and X have no external-use exemption", () => {
    expect(s(["alprazolam"], "drops")).toBe("H1");
  });

  it("not named on any schedule: 'unlisted', never 'no prescription needed'", () => {
    expect(s(["paracetamol"])).toBe("none");
    expect(s(["dapagliflozin"])).toBe("none"); // a newer medicine: prescription-only through its approval
  });
});

describe("found while checking against the retail rules", () => {
  it("ORS is not Schedule H (no key may be a bare salt word like 'sodium')", () => {
    expect(s(["sodium chloride", "potassium chloride", "sodium citrate", "dextrose"], "powder")).toBe("none");
    expect(s(["sodium valproate"])).toBe("H"); // a real Schedule H entry that starts with "sodium" still matches
  });

  it("antacids, vitamins and minerals are not scheduled", () => {
    expect(s(["dried aluminium hydroxide", "magnesium hydroxide"])).toBe("none");
    expect(s(["ferrous fumarate", "folic acid"])).toBe("none");
    expect(s(["calcium carbonate", "cholecalciferol"])).toBe("none");
  });

  it("H1 covers the newer antibiotics and anti-TB medicines; X the strictly controlled ones", () => {
    expect(s(["cefixime"])).toBe("H1");
    expect(s(["moxifloxacin"])).toBe("H1");
    expect(s(["rifampicin"])).toBe("H1");
    expect(s(["methylphenidate"])).toBe("X");
  });

  it("injections and biologicals need a doctor, even when listed only as G (insulin) or not by name", () => {
    expect(s(["insulin glargine"], "injection")).toBe("injection");
    expect(s(["ondansetron"], "injection")).toBe("injection");
    expect(s(["insulin human"], "injection")).toBe("H"); // named on H: the stricter answer stays
  });
});
