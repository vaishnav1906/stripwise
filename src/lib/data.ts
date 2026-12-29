// The medicines the app knows, loaded once: the official list, parsed, with a search index and quick lookups.
import raw from "../data/medicines.json";
import { buildCatalog, groupCounts } from "./catalog";
import type { Lang } from "./i18n";
import { createSearch } from "./search";
import { dateLocale } from "./sources";
import type { DataFile, Medicine } from "./types";

const file = raw as unknown as DataFile;
const catalog = buildCatalog(file);

export const data = {
  file,
  meta: file.meta,
  catalog,
  byId: new Map<string, Medicine>(catalog.map((m) => [m.id, m])),
  search: createSearch(catalog),
  groups: groupCounts(catalog),
};

/** "9 December 2026" */
export function asOfText(lang: Lang = "en"): string {
  if (data.meta.sample) return "sample data";
  return new Date(`${data.meta.asOf}T00:00:00`).toLocaleDateString(dateLocale(lang), { day: "numeric", month: "long", year: "numeric" });
}

/** The date of the official Jan Aushadhi list, "2026-12-09" */
export function pmbiAsOf(): string {
  return data.meta.asOf;
}
