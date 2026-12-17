// Shapes shared by every data source in the build-time pipeline.
import type { Form, PackUnit, Parsed } from "../../src/lib/types";

export type SourceKind = "pmbi" | "brand" | "chain";

/** One medicine as a source describes it, before it passes the normaliser gate. */
export type SourceRow = {
  source: SourceKind;
  /** Stable id within the whole build, e.g. "ja-102", "br-<hash>" */
  id: string;
  /** 1-based row number in the source file (for the quarantine log) */
  rowNumber: number;
  /** The product name as published: an official generic name or a brand name */
  name: string;
  /** The text the composition is read from (for PMBI this is the name itself) */
  composition: string;
  formHint?: Form;
  manufacturer?: string;
  /** Generic chain, e.g. "DavaIndia" */
  chain?: string;
  unitSize: string;
  /** Printed MRP of the pack in rupees; 0 when the source has none yet */
  mrp: number;
  discontinued?: boolean;
  /**
   * True when the source has a fixed number of composition columns and this row fills them all: a three-ingredient
   * medicine may have been cut down to two. Such a row must be confirmed by its name before it can be matched.
   */
  compositionMaybeTruncated?: boolean;
  drugCode?: number;
  group?: string;
  sourceName: string;
  /** YYYY-MM-DD the source data was taken */
  sourceDate: string;
};

export type QuarantineReason = "MISSING_STRENGTH" | "AMBIGUOUS_SALT" | "AMBIGUOUS_RELEASE" | "TRUNCATED_COMPOSITION" | "UNVERIFIED_COMBINATION" | "NAME_SUGGESTS_COMBINATION" | "BANNED_FDC" | "BANNED_SINGLE" | "HELD_PENDING_VERIFICATION" | "AMBIGUOUS_ROUTE" | "SOLVENT_ONLY" | "NAME_COMPOSITION_CONFLICT" | "AMBIGUOUS_FORM" | "UNPARSED_PACK" | "MISSING_NAME" | "DISCONTINUED";

export type Quarantined = {
  source: SourceKind;
  sourceName: string;
  rowNumber: number;
  id: string;
  name: string;
  composition: string;
  unitSize: string;
  reasons: QuarantineReason[];
};

/** A medicine that passed the gate: every field the equivalence engine relies on was read with confidence. */
export type Sku = {
  id: string;
  source: SourceKind;
  name: string;
  manufacturer?: string;
  chain?: string;
  parsed: Parsed;
  canonicalKey: string;
  unitSize: string;
  unitCount: number;
  unitType: PackUnit;
  mrp: number;
  /** mrp / unitCount, 4 decimals; null when there is no price */
  unitPrice: number | null;
  drugCode?: number;
  sourceName: string;
  sourceDate: string;
  /** set when the composition may fall under a category ban that needs a reviewer: "G.S.R. 702(E) (14.10.1999)" */
  review?: string;
};

export type CeilingPrice = {
  canonicalKey: string;
  composition: string;
  /** Ceiling price per unit in rupees, as notified */
  ceilingPerUnit: number;
  unitType: PackUnit;
  notifiedOn: string;
  sourceName: string;
};

export type Kendra = {
  code: string;
  name: string;
  address: string;
  district?: string;
  state: string;
  pincode: string;
  /** Who runs the Kendra, as published by PMBI (a person or an institution) */
  operator?: string;
  phone?: string;
  lat?: number;
  lng?: number;
};
