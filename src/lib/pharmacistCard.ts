// The card a person can save or send on WhatsApp and show at the pharmacy counter, even with no signal.
// buildCard() decides WHAT goes on it (pure, unit-tested); drawCard() paints it on a 1080x1350 canvas.
import { CAUTION_TEXT, type Comparison } from "./compare";
import { isInsulin } from "./flags";
import type { Product, ProductGroup } from "./shardTypes";
import type { Release } from "./types";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

// REVIEW_NEEDED: the Hindi wording should be checked by a native speaker (ideally a pharmacist) before final release.
export const NOTE_EN = "Please dispense an exact-composition, exact-strength, exact-release equivalent only. Do not substitute sustained-release or enteric-coated forms with plain tablets.";
export const NOTE_HI = "कृपया केवल समान संरचना, समान मात्रा और समान रिलीज़ प्रकार वाली दवा ही दें। सस्टेंड-रिलीज़ या एंटरिक-कोटेड दवा की जगह सामान्य गोली न दें।";
export const DISCLAIMER = "Information only, not medical advice. Confirm with your doctor or pharmacist.";

const RELEASE_TEXT: Record<Release, string> = {
  immediate: "ordinary (immediate release)",
  sustained: "sustained / extended release (SR/ER/XR/CR)",
  delayed: "gastro-resistant / enteric-coated (EC/DR)",
  dispersible: "dispersible (DT)",
  dissolving: "mouth-dissolving (MD/ODT)",
  chewable: "chewable",
};

export type CardLine = { label: string; value: string };

export type CardData = {
  title: string;
  prescribed: CardLine[] | null;
  composition: CardLine[];
  equivalent: CardLine[] | null;
  /** A list of medicines instead of one comparison (from My medicines) */
  list?: { name: string; composition: string; choice: string }[];
  /** Saved medicines that are on no card (couldn't be read, or on hold) */
  missing?: string[];
  warning: string | null;
  noteEn: string;
  noteHi: string;
  footer: string;
};

/** Strengths are stored in mg; under 1 mg they read better as printed on labels: "0.05 mg" -> "50 mcg". */
export function readableStrength(text: string): string {
  return text.replace(/(\d+(?:\.\d+)?) mg\b/, (m, v: string) => {
    const n = Number(v);
    return n > 0 && n < 1 ? `${Math.round(n * 1000 * 1000) / 1000} mcg` : m;
  });
}

/** "paracetamol=650 mg; caffeine=50 mg | tablet | immediate" -> ["Paracetamol 650 mg", "Caffeine 50 mg"] */
export function ingredientsFromDescriptor(descriptor: string): string[] {
  const [salts] = descriptor.split(" | ");
  return salts.split("; ").map((part) => {
    const [salt, strength] = part.split("=");
    const name = salt.replace(/\b\w/g, (c) => c.toUpperCase());
    return strength ? `${name} ${readableStrength(strength.replace(/^TOTAL /, "(total) "))}` : name;
  });
}

const money = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function priceLine(p: Product, asOf: string): string {
  if (!(p.mrp > 0)) return "Price not listed";
  const per = p.unitPrice !== null ? ` (${money(p.unitPrice)} per ${p.unitType})` : "";
  return `${money(p.mrp)} for ${p.unitSize}${per}, ${asOf}`;
}

export function buildCard(input: {
  group: ProductGroup;
  prescribed: Product | null;
  equivalent: Product | null;
  /** its price carries a warning (possible data error): the card says so beside it */
  doubtful?: boolean;
  brandAsOf: string;
  pmbiAsOf: string;
}): CardData {
  const { group, prescribed, equivalent } = input;
  const asOf = (p: Product) => (p.source === "pmbi" ? `PMBI official list ${input.pmbiAsOf}` : `listed MRP ${input.brandAsOf}`);
  const careful = group.nti || ["sustained", "delayed", "dispersible", "dissolving"].includes(group.release);
  return {
    title: "StripWise — Medicine Composition Reference",
    prescribed: prescribed
      ? [
          { label: "Prescribed / scanned", value: prescribed.manufacturer ? `${prescribed.name} (${prescribed.manufacturer})` : prescribed.name },
          { label: "Pack and price", value: priceLine(prescribed, asOf(prescribed)) },
        ]
      : null,
    composition: [
      { label: "Active ingredients", value: ingredientsFromDescriptor(group.descriptor).join(" + ") },
      { label: "Form and release", value: `${group.form}, ${RELEASE_TEXT[group.release]}` },
    ],
    equivalent: equivalent
      ? [
          {
            label: equivalent.source === "pmbi" ? "Jan Aushadhi equivalent" : equivalent.source === "chain" ? `${equivalent.chain ?? "Generic chain"} equivalent` : "Equivalent brand",
            value: `${equivalent.name}${equivalent.drugCode ? ` (drug code ${equivalent.drugCode})` : equivalent.manufacturer && equivalent.source !== "pmbi" ? ` (${equivalent.manufacturer})` : ""}`,
          },
          { label: "Expected price", value: `${priceLine(equivalent, asOf(equivalent))}${input.doubtful ? " (unusual price: please check)" : ""}` },
        ]
      : null,
    warning: careful ? `${isInsulin(group.descriptor.split(" | ")[0]) ? "Insulin." : group.nti ? "Narrow therapeutic index medicine." : "Modified-release medicine."} ${CAUTION_TEXT}` : null,
    noteEn: NOTE_EN,
    noteHi: NOTE_HI,
    footer: DISCLAIMER,
  };
}

/** The products to offer on the card, in the page's order, but those whose price carries a warning last: the first one is
 *  what the card asks for unless the person picks another. */
export function cardOptions(c: Pick<Comparison, "tier2" | "tier3">): { product: Product; doubtful: boolean }[] {
  const all = [...c.tier3.janAushadhi, ...c.tier3.chains, ...c.tier2].map((a) => ({ product: a.product, doubtful: Boolean(a.unusuallyCheap || a.conflictRange) }));
  return [...all.filter((o) => !o.doubtful), ...all.filter((o) => o.doubtful)];
}

/** The message sent with the card */
export function cardShareText(card: CardData, prescribed: Product | null, chosen: Product | null): string {
  return [
    "StripWise: medicine composition reference",
    prescribed ? `Prescribed: ${prescribed.name}` : "",
    ...card.composition.map((l) => `${l.label}: ${l.value}`),
    chosen ? `Equivalent: ${chosen.name}${chosen.drugCode ? ` (Jan Aushadhi drug code ${chosen.drugCode})` : ""}` : "",
    card.warning ?? "",
    "Information only, not medical advice.",
  ].filter(Boolean).join("\n");
}

/** How many medicines stay readable on one card */
export const LIST_CARD_MAX = 8;

type ListCardItem = { name: string; descriptor: string; choice: string; careful: boolean };

/** Every medicine in My medicines, on as many cards as that takes; the last card names any that couldn't be put on one. */
export function buildListCards(items: ListCardItem[], missing: string[] = []): CardData[] {
  const of = Math.max(1, Math.ceil(items.length / LIST_CARD_MAX));
  return Array.from({ length: of }, (_, i) => ({
    ...buildListCard(items.slice(i * LIST_CARD_MAX, (i + 1) * LIST_CARD_MAX)),
    ...(of > 1 ? { title: `StripWise — My Medicines, card ${i + 1} of ${of}` } : {}),
    ...(i === of - 1 && missing.length > 0 ? { missing } : {}),
  }));
}

/** One card for several medicines (My medicines). */
export function buildListCard(items: ListCardItem[]): CardData {
  return {
    title: "StripWise — My Medicines (composition reference)",
    prescribed: null,
    composition: [],
    equivalent: null,
    list: items.map((i) => ({ name: i.name, composition: ingredientsFromDescriptor(i.descriptor).join(" + ") + ` (${i.descriptor.split(" | ")[1]}${i.descriptor.split(" | ")[2] !== "immediate" ? `, ${i.descriptor.split(" | ")[2]} release` : ""})`, choice: i.choice })),
    warning: items.some((i) => i.careful) ? `Some of these need care: ${CAUTION_TEXT}` : null,
    noteEn: NOTE_EN,
    noteHi: NOTE_HI,
    footer: DISCLAIMER,
  };
}

const NOT_ON_CARD = "Also saved, but not on this card";

/** The same card as text, in the order it is painted: for screen readers, and for reading without the picture. */
export function cardLines(card: CardData): CardLine[] {
  return [
    ...(card.prescribed ?? []),
    ...card.composition,
    ...(card.list ?? []).map((i) => ({ label: i.name, value: `${i.composition}. ${i.choice}` })),
    ...(card.missing ? [{ label: NOT_ON_CARD, value: card.missing.join(", ") }] : []),
    ...(card.equivalent ?? []),
    ...(card.warning ? [{ label: "Take care", value: card.warning }] : []),
  ];
}

// ---------------------------------------------------------------- drawing

type Ctx = Pick<CanvasRenderingContext2D, "fillStyle" | "font" | "fillRect" | "fillText" | "measureText" | "strokeStyle" | "lineWidth" | "strokeRect" | "textBaseline">;

const FONT = "'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif";
const HINDI_FONT = "'Noto Sans Devanagari', 'Nirmala UI', Mangal, 'Segoe UI', sans-serif";

/** Splits text into lines that fit `width`. */
export function wrap(ctx: Pick<CanvasRenderingContext2D, "measureText">, text: string, width: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The lowest point content may reach: above the footer band. */
export const CONTENT_BOTTOM = CARD_HEIGHT - 100;

/**
 * Lays out (and, when `paint`, paints) the card at a type `scale`. Returns how far down the content reached, so
 * drawCard can shrink the type until everything fits above the footer.
 */
function layout(ctx: Ctx, card: CardData, scale: number, paint: boolean): number {
  const W = CARD_WIDTH;
  const M = 64;
  const inner = W - M * 2;
  const z = (n: number) => Math.round(n * scale);
  ctx.textBaseline = "top";
  if (paint) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, CARD_HEIGHT);
    ctx.fillStyle = "#0f766e";
    ctx.fillRect(0, 0, W, 132);
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(card.title, M, 46);
  }

  let y = 164;
  const text = (t: string, size: number, weight = 400, color = "#111827", font = FONT, gap = 8) => {
    ctx.font = `${weight} ${z(size)}px ${font}`;
    ctx.fillStyle = color;
    for (const l of wrap(ctx, t, inner)) {
      if (paint) ctx.fillText(l, M, y);
      y += z(size) + z(gap);
    }
  };
  const section = (heading: string, lines: CardLine[]) => {
    text(heading.toUpperCase(), 26, 700, "#0f766e", FONT, 6);
    for (const l of lines) {
      text(l.label, 26, 400, "#4b5563", FONT, 2);
      text(l.value, 40, 700, "#111827", FONT, 6);
      y += z(4);
    }
    y += z(12);
  };

  if (card.prescribed) section("Prescribed", card.prescribed);
  if (card.composition.length) section("Exact composition", card.composition);
  if (card.equivalent) section("Equivalent to ask for", card.equivalent);
  if (card.list) {
    text("MEDICINES", 26, 700, "#0f766e", FONT, 6);
    for (const i of card.list) {
      text(i.name, 36, 700, "#111827", FONT, 2);
      text(i.composition, 30, 400, "#111827", FONT, 2);
      text(i.choice, 26, 400, "#4b5563", FONT, 8);
      y += z(4);
    }
    if (card.missing) text(`${NOT_ON_CARD}: ${card.missing.join(", ")}`, 26, 400, "#7c2d12", FONT, 8);
    y += z(8);
  }

  if (card.warning) {
    ctx.font = `700 ${z(26)}px ${FONT}`;
    const lines = wrap(ctx, `⚠ ${card.warning}`, inner - 40);
    const h = lines.length * z(36) + 32;
    if (paint) {
      ctx.fillStyle = "#fff3e3";
      ctx.fillRect(M, y, inner, h);
      ctx.strokeStyle = "#9a3412";
      ctx.lineWidth = 4;
      ctx.strokeRect(M, y, inner, h);
      ctx.fillStyle = "#7c2d12";
      lines.forEach((l, i) => ctx.fillText(l, M + 20, y + 16 + i * z(36)));
    }
    y += h + z(20);
  }

  text("NOTE FOR THE PHARMACIST", 26, 700, "#0f766e", FONT, 6);
  text(card.noteEn, 30, 400, "#111827", FONT, 6);
  text(card.noteHi, 30, 400, "#111827", HINDI_FONT, 10);

  if (paint) {
    ctx.fillStyle = "#f3f4f6";
    ctx.fillRect(0, CARD_HEIGHT - 84, W, 84);
    ctx.fillStyle = "#374151";
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText(card.footer, M, CARD_HEIGHT - 56);
  }
  return y;
}

/**
 * Paints the card. High contrast, large type: readable on a phone held up at a counter. The type shrinks in steps
 * (never below 60%) until everything fits above the footer; returns the scale used.
 */
export function drawCard(ctx: Ctx, card: CardData): number {
  let scale = 1;
  while (scale > 0.6 && layout(ctx, card, scale, false) > CONTENT_BOTTOM) scale = Math.round((scale - 0.05) * 100) / 100;
  layout(ctx, card, scale, true);
  return scale;
}

/** For tests: how far down the content reaches at a scale. */
export function measureCard(ctx: Ctx, card: CardData, scale = 1): number {
  return layout(ctx, card, scale, false);
}
