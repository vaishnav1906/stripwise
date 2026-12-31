// Merges every data source through the normaliser gate and produces the build reports.
// Pure (no file access), so the tests can run it on fixtures.
import { parsePackSize, unitBasis } from "../../src/lib/pack";
import { DEVICE_GROUP, formOf, parseMedicine } from "../../src/lib/normalise";
import type { RawRow } from "../build-data";
import { rowsFromBrandCsv } from "./brands";
import { ceilingsFromCsv, kendrasFromCsv } from "./extras";
import { gateRow } from "./gate";
import type { CeilingPrice, Kendra, Quarantined, QuarantineReason, Sku, SourceKind, SourceRow } from "./types";

export type PipelineInput = {
  pmbi: { rows: RawRow[]; asOf: string; sourceName: string };
  brands?: { text: string; sourceName: string; sourceDate: string };
  chains?: { text: string; sourceName: string; sourceDate: string };
  /** hand-checked brands (data/curated): complete compositions, each row with its own date and sources */
  curated?: { text: string; sourceName: string; sourceDate: string };
  ceilings?: { text: string; sourceName: string };
  kendras?: { text: string };
};

export type SourceStats = {
  rows: number;
  /** The same product listed more than once (same name, maker and pack): kept once */
  duplicates: number;
  accepted: number;
  quarantined: number;
  byReason: Partial<Record<QuarantineReason, number>>;
  packParsed: number;
  packParseRate: number;
};

export type IngestionSummary = {
  pmbiAsOf: string;
  sources: Partial<Record<SourceKind | "curated", SourceStats & { sourceName: string }>>;
  totalRows: number;
  acceptedSkus: number;
  quarantinedRows: number;
  duplicateRows: number;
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
    formHint: formOf(r.name, r.unitSize, r.group === DEVICE_GROUP),
    unitSize: r.unitSize,
    mrp: r.mrp,
    drugCode: r.drugCode,
    group: r.group,
    sourceName,
    sourceDate: asOf,
  }));
}

function statsFor(rows: SourceRow[], skus: Sku[], quarantined: Quarantined[], duplicates: number): SourceStats {
  const byReason: Partial<Record<QuarantineReason, number>> = {};
  for (const q of quarantined) for (const r of q.reasons) byReason[r] = (byReason[r] ?? 0) + 1;
  const packParsed = rows.filter((r) => {
    const parsed = parseMedicine(r.composition || r.name, r.formHint);
    return unitBasis(parsed, parsePackSize(r.unitSize, parsed.form)).qty !== null;
  }).length;
  return {
    rows: rows.length,
    duplicates,
    accepted: skus.length,
    quarantined: quarantined.length,
    byReason,
    packParsed,
    packParseRate: rows.length ? Math.round((packParsed / rows.length) * 10000) / 100 : 0,
  };
}

export function runPipeline(input: PipelineInput): PipelineOutput {
  const batches: { kind: SourceKind; label: SourceKind | "curated"; sourceName: string; rows: SourceRow[] }[] = [
    { kind: "pmbi", label: "pmbi", sourceName: input.pmbi.sourceName, rows: pmbiSourceRows(input.pmbi.rows, input.pmbi.asOf, input.pmbi.sourceName) },
  ];
  // hand-checked rows come before the big catalogue: where both list the same product, the newer, complete,
  // checked row is the one kept
  if (input.curated) batches.push({ kind: "brand", label: "curated", sourceName: input.curated.sourceName, rows: rowsFromBrandCsv(input.curated.text, input.curated) });
  if (input.brands) batches.push({ kind: "brand", label: "brand", sourceName: input.brands.sourceName, rows: rowsFromBrandCsv(input.brands.text, input.brands) });
  if (input.chains) batches.push({ kind: "chain", label: "chain", sourceName: input.chains.sourceName, rows: rowsFromBrandCsv(input.chains.text, { ...input.chains, kind: "chain" }) });

  const skus: Sku[] = [];
  const quarantined: Quarantined[] = [];
  const sources: IngestionSummary["sources"] = {};
  const seen = new Set<string>();
  const batchOf = new Map<string, SourceKind | "curated">();
  // the same product under two ids: same medicine, name, pack and price from the same kind of source
  const seenContent = new Set<string>();
  for (const batch of batches) {
    const ok: Sku[] = [];
    const bad: Quarantined[] = [];
    let duplicates = 0;
    for (const row of batch.rows) {
      if (seen.has(row.id)) {
        duplicates += 1; // the same product listed twice
        continue;
      }
      seen.add(row.id);
      const result = gateRow(row);
      if (result.ok) {
        const s = result.sku;
        const content = `${s.canonicalKey}|${s.name.toLowerCase()}|${s.unitSize.toLowerCase()}|${s.mrp}|${s.source}`;
        if (seenContent.has(content)) {
          duplicates += 1;
          continue;
        }
        seenContent.add(content);
        ok.push(s);
      } else bad.push(result.quarantined);
    }
    // a loop, not push(...list): spreading 200,000 items overflows the call stack
    for (const s of ok) {
      skus.push(s);
      batchOf.set(s.id, batch.label);
    }
    for (const q of bad) quarantined.push(q);
    sources[batch.label] = { sourceName: batch.sourceName, ...statsFor(batch.rows, ok, bad, duplicates) };
  }

  // One maker selling two different medicines under exactly the same name ("Zextra 600mg": amtolmetin guacil, and
  // tolmetin) means at least one row's composition is wrong: hold every such row until it is verified. Different
  // makers using one name is legal (e.g. "Rin 150mg": ranitidine from one, roxithromycin from another) and stays.
  const firstSalt = (s: Sku) => [...s.parsed.components].sort((a, b) => a.salt.localeCompare(b.salt))[0]?.salt ?? "";
  const byNameMaker = new Map<string, Set<string>>();
  for (const s of skus) {
    const k = `${s.name.toLowerCase().trim()}|${(s.manufacturer ?? "").toLowerCase().replace(/[^a-z]/g, "")}`;
    byNameMaker.set(k, (byNameMaker.get(k) ?? new Set()).add(firstSalt(s)));
  }
  const conflicted = (s: Sku) => (byNameMaker.get(`${s.name.toLowerCase().trim()}|${(s.manufacturer ?? "").toLowerCase().replace(/[^a-z]/g, "")}`)?.size ?? 0) > 1;
  for (let i = skus.length - 1; i >= 0; i--) {
    const s = skus[i];
    if (!conflicted(s)) continue;
    skus.splice(i, 1);
    quarantined.push({ source: s.source, sourceName: s.sourceName, rowNumber: 0, id: s.id, name: s.name, composition: s.parsed.components.map((c) => c.salt).join(" + "), unitSize: s.unitSize, reasons: ["NAME_COMPOSITION_CONFLICT"] });
    const label = batchOf.get(s.id);
    const st = label ? sources[label] : undefined;
    if (st) {
      st.accepted -= 1;
      st.quarantined += 1;
      st.byReason.NAME_COMPOSITION_CONFLICT = (st.byReason.NAME_COMPOSITION_CONFLICT ?? 0) + 1;
    }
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
      duplicateRows: Object.values(sources).reduce((n, st) => n + (st?.duplicates ?? 0), 0),
      canonicalGroups: groups.size,
      groupsWithAlternatives: [...groups.values()].filter((n) => n > 1).length,
      ceilings: ceil ? { loaded: ceil.ceilings.length, dropped: ceil.dropped } : null,
      kendras: kend ? { loaded: kend.kendras.length, dropped: kend.dropped } : null,
    },
  };
}
