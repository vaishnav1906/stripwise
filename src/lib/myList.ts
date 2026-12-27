// "My medicines": kept only on this device (localStorage). Nothing is sent anywhere.
const KEY = "stripwise.list.v1";

export type ListItem = {
  /** Product id: "ja-<code>" for an official generic, "br-…"/"ch-…" for a brand or chain product */
  id: string;
  /** For brand and chain products: the data file that holds it */
  shard?: string;
  /** Tablets (or ml) used per day, optional */
  perDay?: number;
  /** Or a custom amount per month (wins over perDay) */
  perMonth?: number;
  /** A high daily amount the person confirmed (see amount.ts); asked again when the amount changes */
  okPerDay?: number;
  /** Which option the person is thinking of */
  choice?: "current" | "brand" | "generic" | "janaushadhi";
  /** What the person pays today, optional */
  yourPrice?: number;
  yourQty?: number;
};

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isItem(x: unknown): x is ListItem {
  if (!x || typeof x !== "object") return false;
  const v = x as Record<string, unknown>;
  const num = (n: unknown) => n === undefined || (typeof n === "number" && Number.isFinite(n) && n >= 0);
  const okShard = v.shard === undefined || (typeof v.shard === "string" && /^[0-9a-z]{2}$/.test(v.shard));
  const okChoice = v.choice === undefined || ["current", "brand", "generic", "janaushadhi"].includes(v.choice as string);
  return typeof v.id === "string" && v.id.length <= 40 && okShard && okChoice && num(v.perDay) && num(v.perMonth) && num(v.okPerDay) && num(v.yourPrice) && num(v.yourQty);
}

export function loadList(): ListItem[] {
  try {
    const parsed: unknown = JSON.parse(storage()?.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isItem).slice(0, 100) : [];
  } catch {
    return [];
  }
}

export function saveList(items: ListItem[]) {
  try {
    storage()?.setItem(KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // private mode: the list lasts until the page closes
  }
  window.dispatchEvent(new Event("stripwise-list"));
}

export function addToList(id: string, shard?: string): ListItem[] {
  const items = loadList();
  if (!items.some((i) => i.id === id)) items.push(shard ? { id, shard } : { id });
  saveList(items);
  return items;
}

export function removeFromList(id: string): ListItem[] {
  const items = loadList().filter((i) => i.id !== id);
  saveList(items);
  return items;
}

export function updateItem(id: string, patch: Partial<ListItem>): ListItem[] {
  const items = loadList().map((i) => (i.id === id ? { ...i, ...patch, id } : i));
  saveList(items);
  return items;
}
