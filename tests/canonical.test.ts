import { describe, expect, it } from "vitest";
import { canonicalDescriptor, canonicalKey } from "../src/lib/canonical";
import { parseMedicine } from "../src/lib/normalise";

const key = (text: string, form?: Parameters<typeof parseMedicine>[1]) => canonicalKey(parseMedicine(text, form));

describe("canonical equivalence key", () => {
  it("gives messy spellings of the same combination the same key", () => {
    const a = key("Amoxycillin 500mg + Clavulanic Acid 125mg Tablets");
    const b = key("Amoxicillin (500mg) + Clavulanate Potassium (125mg) Tablet");
    const c = key("Potassium Clavulanate 125 mg and Amoxicillin 500 mg Tablets IP");
    expect(a).not.toBeNull();
    expect(b).toBe(a);
    expect(c).toBe(a);
  });
  it("treats 500 mcg and 0.5 mg as the same strength, and 125 mg/5 ml as 25 mg/ml", () => {
    expect(key("Clonazepam 0.5 mg Tablets")).toBe(key("Clonazepam 500 mcg Tablets"));
    expect(key("Paracetamol Suspension 125 mg/5 ml")).toBe(key("Paracetamol Suspension 25 mg/ml"));
  });
  it("keeps different strengths apart", () => {
    expect(key("Clonazepam 0.5 mg Tablets")).not.toBe(key("Clonazepam 0.25 mg Tablets"));
    expect(key("Paracetamol 500 mg Tablets")).not.toBe(key("Paracetamol 650 mg Tablets"));
  });
  it("keeps slow-release, gastro-resistant and plain tablets apart", () => {
    const plain = key("Metformin 500 mg Tablets");
    const sr = key("Metformin 500 mg Sustained Release Tablets");
    const er = key("Metformin SR 500 mg Tablets");
    expect(sr).not.toBe(plain);
    expect(er).toBe(sr);
    expect(key("Diclofenac Gastro-resistant Tablets 50 mg")).not.toBe(key("Diclofenac Tablets 50 mg"));
  });
  it("keeps forms apart", () => {
    expect(key("Paracetamol 500 mg Tablets")).not.toBe(key("Paracetamol 500 mg Capsules"));
    expect(key("Ondansetron 4 mg Tablets")).not.toBe(key("Ondansetron Injection 4 mg"));
  });
  it("gives no key when a strength is missing", () => {
    expect(key("Calamine Lotion IP")).toBeNull();
    expect(key("Paracetamol Tablets")).toBeNull();
    expect(canonicalDescriptor(parseMedicine("Paracetamol Tablets"))).toBeNull();
  });
  it("is readable and stable", () => {
    expect(canonicalDescriptor(parseMedicine("Paracetamol Tablets IP 500 mg"))).toBe("paracetamol=500 mg | tablet | immediate");
    expect(key("Paracetamol Tablets IP 500 mg")).toMatch(/^[0-9a-z]{22}$/);
  });
});

describe("thyroxine names", () => {
  it("treats the IP name 'Thyroxine Sodium' and 'Levo-Thyroxine Sodium' as levothyroxine", () => {
    const k = key("Levothyroxine Sodium Tablets IP 50 mcg");
    expect(key("Thyroxine Sodium Tablets IP 50mcg")).toBe(k);
    expect(key("Levo-Thyroxine Sodium Tablets IP 50 mcg")).toBe(k);
    expect(key("Thyroxine (50mcg)", "tablet")).toBe(k);
    expect(key("Thyroxine Sodium Tablets IP 25mcg")).not.toBe(k);
  });
});
