import { useSyncExternalStore } from "react";
import { loadList, type ListItem } from "./myList";

let snapshot: ListItem[] = loadList();
const listeners = new Set<() => void>();

function refresh() {
  snapshot = loadList();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("stripwise-list", refresh);
  window.addEventListener("storage", refresh);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("stripwise-list", refresh);
    window.removeEventListener("storage", refresh);
  };
}

/** The saved medicines, kept in sync across the page (and other tabs). */
export function useMyList(): ListItem[] {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}

/** For tests: forget the cached copy. */
export function resetMyListCache() {
  refresh();
}
