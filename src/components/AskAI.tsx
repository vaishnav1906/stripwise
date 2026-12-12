import { useT } from "../lib/i18n";
import { Check, Copy, ExternalLink, ShieldQuestion } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copyText, googleUrl } from "../lib/prompts";

/**
 * "Not sure? Check it yourself": one tap copies a ready-made question to paste into any AI, and short Google searches
 * open in the person's own browser. The question holds medicine facts only, never anything personal.
 */
export function AskAI({ prompt, searches, title }: { prompt: string; searches: string[]; title?: string }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    setState((await copyText(prompt)) ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 3000);
  };

  return (
    <section className="card" aria-labelledby="ask-title" data-testid="ask-ai">
      <h2 id="ask-title" className="row" style={{ gap: 8 }}>
        <ShieldQuestion size={22} aria-hidden="true" /> {title ?? t("ask.title")}
      </h2>
      <p className="muted small">
        {t("ask.intro")}
      </p>
      <div className="row">
        <button className="btn" type="button" onClick={() => void copy()} data-testid="copy-prompt">
          {state === "copied" ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          {state === "copied" ? t("ask.copied") : t("ask.copy")}
        </button>
        <span role="status" aria-live="polite" className="small">
          {state === "copied" && t("ask.copiedNow")}
          {state === "failed" && t("ask.failed")}
        </span>
      </div>
      <details style={{ marginTop: 10 }}>
        <summary>{t("ask.see")}</summary>
        <pre className="prompt" data-testid="prompt-text">{prompt}</pre>
      </details>
      <p className="small muted" style={{ margin: "12px 0 6px" }}>
        {t("ask.google")}
      </p>
      <div className="row" data-testid="google-searches">
        {searches.map((s) => (
          <a key={s} className="chip brand" href={googleUrl(s)} target="_blank" rel="noopener noreferrer">
            {s} <ExternalLink size={14} aria-hidden="true" />
            <span className="sr-only"> {t("ask.newTab")}</span>
          </a>
        ))}
      </div>
    </section>
  );
}
