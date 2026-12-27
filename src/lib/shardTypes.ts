// The on-demand data files under public/data/. Kept compact (arrays, not objects) because there are ~177,000 rows.
import type { PackUnit, Release, Form } from "./types";

export const SHARD_VERSION = 1;

/** Where a row came from. */
export const Src = { Pmbi: 0, Brand: 1, Chain: 2 } as const;
export type Src = (typeof Src)[keyof typeof Src];

/** [id, source, name, manufacturer, unitSize, unitCount, unitType, mrp, drugCode, chain, checkedAsOf?] */
export type ShardItem = [string, Src, string, string, string, number, PackUnit, number, number, string, string?];

/** [descriptor, form, release, nti (1/0), items, review?]; the descriptor hashes to the group's key. review: the
 *  category-ban notification a reviewer has to rule on; while set, the group is listed but never compared. */
export type ShardGroup = [string, Form, Release, 0 | 1, ShardItem[], string?];

export type ShardFile = { v: number; g: Record<string, ShardGroup> };

/** [name, id, shard, pack, form, release] for brand and chain products, filed by the first letters of the name */
/** [name, id, shard, pack, form, release, maker?]: the maker is given only when the same name belongs to different
 *  medicines from different makers ("Rin 150mg": ranitidine, or roxithromycin), so search can warn and tell them apart */
export type NameEntry = [string, string, string, string, Form, Release, string?];
/** A name file is either the entries, or (when it would be big) a note that it is split by one more letter */
export type NamesFile = { v: number; n: NameEntry[] } | { v: number; split: string[] };

/** Per first letter: each brand name's first word -> the name file(s) it is in (see nearNames) */
export type TypoIndexFile = { v: number; w: Record<string, string | string[]> };
/** The key of a letter's typo index among the name files: written as names/typo-<letter>.json */
export const typoIndexKey = (letter: string) => `typo-${letter}`;
/** Each brand name's first word WITHOUT its first letter (its "tail") -> { first letter -> name file(s) }. It finds a
 *  slip in the FIRST letter ("Kolmark", "olmark", "xOlmark", "lOmark" for "Olmark"), which the typo index, filed by
 *  first letter, cannot. */
export type TailIndexFile = { v: number; w: Record<string, Record<string, string | string[]>> };
/** The tail index is split by the tail's first two letters: names/tail-<two letters>.json */
export const tailIndexKey = (tail: string) => `tail-${tail.slice(0, 2)}`;

export type SourceCredit = { name: string; asOf: string; author?: string; licence?: string; url?: string };

export type Manifest = {
  v: number;
  pmbi: SourceCredit;
  brands: SourceCredit | null;
  counts: { skus: number; pmbi: number; brands: number; chains: number; groups: number; shards: number; nameFiles: number; kendras?: number };
  /** FNV-1a over every shard's text in name order: the guard recomputes it */
  digest: string;
  /** The 2-letter name-index files that exist, so search never asks for a missing one */
  namePrefixes?: string[];
  /** The Kendra directory files that exist (empty until the official list is supplied) */
  kendraFiles?: string[];
  /** Build-time check that no quarantined row reached a shard */
  quarantine: { rows: number; leaked: 0 };
};

/** A row read back from a shard, in a friendlier shape. */
export type Product = {
  id: string;
  source: "pmbi" | "brand" | "chain";
  name: string;
  manufacturer: string;
  unitSize: string;
  unitCount: number;
  unitType: PackUnit;
  mrp: number;
  /** mrp / unitCount, or null when there is no price */
  unitPrice: number | null;
  drugCode?: number;
  chain?: string;
  /** "2026-12": a hand-checked price and composition (from the maker's label or two pharmacies), and when */
  checkedAsOf?: string;
};

export type ProductGroup = { key: string; descriptor: string; form: Form; release: Release; nti: boolean; products: Product[]; review?: string };

export function toProduct(i: ShardItem): Product {
  const [id, src, name, manufacturer, unitSize, unitCount, unitType, mrp, drugCode, chain, checkedAsOf] = i;
  return {
    id,
    source: src === Src.Pmbi ? "pmbi" : src === Src.Chain ? "chain" : "brand",
    name,
    manufacturer,
    unitSize,
    unitCount,
    unitType,
    mrp,
    unitPrice: mrp > 0 && unitCount > 0 ? Math.round((mrp / unitCount) * 10000) / 10000 : null,
    ...(drugCode ? { drugCode } : {}),
    ...(chain ? { chain } : {}),
    ...(checkedAsOf ? { checkedAsOf } : {}),
  };
}

/** The letters a brand name is filed under: "Dolo 650" -> "do" (or "dol" when "do" is split), "3D Cal" -> "3d" */
export function namePrefix(text: string, length = 2): string | null {
  const clean = text.toLowerCase().replace(/[^a-z0-9]/g, "");
  return clean.length >= length ? clean.slice(0, length) : null;
}

/**
 * The file a name prefix is stored in. Windows reserves CON, PRN, AUX and NUL (and COM1-9, LPT1-9) as device
 * names: a file called con.json can't exist there, so those prefixes get a leading underscore.
 */
const RESERVED = /^(?:con|prn|aux|nul|com\d|lpt\d)$/;
export function nameFile(prefix: string): string {
  return `${RESERVED.test(prefix) ? `_${prefix}` : prefix}.json`;
}

/** /data/moved.json: read only when a product isn't in the file its link or saved list names. `moved`: product id ->
 *  the file it is in now. `held`: products kept out of the app until their label or a reviewer settles a question. */
export type MovedFile = { v: number; moved: Record<string, string>; held: Record<string, string> };
