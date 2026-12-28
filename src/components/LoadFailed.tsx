import { WifiOff } from "lucide-react";
import { useT } from "../lib/i18n";

/** Something couldn't be loaded: says what, and offers to try again */
export function LoadFailed({ text, onRetry, testId = "load-failed" }: { text: string; onRetry: () => void; testId?: string }) {
  const t = useT();
  return (
    <div className="callout warn" role="alert" data-testid={testId}>
      <WifiOff size={20} aria-hidden="true" />
      <span>
        {text}{" "}
        <button className="linklike" type="button" onClick={onRetry} data-testid="load-retry">{t("search.retry")}</button>
      </span>
    </div>
  );
}
