// @vitest-environment jsdom
// Release A wording correction (17 Dec 2026): a single-drug ban says "Government notification prohibits" only when
// the gazette notification itself was read (Class A). A ban that rests only on CDSCO's consolidated banned-drugs list
// (Class B) says only that CDSCO lists it. Classes C and D keep the neutral review notice. Rules and holds unchanged.
import { readdirSync, readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { BannedWarning } from "../src/components/BannedWarning";
import { banFor, type BannedRule } from "../src/lib/banned";
import { setLang, translate } from "../src/lib/i18n";
import { parseMedicine } from "../src/lib/normalise";

const served = JSON.parse(readFileSync("public/data/banned.json", "utf8")).rules as BannedRule[];
const singles = served.filter((r) => r.salts.length === 1);
const cfg = JSON.parse(readFileSync("data/curated/banned-singles.json", "utf8")).rules as { entry: string; kind: string; group: string; evidence: string }[];
const LANGS = ["en", "hi", "mr"] as const;

afterEach(() => { cleanup(); act(() => setLang("en")); });

function show(rule: BannedRule, lang: (typeof LANGS)[number]) {
  act(() => setLang(lang));
  render(<BannedWarning ban={{ rule, kind: rule.kind }} />);
}

/** a minimal CSV reader for the impact sheet (quoted fields, commas inside quotes) */
function csv(path: string): Record<string, string>[] {
  const text = readFileSync(path, "utf8").replace(/^﻿/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

describe("the served rules carry their evidence class", () => {
  it("24 banned single-drug rules: 7 gazette-read (Class A), 17 CDSCO-list-only (Class B); 6 under review", () => {
    const banned = singles.filter((r) => r.kind === "banned");
    expect(banned.filter((r) => r.evidence === "gazette")).toHaveLength(7);
    expect(banned.filter((r) => r.evidence === "consolidated-list")).toHaveLength(17);
    expect(banned.filter((r) => !r.evidence)).toHaveLength(0);
    expect(singles.filter((r) => r.kind === "review")).toHaveLength(6);
  });
  it("the served evidence matches the curated classification, rule for rule", () => {
    expect(singles).toHaveLength(cfg.length);
    singles.forEach((r, i) => { expect(r.kind).toBe(cfg[i].kind); expect(r.evidence).toBe(cfg[i].evidence); });
  });
});

describe.each(LANGS)("ban wording (%s)", (lang) => {
  const gazetteTitle = translate(lang, "banned.singleTitle");
  const listTitle = translate(lang, "banned.listTitle");
  it("the two titles differ, and the list wording names CDSCO", () => {
    expect(listTitle).not.toBe(gazetteTitle);
    expect(listTitle).toContain("CDSCO");
    expect(translate(lang, "banned.listText")).toContain("CDSCO");
  });
  it("Class A shows the government-notification wording with its notification, date and source link", () => {
    for (const r of singles.filter((x) => x.kind === "banned" && x.evidence === "gazette")) {
      show(r, lang);
      const w = screen.getByTestId("banned-warning");
      expect(w).toHaveAttribute("data-evidence", "gazette");
      expect(w.textContent).toContain(gazetteTitle);
      expect(w.textContent).not.toContain(listTitle);
      expect(w.textContent).toContain(r.notification);
      expect(w.textContent).toContain(r.date);
      expect(w.querySelector("a[href*='cdsco.gov.in']")).not.toBeNull();
      cleanup();
    }
  });
  it("Class B shows the CDSCO-list wording, never the government-notification wording", () => {
    for (const r of singles.filter((x) => x.kind === "banned" && x.evidence === "consolidated-list")) {
      show(r, lang);
      const w = screen.getByTestId("banned-warning");
      expect(w).toHaveAttribute("data-evidence", "consolidated-list");
      expect(w.textContent).toContain(listTitle);
      expect(w.textContent).not.toContain(gazetteTitle);
      expect(w.textContent).toContain(r.notification);
      expect(w.textContent).toContain(r.date);
      expect(w.querySelector("a[href*='cdsco.gov.in']")).not.toBeNull();
      cleanup();
    }
  });
  it("Classes C and D show the neutral review notice, not a ban", () => {
    for (const r of singles.filter((x) => x.kind === "review")) {
      show(r, lang);
      expect(screen.getByTestId("review-warning").textContent).toContain(translate(lang, "banned.reviewTitle"));
      expect(screen.queryByTestId("banned-warning")).toBeNull();
      cleanup();
    }
  });
  it("a single-drug rule with no evidence recorded falls back to the weaker (CDSCO-list) wording", () => {
    const { evidence: _drop, ...bare } = singles.find((x) => x.kind === "banned" && x.evidence === "gazette")!;
    show(bare as BannedRule, lang);
    expect(screen.getByTestId("banned-warning")).toHaveAttribute("data-evidence", "consolidated-list");
  });
  it("banned combinations keep their existing wording", () => {
    show(served.find((x) => x.kind === "banned" && x.salts.length > 1)!, lang);
    const w = screen.getByTestId("banned-warning");
    expect(w).toHaveAttribute("data-evidence", "fdc");
    expect(w.textContent).toContain(translate(lang, "banned.title"));
  });
});

describe("the 128 CDSCO-list-only (Class B) products stay held", () => {
  const listOnly = new Set(cfg.map((r, i) => (r.kind === "banned" && r.evidence === "consolidated-list" ? `R${String(i + 1).padStart(2, "0")}` : "")).filter(Boolean));
  const rows = csv("docs/qa/round2/regulatory-review/held-products-impact.csv").filter((r) => listOnly.has(r.rule));
  const names = new Set<string>();
  for (const f of readdirSync("public/data/names")) {
    const j = JSON.parse(readFileSync(`public/data/names/${f}`, "utf8"));
    for (const e of (Array.isArray(j) ? j : Object.values(j).flat()) as unknown[]) if (Array.isArray(e)) names.add(String(e[0]).toLowerCase());
  }
  it("there are 128 of them", () => expect(rows).toHaveLength(128));
  it("the name check is real: ordinary products are found", () => expect(names.has("dolo 650 tablet")).toBe(true));
  it("each is still under a banned rule, and that rule is Class B (CDSCO-list wording)", () => {
    for (const r of rows) {
      const m = banFor(parseMedicine(r.composition, r.dosage_form as Parameters<typeof parseMedicine>[1]), served);
      expect(m?.kind, r.product_name).toBe("banned");
      expect(m?.rule.evidence, r.product_name).toBe("consolidated-list");
    }
  });
  it("none is in the served name files, so search, photo matching, alternatives and offline data cannot reach it", () => {
    for (const r of rows) expect(names.has(r.product_name.toLowerCase()), r.product_name).toBe(false);
  });
});

describe("ordinary medicines are not labelled banned", () => {
  it.each([
    ["Paracetamol 650 mg", "tablet"], ["Amoxycillin 500 mg", "capsule"], ["Metformin 500 mg", "tablet"], ["Atorvastatin 10 mg", "tablet"],
    ["Nimesulide 100 mg", "tablet"], ["Cetirizine 10 mg", "tablet"], ["Azithromycin 500 mg", "tablet"], ["Pantoprazole 40 mg", "tablet"],
  ] as const)("%s %s", (c, f) => expect(banFor(parseMedicine(c, f), served)).toBeNull());
});
