import { Languages } from "lucide-react";
import { LANGS, setLang, useT, type Lang } from "../lib/i18n";

/** English | हिन्दी | मराठी, remembered on this device. */
export function LanguageSwitcher() {
  const t = useT();
  return (
    <div className="lang-switch" role="group" aria-label={t("lang.label")} data-testid="lang-switch">
      <Languages size={16} aria-hidden="true" />
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          aria-pressed={t.lang === l.code}
          onClick={() => setLang(l.code as Lang)}
          data-lang={l.code}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
