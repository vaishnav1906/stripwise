// What the live lookup streams back, one JSON object per line (NDJSON).

export type StepState = "running" | "done" | "failed" | "skipped";

export type LookupMatch = {
  /** The brand as the pharmacy lists it, e.g. "PAN 40 Tablet 15's" */
  brand: string;
  /** The pack, e.g. "15 Tablet Strip" */
  pack?: string;
  /** The composition as the pharmacy prints it, e.g. "PANTOPRAZOLE-40MG" */
  composition?: string;
  /** The price the pharmacy lists right now (after its own discounts), in rupees */
  listedPrice?: number;
  /** The listed price per tablet / unit */
  listedPerUnit?: number;
  /** The printed MRP when the listing shows one */
  mrp?: number;
  /** Where we read it */
  source: string;
  url: string;
};

export type LookupEvent =
  | { type: "step"; id: string; label: string; state: StepState; detail?: string }
  | { type: "status"; enabled: boolean }
  | { type: "result"; status: "ok"; source: string; matches: LookupMatch[]; at: string }
  | { type: "result"; status: "blocked" | "not_found" | "error" | "busy" | "disabled"; message: string };
