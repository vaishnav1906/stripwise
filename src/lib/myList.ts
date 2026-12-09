// "My medicines": kept only on this device (localStorage). Nothing is sent anywhere.
const KEY = "stripwise.list.v1";

export type ListItem = {
  /** Catalogue id of the official generic */
  id: string;
  /** Tablets (or ml) used per day, optional */
  perDay?: number;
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
  return typeof v.id === "string" && num(v.perDay) && num(v.yourPrice) && num(v.yourQty);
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

export function addToList(id: string): ListItem[] {
  const items = loadList();
  if (!items.some((i) => i.id === id)) items.push({ id });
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
