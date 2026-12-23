import { describe, expect, it } from "vitest";
import { perUnitText, rupees, rupeesShort, savings } from "../src/lib/money";

describe("savings", () => {
  it("compares per tablet so different pack sizes are fair", () => {
    // pays ₹30 for 10 tablets (₹3 each); the official generic is ₹0.60 each
    const s = savings({ yourPrice: 30, yourQty: 10, officialPerUnit: 0.6, perDay: 2 });
    expect(s).toMatchObject({ kind: "saving", percent: 80, perMonth: 144, perYear: 1728 });
    expect(s && s.kind === "saving" && s.perUnit).toBeCloseTo(2.4);
  });

  it("works without a daily dose", () => {
    expect(savings({ yourPrice: 30, yourQty: 10, officialPerUnit: 0.6 })).toMatchObject({ kind: "saving", perMonth: null, perYear: null });
  });

  it("never reports a saving when you already pay the same or less", () => {
    expect(savings({ yourPrice: 6, yourQty: 10, officialPerUnit: 0.6 })).toMatchObject({ kind: "none" });
    expect(savings({ yourPrice: 5, yourQty: 10, officialPerUnit: 0.6 })).toMatchObject({ kind: "none" });
  });

  it("refuses to compare with missing or zero numbers", () => {
    expect(savings({ yourPrice: 0, yourQty: 10, officialPerUnit: 0.6 })).toBeNull();
    expect(savings({ yourPrice: 30, yourQty: 0, officialPerUnit: 0.6 })).toBeNull();
    expect(savings({ yourPrice: 30, yourQty: 10, officialPerUnit: 0 })).toBeNull();
    expect(savings({ yourPrice: Number.NaN, yourQty: 10, officialPerUnit: 1 })).toBeNull();
  });
});

describe("formatting", () => {
  it("formats rupees the Indian way", () => {
    expect(rupees(1234.5)).toBe("₹1,234.50");
    expect(rupees(1234567.8)).toBe("₹12,34,567.80");
    expect(rupeesShort(6)).toBe("₹6");
    expect(rupeesShort(6.6)).toBe("₹6.60");
    // QA round 3 (M6): one format everywhere, no ₹0.908 / ₹1.7 / ₹37.5
    expect(perUnitText(0.6, "tablet")).toBe("₹0.60 per tablet");
    expect(perUnitText(0.908, "tablet")).toBe("₹0.91 per tablet");
    expect(perUnitText(1.7, "ml")).toBe("₹1.70 per ml");
    expect(perUnitText(37.5, "vial")).toBe("₹37.50 per vial");
    expect(perUnitText(0.0454, "ml")).toBe("₹0.045 per ml");
    expect(perUnitText(null, "tablet")).toBe("—");
  });
});
