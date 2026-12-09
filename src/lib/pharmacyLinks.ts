// Search links to pharmacies' own websites, opened in the person's browser. All five were opened by hand on
// 9 Dec 2026 and landed on search results for "Dolo 650". StripWise never reads these sites and
// never shows a price for them unless one was observed (cached, with a date) or reported by people. No discount
// percentages are ever made up: without a price the row simply says "Check live price on <store>".

export type StoreId = "wellness-forever" | "pharmeasy" | "tata-1mg" | "apollo" | "netmeds";

export type Store = { id: StoreId; name: string; searchUrl: (query: string) => string };

/** Only letters, digits, spaces and a few medicine-name characters reach a URL; everything is then encoded. */
export function cleanSearchQuery(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/<[^>]*>/g, " ") // no markup, ever
    .replace(/[^\p{L}\p{N} .+\-%/]/gu, " ")
    // the form words don't help a pharmacy's search: "Dolo 650 Tablet" -> "Dolo 650"
    .replace(/\b(?:tablets?|capsules?|syrups?|suspensions?|injections?|drops?|creams?|ointments?|gels?|strips? of \d+)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

const q = (text: string) => encodeURIComponent(cleanSearchQuery(text));

export const STORES: Store[] = [
  { id: "wellness-forever", name: "Wellness Forever", searchUrl: (t) => `https://www.wellnessforever.com/search?q=${q(t)}` },
  { id: "pharmeasy", name: "PharmEasy", searchUrl: (t) => `https://pharmeasy.in/search/all?name=${q(t)}` },
  { id: "tata-1mg", name: "Tata 1mg", searchUrl: (t) => `https://www.1mg.com/search/all?name=${q(t)}` },
  // Apollo's search lives in the path and is case-sensitive: lower case finds results
  { id: "apollo", name: "Apollo Pharmacy", searchUrl: (t) => `https://www.apollopharmacy.in/search-medicines/${encodeURIComponent(cleanSearchQuery(t).toLowerCase())}` },
  // the old /catalogsearch/result address now returns 404 (checked 9 Dec 2026); /products?q= is the live search
  { id: "netmeds", name: "Netmeds", searchUrl: (t) => `https://www.netmeds.com/products?q=${q(t)}` },
];

export function storeById(id: StoreId): Store {
  const s = STORES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown store ${id}`);
  return s;
}
