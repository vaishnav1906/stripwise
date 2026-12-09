// Merges every data source through the normaliser gate and produces the build reports.
// Pure (no file access), so the tests can run it on fixtures.
import { parsePackSize } from "../../src/lib/pack";
import { parseMedicine } from "../../src/lib/normalise";
import type { RawRow } from "../build-data";
import { rowsFromBrandCsv } from "./brands";
import { ceilingsFromCsv, kendrasFromCsv } from "./extras";
import { gateRow } from "./gate";
import type { CeilingPrice, Kendra, Quarantined, QuarantineReason, Sku, SourceKind, SourceRow } from "./types";

export type PipelineInput = {
  pmbi: { rows: RawRow[]; asOf: string; sourceName: string };
  brands?: { text: string; sourceName: string; sourceDate: string };
  chains?: { text: string; sourceName: string; sourceDate: string };
  ceilings?: { text: string; sourceName: string };
  kendras?: { text: string };
};

export type SourceStats = {
  rows: number;
  accepted: number;
  quarantined: number;
  byReason: Partial<Record<QuarantineReason, number>>;
  packParsed: number;
  packParseRate: number;
};

export type IngestionSummary = {
  pmbiAsOf: string;
  sources: Partial<Record<SourceKind, SourceStats & { sourceName: string }>>;
  totalRows: number;
  acceptedSkus: number;
  quarantinedRows: number;
  canonicalGroups: number;
  /** Groups with two or more SKUs: where an equivalent can actually be offered */
  groupsWithAlternatives: number;
  ceilings: { loaded: number; dropped: number } | null;
  kendras: { loaded: number; dropped: number } | null;
};

export type PipelineOutput = {
  skus: Sku[];
  quarantined: Quarantined[];
  ceilings: CeilingPrice[];
  kendras: Kendra[];
  summary: IngestionSummary;
};

export function pmbiSourceRows(rows: RawRow[], asOf: string, sourceName: string): SourceRow[] {
  return rows.map((r, i) => ({
    source: "pmbi",
    id: `ja-${r.drugCode}`,
    rowNumber: i + 2,
    name: r.name,
    composition: r.name,
    unitSize: r.unitSize,
    mrp: r.mrp,
    drugCode: r.drugCode,
    group: r.group,
    sourceName,
    sourceDate: asOf,
  }));
}

function statsFor(rows: SourceRow[], skus: Sku[], quarantined: Quarantined[]): SourceStats {
  const byReason: Partial<Record<QuarantineReason, number>> = {};
  for (const q of quarantined) for (const r of q.reasons) byReason[r] = (byReason[r] ?? 0) + 1;
  const packParsed = rows.filter((r) => parsePackSize(r.unitSize, parseMedicine(r.composition || r.name, r.formHint).form).qty !== null).length;
  return {
    rows: rows.length,
    accepted: skus.length,
    quarantined: quarantined.length,
    byReason,
    packParsed,
    packParseRate: rows.length ? Math.round((packParsed / rows.length) * 10000) / 100 : 0,
  };
}

export function runPipeline(input: PipelineInput): PipelineOutput {
  const batches: { kind: SourceKind; sourceName: string; rows: SourceRow[] }[] = [
    { kind: "pmbi", sourceName: input.pmbi.sourceName, rows: pmbiSourceRows(input.pmbi.rows, input.pmbi.asOf, input.pmbi.sourceName) },
  ];
  if (input.brands) batches.push({ kind: "brand", sourceName: input.brands.sourceName, rows: rowsFromBrandCsv(input.brands.text, input.brands) });
  if (input.chains) batches.push({ kind: "chain", sourceName: input.chains.sourceName, rows: rowsFromBrandCsv(input.chains.text, { ...input.chains, kind: "chain" }) });

  const skus: Sku[] = [];
  const quarantined: Quarantined[] = [];
  const sources: IngestionSummary["sources"] = {};
  const seen = new Set<string>();
  for (const batch of batches) {
    const ok: Sku[] = [];
    const bad: Quarantined[] = [];
    for (const row of batch.rows) {
      if (seen.has(row.id)) continue; // the same product listed twice
      seen.add(row.id);
      const result = gateRow(row);
      if (result.ok) ok.push(result.sku);
      else bad.push(result.quarantined);
    }
    skus.push(...ok);
    quarantined.push(...bad);
    sources[batch.kind] = { sourceName: batch.sourceName, ...statsFor(batch.rows, ok, bad) };
  }

  const groups = new Map<string, number>();
  for (const s of skus) groups.set(s.canonicalKey, (groups.get(s.canonicalKey) ?? 0) + 1);

  const ceil = input.ceilings ? ceilingsFromCsv(input.ceilings.text, input.ceilings.sourceName) : null;
  const kend = input.kendras ? kendrasFromCsv(input.kendras.text) : null;

  return {
    skus,
    quarantined,
    ceilings: ceil?.ceilings ?? [],
    kendras: kend?.kendras ?? [],
    summary: {
      pmbiAsOf: input.pmbi.asOf,
      sources,
      totalRows: batches.reduce((n, b) => n + b.rows.length, 0),
      acceptedSkus: skus.length,
      quarantinedRows: quarantined.length,
      canonicalGroups: groups.size,
      groupsWithAlternatives: [...groups.values()].filter((n) => n > 1).length,
      ceilings: ceil ? { loaded: ceil.ceilings.length, dropped: ceil.dropped } : null,
      kendras: kend ? { loaded: kend.kendras.length, dropped: kend.dropped } : null,
    },
  };
}
