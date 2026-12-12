import { Ban } from "lucide-react";
import { bannedRuleFor, type BannedRule } from "../lib/banned";
import { useT } from "../lib/i18n";
import type { Parsed } from "../lib/types";
import { useAsync } from "../lib/useAsync";

let rules: Promise<BannedRule[]> | null = null;
/** The prohibited-combination rules, fetched once, only on pages that check a composition. */
export function bannedRules(): Promise<BannedRule[]> {
  rules ??= fetch("/data/banned.json")
    .then((r) => (r.ok ? r.json() : { rules: [] }))
    .then((d: { rules: BannedRule[] }) => d.rules)
    .catch(() => []);
  return rules;
}

/** The ban this composition falls under, or null; undefined while the rules are loading. */
export function useBanned(parsed: Parsed | null): BannedRule | null | undefined {
  const key = parsed ? JSON.stringify([parsed.components, parsed.form, parsed.release]) : "";
  const s = useAsync(() => (parsed ? bannedRules().then((r) => bannedRuleFor(parsed, r)) : Promise.resolve(null)), [key]);
  return s.loading ? undefined : (s.data ?? null);
}

/** A clear warning: this exact combination is prohibited in India. */
export function BannedWarning({ rule }: { rule: BannedRule }) {
  const t = useT();
  return (
    <div className="callout danger" role="alert" data-testid="banned-warning">
      <Ban size={22} aria-hidden="true" />
      <span>
        <strong>{t("banned.title")}</strong> {t("banned.text", { notification: rule.notification, date: rule.date })}{" "}
        <a href="https://cdsco.gov.in/opencms/opencms/en/Drugs/Banned-Drugs/" target="_blank" rel="noopener noreferrer">CDSCO</a>
      </span>
    </div>
  );
}
