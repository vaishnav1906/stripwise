import { useT } from "../lib/i18n";
import { AlertTriangle, Info } from "lucide-react";
import type { Flag } from "../lib/types";

/** Plain-language cautions for a medicine. Never hidden, never collapsed. */
export function Flags({ flags }: { flags: Flag[] }) {
  const t = useT();
  if (flags.length === 0) return null;
  return (
    <div data-testid="flags" aria-label={t("flag.label")}>
      {flags.map((f) => {
        const strong = f.kind === "nti" || f.kind === "sustained" || f.kind === "delayed" || f.kind === "injection";
        return (
          <div key={f.kind} className={`callout ${strong ? "warn" : ""}`} data-flag={f.kind}>
            {strong ? <AlertTriangle size={18} aria-hidden="true" /> : <Info size={18} aria-hidden="true" />}
            <span>{t(`flag.${f.kind}`)}</span>
          </div>
        );
      })}
    </div>
  );
}
