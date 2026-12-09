import { useLayoutEffect, useRef, useState } from "react";
import { LANGS, setLang, useT, type Lang } from "../lib/i18n";

const SHORT: Record<Lang, string> = { en: "EN", hi: "हि", mr: "म" };

/** EN · हि · म, remembered on this device. A pill glides to the chosen language. */
export function LanguageSwitcher() {
  const t = useT();
  const group = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  // measure the chosen button so the pill can slide under it (fonts may change widths, so re-measure on resize)
  useLayoutEffect(() => {
    const measure = () => {
      const el = group.current?.querySelector<HTMLButtonElement>(`button[data-lang="${t.lang}"]`);
      if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => undefined);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [t.lang]);

  return (
    <div ref={group} className="lang-switch" role="group" aria-label={t("lang.label")} data-testid="lang-switch">
      {pill && <span className="lang-pill" aria-hidden="true" style={{ left: pill.left, width: pill.width }} />}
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
