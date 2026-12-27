import { PauseCircle } from "lucide-react";
import { useT } from "../lib/i18n";
import { shards } from "../lib/shards";
import { useAsync } from "../lib/useAsync";

/** A product kept out of the app until its label, or a reviewer, settles a question about it: said plainly, so nobody
 *  takes a similar name for it instead. */
export function HeldNote({ names }: { names: string[] }) {
  const t = useT();
  return (
    <div className="callout warn" role="note" data-testid="held-note">
      <PauseCircle size={20} aria-hidden="true" />
      <span><strong>{t("held.title", { name: names.join(", ") })}</strong> {t("held.text")}</span>
    </div>
  );
}

/** The same, when what was typed is the start of such a product's name */
export function HeldSearchNote({ q }: { q: string }) {
  const held = useAsync(() => shards.heldNames(q), [q]);
  return held.data && held.data.length > 0 && !held.loading ? <HeldNote names={held.data} /> : null;
}
