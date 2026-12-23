import { Info } from "lucide-react";
import { useT } from "../lib/i18n";

/** Shown right under every savings figure (QA verdict after round 3, item 5): a saving is not advice to switch. */
export function AdviceNote() {
  const t = useT();
  return (
    <p className="small advice-note" data-testid="advice-note" role="note">
      <Info size={14} aria-hidden="true" /> {t("advice.short")}
    </p>
  );
}
