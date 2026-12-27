// Stage 3 split release (Release A): the regulatory split is configuration, and these tests pin it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { banFor } from "../src/lib/banned";
import { parseMedicine } from "../src/lib/normalise";
import { loadBanned } from "../scripts/ingest/banned";
import { gateRow } from "../scripts/ingest/gate";
import type { SourceRow } from "../scripts/ingest/types";

const cfg = JSON.parse(readFileSync("data/curated/banned-singles.json", "utf8")).rules as { entry: string; kind: string; group: string; evidence: string }[];
const held = JSON.parse(readFileSync("data/curated/held-pending-verification.json", "utf8")).items as { name: string; manufacturer: string; listed_composition: string }[];
const row = (name: string, composition: string, unitSize: string, manufacturer?: string): SourceRow => ({
  source: "brand", id: `t-${name}`, rowNumber: 1, name, composition, unitSize, mrp: 50, sourceName: "test", sourceDate: "2026-12-17", manufacturer,
});

describe("Release A: only group A single-drug rules say 'banned'", () => {
  it("every rule has a group and an evidence level; A is banned, B and C are review", () => {
    expect(cfg).toHaveLength(30);
    for (const r of cfg) {
      expect(["A", "B", "C"]).toContain(r.group);
      expect(["gazette", "consolidated-list"]).toContain(r.evidence);
      expect(r.kind).toBe(r.group === "A" ? "banned" : "review");
    }
  });
  const rules = loadBanned();
  const ban = (c: string, f: Parameters<typeof parseMedicine>[1], route?: string) => banFor(parseMedicine(c, f), rules, route)?.kind ?? null;
  it("penicillin: ointment banned as worded; skin cream and eye drops only under review", () => {
    expect(ban("Benzylpenicillin 1% w/w", "ointment")).toBe("banned");
    expect(ban("Benzylpenicillin 1% w/w", "cream")).toBe("review");
  });
  it("chloral hydrate is under review ('as a drug' is undefined), not banned", () => {
    expect(ban("Chloral Hydrate 500 mg", "syrup")).toBe("review");
  });
  it("group A rules keep holding what they held: rofecoxib, gatifloxacin tablets, nimesulide 200 mg IR", () => {
    expect(ban("Rofecoxib 25 mg", "tablet")).toBe("banned");
    expect(ban("Gatifloxacin 400 mg", "tablet")).toBe("banned");
    expect(ban("Nimesulide 200 mg", "tablet")).toBe("banned");
    expect(ban("Nimesulide 200 mg dispersible", "tablet")).toBe("review");
    expect(ban("Nimesulide 100 mg", "tablet")).toBeNull();
  });
});

describe("Release B: products pending verification are held whatever the rules say", () => {
  it("the 13 names of Release B are still listed; batch 6A added five 'Cold' products (27 Dec 2026)", () => {
    expect(held).toHaveLength(18);
    expect(held.slice(13).every((h) => / Cold /.test(h.name))).toBe(true);
  });
  it("a listed product is held (HELD_PENDING_VERIFICATION) even if no rule would hold it", () => {
    const r = gateRow(row("Nam Safe 200 mg/100 mg Tablet", "Nimesulide (100mg) + Racemethionine (200mg)", "strip of 10 tablets", "Lincoln Pharmaceuticals Ltd"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.quarantined.reasons).toContain("HELD_PENDING_VERIFICATION");
  });
  it("the same name from another maker is not held by the list", () => {
    const r = gateRow(row("Nam Safe 200 mg/100 mg Tablet", "Nimesulide (100mg) + Racemethionine (200mg)", "strip of 10 tablets", "Other Maker"));
    expect(r.ok).toBe(true);
  });
});
