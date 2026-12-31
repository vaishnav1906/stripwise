// The 3-tier comparison. Every product in a group has the SAME canonical key (same ingredients, strengths, form
// and release type), so tiers only re-arrange true equivalents. Two rules are hard invariants here:
//   1. A per-unit comparison or saving is NEVER computed between products priced in different units (g vs ml).
//   2. For narrow-therapeutic-index and modified-release medicines there is no "best saving" badge, and a caution
//      banner always comes with the results.
import { courtCase, type CourtCase } from "./courtCases";
import { STORES, type StoreId } from "./pharmacyLinks";
import type { StoreAggregate } from "./priceReports";
import type { Product, ProductGroup } from "./shardTypes";
import type { Release } from "./types";
import { conflictingPrices, priceStatus } from "./priceStatus";
import { listingKey, withoutCopies } from "./brandKey";
import { isInsulin } from "./flags";
import { releaseLabel, type ReleaseLabel } from "./releaseLabel";
import { percentLess } from "./money";


export const ESTABLISHED_MANUFACTURERS = [
  "Sun Pharma", "Cipla", "Dr. Reddy", "Mankind", "Alkem", "Lupin", "Torrent", "Zydus", "Intas", "Abbott", "GSK",
  "GlaxoSmithKline", "Pfizer", "Sanofi", "Micro Labs", "Aristo", "MacLeods", "Glenmark", "Ipca", "USV", "Emcure",
  "Alembic", "Biocon", "AstraZeneca", "Novartis",
];

const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const LIST = ESTABLISHED_MANUFACTURERS.map(tokens);

/**
 * "Sun Pharmaceutical Industries Ltd" is Sun Pharma; "Glaxo SmithKline Pharmaceuticals Ltd" is GlaxoSmithKline;
 * "Plusvision" is not USV. Words must match in order, each maker word starting with the list word.
 */
export function isEstablished(manufacturer: string): boolean {
  const m = tokens(manufacturer);
  if (m.length === 0) return false;
  const joined = m.join("");
  return LIST.some((want) => {
    if (want.length === 1 && want[0].length >= 6 && joined.startsWith(want[0])) return true; // "glaxo smithkline"
    for (let i = 0; i + want.length <= m.length; i++) {
      if (want.every((w, j) => (j === want.length - 1 ? m[i + j].startsWith(w) : m[i + j] === w))) return true;
    }
    return false;
  });
}

export const CAUTION_TEXT = "Consult your doctor before switching brands for this medication.";
const MODIFIED: Release[] = ["sustained", "delayed", "dispersible", "dissolving"];

export type Alternative = {
  product: Product;
  /** False when priced in a different unit from the reference: then no saving is ever shown */
  comparable: boolean;
  /** Positive when cheaper than the reference, per unit, in rupees */
  savingPerUnit: number | null;
  savingPercent: number | null;
  savingPerMonth: number | null;
  /** A brand priced under a quarter of the median unit price of the group's brands (3+ priced in the same unit): shown, but
   *  never given the "best saving" badge or the headline, and flagged so the person confirms the price first.
   *  (Under a tenth until 23 Dec 2026; raised after "Alice 650mg" at Rs 0.33 against a median of Rs 1.90 drove an
   *  86% headline for Dolo 650.) */
  unusuallyCheap?: boolean;
  /** A brand price more than UNUSUALLY_HIGH times the group's middle brand price: a data error, or a costly original brand */
  unusuallyHigh?: boolean;
  /** The same name and pack is listed more than once in the source at different prices: [lowest, highest]. Shown as
   *  a range; never wins the badge, since which figure is right is not known */
  conflictRange?: [number, number];
  /** Modified release only: the product's own release label, set when it differs from the reference's (see otherRelease) */
  otherLabel?: ReleaseLabel | "none";
};

/** Why a listed price may be a data error (see Alternative) */
export type PriceWarning = Pick<Alternative, "unusuallyCheap" | "unusuallyHigh" | "conflictRange">;

export type CachedPrice = { productId: string; store: StoreId; sellingPrice: number; observedAt: string };

export type StoreRow = {
  store: StoreId | "local";
  name: string;
  url: string | null;
  /** What we know about the price at this store */
  price:
    | { kind: "mrp"; value: number; asOf: string }
    | { kind: "cached"; value: number; observedAt: string; ageDays: number }
    | { kind: "community"; unitPrice: number; count: number; lastReportedAt: string }
    | { kind: "unknown" };
  /** Per-pack saving against the printed MRP, only from an observed or reported price */
  savingVsMrp: number | null;
};

/** An insulin mixture recorded only as its proportions ("30 %"): 40 and 100 IU/ml can't be told apart, so nothing is
 *  compared with it. One whose strength is known reads "30 % of 100 iu/ml" (insulinPerMl in normalise.ts). */
export const strengthUnstated = (descriptor: string): boolean =>
  descriptor.split(" | ")[0].split("; ").some((part) => isInsulin(part.split("=")[0]) && part.endsWith(" %"));

export type Comparison = {
  group: ProductGroup;
  caution: { nti: boolean; modifiedRelease: boolean; text: string | null };
  tier1: { product: Product; stores: StoreRow[] } | null;
  tier2: Alternative[];
  tier3: { janAushadhi: Alternative[]; chains: Alternative[] };
  /** The cheapest comparable alternative, when a badge is allowed at all */
  bestSavingId: string | null;
  /** The biggest saving whatever kind of price it uses (for the spoken summary, which then says the prices are from
   *  different dates when they are); null when careful or none */
  bestAnyId: string | null;
  /** the category-ban notification awaiting review, when the group is not compared because of it */
  review: string | null;
  /** an insulin whose strength per ml the source doesn't state: not compared */
  noStrength: boolean;
  /** the combination was prohibited and is before the courts: a neutral note, and no online shops (see courtCases.ts) */
  court: CourtCase | null;
  /** Modified release only: the label the comparison is made for (the reference's, or the one typed), null if none */
  releaseLabel: ReleaseLabel | null;
  /** Modified release only: the same ingredients and strength with a different release label (SR vs XL). Not called the
   *  same medicine, never given a saving: listed apart, with "ask your pharmacist". */
  otherRelease: Alternative[];
  /** What is wrong with the reference product's own listed price, if anything */
  refWarning: PriceWarning;
};

export type CompareOptions = {
  /** Tier 2: only the established manufacturers (default: all brands) */
  establishedOnly?: boolean;
  /** Units taken per day, for a monthly figure */
  perDay?: number;
  /** Date label for catalogue MRPs, e.g. "Nov 2022" */
  mrpAsOf?: string;
  cached?: CachedPrice[];
  community?: StoreAggregate[];
  now?: Date;
  /** Modified release without a reference product: the release label typed (Check page), e.g. "SR" */
  releaseLabel?: ReleaseLabel | null;
};

const CACHE_TTL_DAYS = 7;
/** A price under this share of its group's median is treated as a possible data error (see Alternative.unusuallyCheap) */
export const UNUSUALLY_CHEAP = 0.25;
/** ...and one more than this many times the median as well (Fabrimol 500: ₹57.50 a tablet, others about ₹1). Real for
 *  some original brands (Nexavar), so it is marked, never hidden; but no saving is claimed against it. */
export const UNUSUALLY_HIGH = 10;
const round2 = (n: number) => Math.round(n * 100) / 100;

function alternative(p: Product, ref: Product | null, perDay?: number): Alternative {
  const comparable = Boolean(ref && ref.unitType === p.unitType && ref.unitPrice !== null && p.unitPrice !== null);
  if (!comparable || !ref || ref.unitPrice === null || p.unitPrice === null) {
    return { product: p, comparable, savingPerUnit: null, savingPercent: null, savingPerMonth: null };
  }
  // round only what is shown: the percentage and monthly figure come from the exact difference
  const exact = ref.unitPrice - p.unitPrice;
  return {
    product: p,
    comparable: true,
    savingPerUnit: round2(exact),
    savingPercent: ref.unitPrice > 0 ? percentLess(exact, ref.unitPrice) : null,
    savingPerMonth: perDay && perDay > 0 ? round2(exact * perDay * 30) : null,
  };
}

/** Cheapest first; products without a price go last; ties by name so the order never jumps around. */
const byUnitPrice = (a: Product, b: Product) => (a.unitPrice ?? Infinity) - (b.unitPrice ?? Infinity) || a.name.localeCompare(b.name);

export function storeRows(product: Product, opts: Pick<CompareOptions, "cached" | "community" | "now" | "mrpAsOf"> = {}): StoreRow[] {
  const now = opts.now ?? new Date();
  const rows: StoreRow[] = [
    {
      store: "local",
      name: "Local pharmacy (printed MRP)",
      url: null,
      price: product.mrp > 0 ? { kind: "mrp", value: product.mrp, asOf: opts.mrpAsOf ?? "" } : { kind: "unknown" },
      savingVsMrp: null,
    },
  ];
  for (const store of STORES) {
    const cached = (opts.cached ?? [])
      .filter((c) => c.productId === product.id && c.store === store.id)
      .map((c) => ({ ...c, ageDays: Math.floor((now.getTime() - Date.parse(c.observedAt)) / 86_400_000) }))
      .filter((c) => c.ageDays >= 0 && c.ageDays <= CACHE_TTL_DAYS && c.sellingPrice > 0)
      .sort((a, b) => a.ageDays - b.ageDays)[0];
    const reported = (opts.community ?? []).find((c) => c.store === store.name);
    let price: StoreRow["price"] = { kind: "unknown" };
    let saving: number | null = null;
    if (cached) {
      price = { kind: "cached", value: cached.sellingPrice, observedAt: cached.observedAt, ageDays: cached.ageDays };
      saving = product.mrp > 0 ? round2(product.mrp - cached.sellingPrice) : null;
    } else if (reported) {
      price = { kind: "community", unitPrice: reported.medianUnitPrice, count: reported.count, lastReportedAt: reported.lastReportedAt };
      saving = product.unitPrice !== null ? round2((product.unitPrice - reported.medianUnitPrice) * product.unitCount) : null;
    }
    rows.push({ store: store.id, name: store.name, url: store.searchUrl(product.name), price, savingVsMrp: saving });
  }
  return rows;
}

/**
 * Arrange one equivalence group into the three tiers.
 * `referenceId` is the product the person searched for (a brand, or an official generic); null for a composition.
 */
export function compareGroup(group: ProductGroup, referenceId: string | null, opts: CompareOptions = {}): Comparison {
  const ref = referenceId ? (group.products.find((p) => p.id === referenceId) ?? null) : null;
  // a composition that may fall under a category ban (awaiting a qualified reviewer) is never compared
  // an exact copy of a listing is shown once, and the product's own copy isn't "another brand"
  const brands = withoutCopies(group.products.filter((p) => p.source === "brand" && p.id !== ref?.id && !(ref?.source === "brand" && listingKey(p) === listingKey(ref))));
  const noStrength = strengthUnstated(group.descriptor);
  const all = group.review || noStrength ? [] : [...brands, ...group.products.filter((p) => p.source !== "brand" && p.id !== ref?.id)];
  const alt = (p: Product) => alternative(p, ref, opts.perDay);

  // modified release: only the same release label is "the same"; SR vs XL, ER, PR... is listed apart (see releaseLabel.ts)
  const label = group.release === "sustained" ? (ref ? releaseLabel(ref.name) : (opts.releaseLabel ?? null)) : null;
  const splitByLabel = group.release === "sustained" && (ref !== null || label !== null);
  const sameLabel = (p: Product) => !splitByLabel || releaseLabel(p.name) === label;
  const others = all.filter(sameLabel);
  const otherRelease = all
    .filter((p) => !sameLabel(p))
    .sort(byUnitPrice)
    .map((p): Alternative => ({ product: p, comparable: false, savingPerUnit: null, savingPercent: null, savingPerMonth: null, otherLabel: releaseLabel(p.name) ?? "none" }));

  const tier2 = others
    .filter((p) => p.source === "brand" && (!opts.establishedOnly || isEstablished(p.manufacturer)))
    .sort(byUnitPrice)
    .map(alt);
  const janAushadhi = others.filter((p) => p.source === "pmbi").sort(byUnitPrice).map(alt);
  const chains = others.filter((p) => p.source === "chain").sort(byUnitPrice).map(alt);

  // a BRAND price far below the other brands' prices is often a data error: it is shown, but can't win the badge.
  // Official Jan Aushadhi and generic-chain prices are meant to be far lower, so they are never flagged and are not
  // part of the median.
  const medianByUnit = new Map<string, number>();
  for (const unit of new Set(group.products.map((p) => p.unitType))) {
    const prices = group.products.filter((p) => p.source === "brand" && p.unitType === unit && p.unitPrice !== null && p.unitPrice > 0).map((p) => p.unitPrice!).sort((a, b) => a - b);
    if (prices.length >= 3) medianByUnit.set(unit, prices.length % 2 ? prices[(prices.length - 1) / 2] : (prices[prices.length / 2 - 1] + prices[prices.length / 2]) / 2);
  }
  const conflicts = conflictingPrices(group.products);
  const warningFor = (p: Product): PriceWarning => {
    const w: PriceWarning = {};
    const range = conflicts.get(p.id);
    if (range) w.conflictRange = range;
    const m = p.source === "brand" ? medianByUnit.get(p.unitType) : undefined;
    if (m !== undefined && p.unitPrice !== null && p.unitPrice < UNUSUALLY_CHEAP * m) w.unusuallyCheap = true;
    if (m !== undefined && p.unitPrice !== null && p.unitPrice > UNUSUALLY_HIGH * m) w.unusuallyHigh = true;
    return w;
  };
  // the same price carries the same warning wherever it is listed, whatever it is compared with
  for (const a of [...tier2, ...janAushadhi, ...chains, ...otherRelease]) Object.assign(a, warningFor(a.product));

  const nti = group.nti;
  const modifiedRelease = MODIFIED.includes(group.release);
  const careful = nti || modifiedRelease;

  const refWarning = ref ? warningFor(ref) : {};
  let bestSavingId: string | null = null;
  let bestAnyId: string | null = null;
  // nothing is "best" against a price that is probably wrong
  if (!careful && ref && !refWarning.unusuallyHigh) {
    const any = [...tier2, ...janAushadhi, ...chains]
      .filter((a) => a.comparable && !a.unusuallyCheap && !a.conflictRange && a.savingPerUnit !== null && a.savingPerUnit > 0)
      .sort((a, b) => (b.savingPerUnit ?? 0) - (a.savingPerUnit ?? 0))[0];
    bestAnyId = any?.product.id ?? null;
    const best = [...tier2, ...janAushadhi, ...chains]
      // the badge only goes between prices of the same kind (a 2022 listed price is not set against a current official one)
      .filter((a) => priceStatus(a.product) === priceStatus(ref))
      .filter((a) => a.comparable && !a.unusuallyCheap && !a.conflictRange && a.savingPerUnit !== null && a.savingPerUnit > 0)
      .sort((a, b) => (b.savingPerUnit ?? 0) - (a.savingPerUnit ?? 0))[0];
    bestSavingId = best?.product.id ?? null;
  }

  return {
    group,
    caution: { nti, modifiedRelease, text: careful ? CAUTION_TEXT : null },
    tier1: ref && ref.source !== "pmbi" ? { product: ref, stores: storeRows(ref, opts) } : null,
    tier2,
    tier3: { janAushadhi, chains },
    bestSavingId,
    bestAnyId,
    review: group.review ?? null,
    noStrength,
    court: courtCase(group.descriptor.split(" | ")[0].split("; ").map((x) => x.split("=")[0].trim())),
    releaseLabel: label,
    otherRelease,
    refWarning,
  };
}
