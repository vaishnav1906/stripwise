// Where the data comes from, credited the same way in the build, the data files and the app.
import type { Lang } from "./i18n";

export const PMBI_CREDIT = {
  name: "Jan Aushadhi product and MRP list",
  author: "Pharmaceuticals & Medical Devices Bureau of India (PMBI)",
  url: "https://janaushadhi.gov.in/product-portfolio/product-mrp-list",
};

/** The branded catalogue: CC BY-SA 4.0, so it is credited, marked as changed, and our derived data is shared alike. */
export const BRANDS_CREDIT = {
  name: "A-Z Medicine Dataset of India",
  author: "Shudhanshu Singh",
  licence: "CC BY-SA 4.0",
  licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  url: "https://www.kaggle.com/datasets/shudhanshusingh/az-medicine-dataset-of-india",
  /** The month the dataset's MRPs were recorded */
  asOf: "2022-11",
  changes:
    "StripWise parsed each composition, pack and price, removed discontinued products and rows it could not read with confidence, and regrouped products by exact composition.",
};

/** Hindi and Marathi dates keep the digits printed on strips (2022, not २०२२) */
export const dateLocale = (lang: Lang) => (lang === "en" ? "en-IN" : `${lang}-IN-u-nu-latn`);

/** "2022-11" -> "Nov 2022"; "नवंबर 2022" in Hindi */
export function monthLabel(yyyyMm: string, lang: Lang = "en"): string {
  const m = yyyyMm.match(/^(\d{4})-(\d{2})/);
  if (!m) return yyyyMm;
  return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString(dateLocale(lang), { month: lang === "en" ? "short" : "long", year: "numeric" });
}

