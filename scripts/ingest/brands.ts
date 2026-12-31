// Adapter for open Indian branded-medicine catalogues (for example the large Kaggle CSVs). Column names differ
// between datasets, so columns are found by name. Supported shapes include:
//   brand_name, manufacturer, salt_composition, pack_size_raw, mrp_inr, is_discontinued, source_name, source_date
//   name, price(₹), Is_discontinued, manufacturer_name, type, pack_size_label, short_composition1, short_composition2
// Prices from these files are shown as "Listed MRP (as of <dataset date>)": they are not live prices.
import { findForm, formOf } from "../../src/lib/normalise";
import { cell, column, money, readTable, shortId, yes } from "./columns";
import type { SourceKind, SourceRow } from "./types";

/** Generic pharmacy chains whose own products appear inside branded catalogues */
const CHAINS: [RegExp, string][] = [
  [/davaindia|dava india/i, "DavaIndia"],
  [/zeelab/i, "Zeelab"],
  [/stayhappi|stay happi/i, "StayHappi"],
];
export function chainOf(text: string): string | undefined {
  return CHAINS.find(([re]) => re.test(text))?.[1];
}

export type CatalogOptions = { sourceName: string; sourceDate: string; kind?: SourceKind; chain?: string };

export function rowsFromBrandCsv(text: string, opts: CatalogOptions): SourceRow[] {
  const { header, rows } = readTable(text);
  const iName = column(header, /^brand[_\s]*name$/, /^product[_\s]*name$/, /^name$/, /brand/);
  const iMaker = column(header, /^manufacturer/, /marketer|company/);
  const iComp = column(header, /salt[_\s]*composition/, /^composition$/, /short[_\s]*composition1/, /composition/);
  const iComp2 = column(header, /short[_\s]*composition2/);
  const iPack = column(header, /pack[_\s]*size[_\s]*raw/, /pack[_\s]*size[_\s]*label/, /pack[_\s]*size/, /^pack/, /unit[_\s]*size/);
  const iMrp = column(header, /^mrp/, /^price/, /mrp|price/);
  const iDisc = column(header, /discontinued/);
  const iType = column(header, /^type$/, /dosage[_\s]*form/, /^form$/);
  const iChain = column(header, /^chain$/, /^store$/);
  const iSourceName = column(header, /^source[_\s]*name$/);
  const iSourceDate = column(header, /^source[_\s]*date$/);
  if (iName < 0 || iComp < 0 || iMrp < 0) {
    throw new Error(`Couldn't find the brand name, composition and price columns. Found: ${header.join(" | ")}`);
  }
  const kind = opts.kind ?? "brand";
  const prefix = kind === "chain" ? "ch" : "br";
  return rows.map((r, i) => {
    const name = cell(r, iName);
    const composition = [cell(r, iComp), cell(r, iComp2)].filter(Boolean).join(" + ");
    // a dataset with exactly two composition columns cannot show a third ingredient
    const compositionMaybeTruncated = iComp2 >= 0 && cell(r, iComp) !== "" && cell(r, iComp2) !== "";
    const unitSize = cell(r, iPack);
    const maker = cell(r, iMaker) || undefined;
    const chain = cell(r, iChain) || opts.chain || chainOf(`${maker ?? ""} ${name}`);
    // the form is in the brand name ("Dolo 650 Tablet") or the pack label ("strip of 15 tablets")
    const formHint = findForm(`${name} ${unitSize} ${cell(r, iType)}`)?.form ?? formOf(name, unitSize);
    return {
      source: chain ? "chain" : kind,
      id: `${chain ? "ch" : prefix}-${shortId(`${chain ?? ""}|${name}|${maker ?? ""}|${unitSize}`)}`,
      rowNumber: i + 2,
      name,
      composition,
      formHint,
      manufacturer: maker,
      chain,
      unitSize,
      mrp: money(cell(r, iMrp)),
      discontinued: iDisc >= 0 ? yes(cell(r, iDisc)) : false,
      compositionMaybeTruncated,
      sourceName: cell(r, iSourceName) || opts.sourceName,
      sourceDate: cell(r, iSourceDate) || opts.sourceDate,
    };
  });
}
