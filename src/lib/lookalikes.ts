// "Did you mean": names that look alike are often different medicines ("Zantac" is one letter from Lantac, and from
// Pantac, another medicine). They are shown under the medicine each one holds, so two of them are never read as two names
// for the same thing.
import type { ProductGroup } from "./shardTypes";

/** One medicine (its ingredients, whatever the strength or form), and the look-alike names that hold it */
export type Lookalikes<T> = { ingredients: string[]; hits: T[] };

/** The answer waits this long for the compositions. Afterwards the list stays as it is: names must not move under a finger. */
const COMPOSITION_BUDGET_MS = 2500;

/** The ingredients in a data file's descriptor, without strengths: "domperidone=30 mg; pantoprazole=40 mg | capsule" */
export const ingredientNames = (descriptor: string): string[] =>
  descriptor.split(" | ")[0].split("; ").map((p) => p.split("=")[0].trim()).filter(Boolean).map((s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase()));

/** The names grouped by medicine, in the order of each one's closest name. Null when any composition couldn't be read in
 *  time: then nothing is said about which names are the same medicine. */
export async function byMedicine<T extends { id: string; shard: string }>(
  hits: T[],
  product: (id: string, shard: string) => Promise<{ group: Pick<ProductGroup, "descriptor"> } | null>,
  budgetMs = COMPOSITION_BUDGET_MS,
): Promise<Lookalikes<T>[] | null> {
  if (hits.length === 0) return [];
  const read = Promise.all(hits.map((h) => product(h.id, h.shard).catch(() => null)));
  const found = await Promise.race([read, new Promise<null>((r) => setTimeout(() => r(null), budgetMs))]);
  if (!found) return null;
  const out = new Map<string, Lookalikes<T>>();
  for (const [i, h] of hits.entries()) {
    const f = found[i];
    if (!f) return null;
    const ingredients = ingredientNames(f.group.descriptor);
    const key = [...ingredients].sort().join("|");
    const g = out.get(key);
    if (g) g.hits.push(h);
    else out.set(key, { ingredients, hits: [h] });
  }
  return [...out.values()];
}
