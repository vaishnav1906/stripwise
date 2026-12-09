import { LANGS, setLang, useT, type Lang } from "../lib/i18n";

const SHORT: Record<Lang, string> = { en: "EN", hi: "हि", mr: "म" };

/** EN · हि · म, remembered on this device. Each button carries the language's full name for screen readers. */
export function LanguageSwitcher() {
  const t = useT();
  return (
    <div className="lang-switch" role="group" aria-label={t("lang.label")} data-testid="lang-switch">
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={t.lang === l.code}
          aria-label={l.label}
          title={l.label}
          onClick={() => setLang(l.code as Lang)}
          data-lang={l.code}
        >
          {SHORT[l.code as Lang]}
        </button>
      ))}
    </div>
  );
}
