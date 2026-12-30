// QA batch 10A (30 Dec 2026): everyday search wording, the pharmacist's cards, and injections priced per ml.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareGroup } from "../src/lib/compare";
import { data } from "../src/lib/data";
import { buildCard, buildListCards, cardLines, cardOptions, cardShareText, CONTENT_BOTTOM, drawCard, LIST_CARD_MAX, measureCard } from "../src/lib/pharmacistCard";
import { findBrands, productQuery } from "../src/lib/searchIntent";
import { createShardReader } from "../src/lib/shards";

const reader = createShardReader(async (p) => JSON.parse(readFileSync(`public${p}`, "utf8")));
const text = (q: string) => {
  const pq = productQuery(q);
  return pq.kind === "none" ? pq.reason : pq.text;
};
const first = async (q: string) => (await findBrands(text(q), reader.searchNames)).exact[0]?.name;

describe("everyday search wording", () => {
  it.each([
    ["dolo 650 price", "Dolo 650 Tablet"],
    ["buy dolo 650 online", "Dolo 650 Tablet"],
    ["dolo 650 side effects", "Dolo 650 Tablet"],
    ["Tab. Dolo 650", "Dolo 650 Tablet"],
    ["T. Dolo 650", "Dolo 650 Tablet"],
    ["t.dolo 650", "Dolo 650 Tablet"],
    ["dolo 650 mg tablet 15 tablets", "Dolo 650 Tablet"],
    ["Dolo 650 15's", "Dolo 650 Tablet"],
    ["cap. omez 20", "Omez 20mg Capsule"],
    ["cap omez 20", "Omez 20mg Capsule"],
    ["dolo 650 mg", "Dolo 650 Tablet"],
    ["Tab Dolo 650mg", "Dolo 650 Tablet"],
  ])("%s finds %s", async (q, name) => {
    expect(await first(q)).toBe(name);
  });
  it("never takes an unfinished number with a unit for a longer one", async () => {
    expect(await first("dolo 65 mg")).toBeUndefined();
  });
  it("finds a syrup typed as on a prescription", async () => {
    const { exact } = await findBrands(text("syp. calpol"), reader.searchNames);
    expect(exact.length).toBeGreaterThan(0);
    expect(exact.every((h) => /^Calpol/.test(h.name) && ["suspension", "drops", "syrup"].includes(h.form))).toBe(true);
  });
  it("keeps strengths: only a count of tablets is dropped, and a release label in brackets stays", () => {
    expect(text("amlodipine 5 atenolol 50 tablets")).toBe("amlodipine 5 atenolol 50 tablets");
    expect(text("dolo 650 tablets")).toBe("dolo 650 tablets");
    expect(text("telma 40 strip of 15")).toBe("telma 40");
    expect(text("vitamin d3 60,000 iu")).toBe("vitamin d3 60000 iu");
    expect(text("telmisartan 40 12.5")).toBe("telmisartan 40 12.5");
    expect(text("metformin 500 (SR)")).toBe("metformin 500 sr");
    expect(text("price")).toBe("no-letters");
  });
  it("reads clavulanic acid and potassium clavulanate as one ingredient", () => {
    const names = data.search.search(text("amoxicillin 500mg + clavulanic acid 125mg")).map((m) => m.name);
    expect(names[0]).toBe("Amoxycillin 500mg and Potassium Clavulanate 125mg Tablets IP");
    expect(names.every((n) => /amox/i.test(n) && /clav/i.test(n))).toBe(true);
  });
});

describe("the pharmacist's cards", () => {
  const item = (n: number) => ({ name: `Medicine ${n}`, descriptor: "paracetamol=650 mg | tablet | immediate", choice: "Keep current brand", careful: false });
  it("puts every saved medicine on a card, and names those that couldn't be", () => {
    const cards = buildListCards(Array.from({ length: 11 }, (_, i) => item(i + 1)), ["Lupisulide Cold Tablet"]);
    expect(cards.map((c) => c.list?.length)).toEqual([LIST_CARD_MAX, 3]);
    expect(cards.map((c) => c.title)).toEqual(["StripWise — My Medicines, card 1 of 2", "StripWise — My Medicines, card 2 of 2"]);
    expect(cardLines(cards[0]).some((l) => /not on this card/.test(l.label))).toBe(false);
    expect(cardLines(cards[1])).toContainEqual({ label: "Also saved, but not on this card", value: "Lupisulide Cold Tablet" });
    expect(buildListCards([item(1)])[0].title).toBe("StripWise — My Medicines (composition reference)");
    expect(buildListCards([])).toHaveLength(1);
  });
  it("asks for a product whose price carries no warning, when there is one, and marks one that does", async () => {
    let checked = 0;
    for (const name of ["Erlot 100mg Tablet", "Corfill S Injection", "Okavir 400mg Tablet"]) {
      const hit = (await reader.searchNames(name))[0];
      const { group } = (await reader.product(hit.id, hit.shard))!;
      const c = compareGroup(group, hit.id);
      const options = cardOptions(c);
      expect(options).toHaveLength(c.tier3.janAushadhi.length + c.tier3.chains.length + c.tier2.length);
      const firstDoubtful = options.findIndex((o) => o.doubtful);
      expect(firstDoubtful).toBeGreaterThanOrEqual(0);
      expect(options.slice(firstDoubtful).every((o) => o.doubtful)).toBe(true);
      const card = buildCard({ group, prescribed: null, equivalent: options[firstDoubtful].product, doubtful: true, brandAsOf: "", pmbiAsOf: "" });
      expect(card.equivalent?.[1].value).toContain("unusual price: please check");
      checked++;
    }
    expect(checked).toBe(3);
  });
  it("sends a message without gaps", async () => {
    const { group, product } = (await reader.product("br-4oid1e", "vd"))!;
    const message = cardShareText(buildCard({ group, prescribed: product, equivalent: null, brandAsOf: "", pmbiAsOf: "" }), product, null);
    expect(message).toContain("Active ingredients: Paracetamol 650 mg\nForm and release: tablet, ordinary (immediate release)");
    expect(message).not.toMatch(/undefined|null/);
  });
  it("fits eight ordinary combinations above the footer", () => {
    const ctx = { font: "", measureText: (t: string) => ({ width: t.length * Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 30) * 0.55 }), fillRect() {}, fillText() {}, strokeRect() {} } as unknown as CanvasRenderingContext2D;
    const [card] = buildListCards(Array.from({ length: 8 }, () => ({ ...item(1), name: "Telmikind Trio 40mg/5mg/12.5mg Tablet", descriptor: "telmisartan=40 mg; amlodipine=5 mg; hydrochlorothiazide=12.5 mg | tablet | immediate", choice: "Ask for: Telmisartan 40mg, Amlodipine 5mg and Hydrochlorothiazide 12.5mg Tablets (Jan Aushadhi code 1234)", careful: true })), ["X"]);
    expect(measureCard(ctx, card, drawCard(ctx, card))).toBeLessThanOrEqual(CONTENT_BOTTOM);
  });
});
