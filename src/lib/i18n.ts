// A tiny translation layer: three dictionaries, a persistent choice, and "{name}" placeholders.
// Medicine names, salts, strengths and drug codes are never translated: strips and pharmacy bills use English.
import { useSyncExternalStore } from "react";
import en from "../locales/en.json";
import hi from "../locales/hi.json";
import mr from "../locales/mr.json";

export type Lang = "en" | "hi" | "mr";

export const LANGS: { code: Lang; label: string; speech: string; englishName: string }[] = [
  { code: "en", label: "English", speech: "en-IN", englishName: "English" },
  { code: "hi", label: "हिन्दी", speech: "hi-IN", englishName: "Hindi" },
  { code: "mr", label: "मराठी", speech: "mr-IN", englishName: "Marathi" },
];

type Dict = Record<string, string>;

/** The strings of a locale file, without its "_" metadata. */
function strings(file: Record<string, unknown>): Dict {
  const out: Dict = {};
  for (const [k, v] of Object.entries(file)) if (!k.startsWith("_") && typeof v === "string") out[k] = v;
  return out;
}

export const DICTS: Record<Lang, Dict> = { en: strings(en), hi: strings(hi), mr: strings(mr) };

/** Keys whose Hindi / Marathi wording must be checked by a native-speaking pharmacist before final release. */
export const REVIEW_NEEDED: Record<Exclude<Lang, "en">, string[]> = { hi: hi._reviewNeeded, mr: mr._reviewNeeded };

export type Vars = Record<string, string | number>;

/** The text for a key in a language, with {placeholders} filled. Falls back to English, then to the key. */
export function translate(lang: Lang, key: string, vars?: Vars): string {
  const text = DICTS[lang][key] ?? DICTS.en[key] ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text;
}

const KEY = "stripwise.lang";
const isLang = (v: unknown): v is Lang => v === "en" || v === "hi" || v === "mr";

function readStored(): Lang {
  try {
    const v = window.localStorage.getItem(KEY);
    return isLang(v) ? v : "en";
  } catch {
    return "en";
  }
}

let current: Lang = typeof window === "undefined" ? "en" : readStored();
const listeners = new Set<() => void>();

function apply(lang: Lang) {
  if (typeof document !== "undefined") document.documentElement.lang = lang === "en" ? "en-IN" : `${lang}-IN`;
}
apply(current);

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang) {
  if (!isLang(lang) || lang === current) return;
  current = lang;
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    // private mode: the choice lasts until the page closes
  }
  apply(lang);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY && isLang(e.newValue) && e.newValue !== current) {
      current = e.newValue;
      apply(current);
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "en" as Lang);
}

/** `const t = useT(); t("nav.search")` */
export function useT() {
  const lang = useLang();
  return Object.assign((key: string, vars?: Vars) => translate(lang, key, vars), { lang });
}

/** "tablet" -> "गोली" in Hindi; the unit words used in sentences. */
export function unitName(lang: Lang, unit: string): string {
  return translate(lang, `unit.${unit}`);
}

/** "tablets", for labels about more than one: "2 tablets a day", "tablets in that pack" */
export function unitNames(lang: Lang, unit: string): string {
  return translate(lang, `units.${unit}`);
}
