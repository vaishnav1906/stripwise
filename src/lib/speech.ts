// "Listen": a short, plain-language spoken summary, using the voices already on the device (Web Speech API).
// The builders are pure (and tested); speak() only picks a voice and talks. Nothing is sent anywhere.
import { priceStatus } from "./priceStatus";
import type { Comparison } from "./compare";
import type { HouseholdSummary } from "./household";
import { LANGS, translate, unitName, type Lang } from "./i18n";
import { packText } from "./localText";

/** Rupees as they should be spoken: whole rupees for big amounts, paise only when it matters. */
export function spokenRupees(n: number): string {
  if (!Number.isFinite(n)) return "0";
  if (n >= 10) return String(Math.round(n));
  return String(Math.round(n * 100) / 100);
}

/**
 * What to say about one comparison: the searched medicine's price, then either the caution (NTI / modified-release:
 * no saving is ever spoken), or the best comparable cheaper option. Options priced in another unit are never used.
 */
export function comparisonSpeech(lang: Lang, c: Comparison, perDay?: number): string {
  const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const ref = c.tier1?.product ?? null;
  const parts: string[] = [];

  if (ref) {
    parts.push(
      ref.mrp > 0 && ref.unitPrice !== null
        ? t("speech.price", { name: ref.name, pack: spokenRupees(ref.mrp), packSize: packText(lang, ref.unitSize), unit: spokenRupees(ref.unitPrice), unitName: unitName(lang, ref.unitType) })
        : t("speech.noPrice", { name: ref.name }),
    );
  }

  if (c.court) parts.push(t("court.title"), t("court.text", { notification: c.court.notification }));
  if (c.review) {
    const single = c.review.startsWith("single:"); // as in ReviewNote
    parts.push(t("banned.reviewTitle"), t(single ? "banned.singleReviewText" : "banned.reviewText", { notification: c.review.replace(/^single:/, "") }));
  }
  if (c.noStrength) parts.push(t("tiers.noStrength"));
  if (c.caution.text) {
    parts.push(t("caution.text"));
    if (c.caution.nti) parts.push(t("caution.nti"));
  } else if (ref && !c.review) {
    const all = [...c.tier3.janAushadhi, ...c.tier3.chains, ...c.tier2];
    const best = all.find((a) => a.product.id === (c.bestSavingId ?? c.bestAnyId)) ?? null;
    if (c.refWarning.unusuallyHigh) parts.push(t("product.unusualHigh"));
    else if (best && best.comparable && best.savingPerUnit !== null && best.savingPerUnit > 0 && best.product.unitPrice !== null) {
      const unit = unitName(lang, best.product.unitType);
      parts.push(t("speech.cheaper", { alt: best.product.name, altUnit: spokenRupees(best.product.unitPrice), unitName: unit, saving: spokenRupees(best.savingPerUnit) }));
      if (perDay && perDay > 0) parts.push(t("speech.cheaperMonth", { month: spokenRupees(best.savingPerUnit * perDay * 30) }));
      if (priceStatus(best.product) !== priceStatus(ref)) parts.push(t("speech.mixedDates"));
    } else {
      parts.push(t("speech.noCheaper"));
    }
  } else {
    // a composition with no brand to compare against: name the official generic if there is one
    const ja = c.tier3.janAushadhi[0]?.product;
    if (ja && ja.unitPrice !== null) parts.push(t("speech.janAushadhi", { alt: ja.name, altUnit: spokenRupees(ja.unitPrice), unitName: unitName(lang, ja.unitType) }));
  }

  parts.push(t("speech.info"));
  return parts.join(" ");
}

export function householdSpeech(lang: Lang, s: HouseholdSummary, months: string[] = []): string {
  const t = (k: string, v?: Record<string, string | number>) => translate(lang, k, v);
  const parts: string[] = [];
  if (s.counted === 0) parts.push(t("speech.householdNone"));
  else if (s.monthlySaving > 0) {
    parts.push(t("speech.household", { now: spokenRupees(s.currentMonthly), chosen: spokenRupees(s.chosenMonthly), saving: spokenRupees(s.monthlySaving), year: spokenRupees(s.yearlySaving) }));
    if (months.length > 0) parts.push(t("household.dates", { months: months.join(", ") }));
  } else parts.push(t("speech.householdSame", { now: spokenRupees(s.currentMonthly) }));
  parts.push(t("speech.info"));
  return parts.join(" ");
}

// ---------------------------------------------------------------- voices

type VoiceLike = Pick<SpeechSynthesisVoice, "lang" | "name" | "localService">;

export type VoicePlan<V extends VoiceLike = VoiceLike> = {
  /** The language the text should be written in */
  textLang: Lang;
  /** BCP-47 tag for the utterance */
  tag: string;
  voice: V | null;
  /** Why it isn't the chosen language, for a short note on screen */
  note: "none" | "english-fallback" | "hindi-voice";
};

const norm = (tag: string) => tag.replace("_", "-").toLowerCase();

/** The best voice for a language: exact region first (hi-IN), then the language anywhere (hi-*). */
export function findVoice<V extends VoiceLike>(voices: V[], tag: string): V | null {
  const want = norm(tag);
  const base = want.split("-")[0];
  return voices.find((v) => norm(v.lang) === want) ?? voices.find((v) => norm(v.lang).split("-")[0] === base) ?? null;
}

/**
 * Picks a voice with graceful fallback: Marathi text with a Hindi voice when there is no Marathi one (same script),
 * otherwise the English summary with an English (Indian if possible) voice.
 */
export function planVoice<V extends VoiceLike>(voices: V[], lang: Lang): VoicePlan<V> {
  const tag = LANGS.find((l) => l.code === lang)!.speech;
  const exact = findVoice(voices, tag);
  if (exact || lang === "en") return { textLang: lang, tag, voice: exact, note: "none" };
  if (lang === "mr") {
    const hindi = findVoice(voices, "hi-IN");
    if (hindi) return { textLang: "mr", tag: "hi-IN", voice: hindi, note: "hindi-voice" };
  }
  return { textLang: "en", tag: "en-IN", voice: findVoice(voices, "en-IN"), note: "english-fallback" };
}

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

/** Voices load late on some browsers: wait briefly for them. */
export function loadVoices(timeoutMs = 1200): Promise<SpeechSynthesisVoice[]> {
  if (!speechSupported()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener?.("voiceschanged", done, { once: true });
    window.setTimeout(done, timeoutMs);
  });
}

export function speak(text: string, plan: VoicePlan<SpeechSynthesisVoice>, handlers: { onEnd: () => void }): void {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = plan.tag;
  try {
    if (plan.voice) u.voice = plan.voice;
  } catch {
    // some browsers refuse a voice object: the language tag alone still picks a voice
  }
  u.rate = 0.95;
  u.onend = handlers.onEnd;
  u.onerror = handlers.onEnd;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}
