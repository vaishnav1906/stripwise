import { Ban, Scale } from "lucide-react";
import { banFor, type BanMatch, type BannedRule } from "../lib/banned";
import type { CourtCase } from "../lib/courtCases";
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

/** The ban (or the category ban awaiting review) this composition falls under, or null; undefined while loading. */
export function useBanned(parsed: Parsed | null): BanMatch | null | undefined {
  const key = parsed ? JSON.stringify([parsed.components, parsed.form, parsed.release, parsed.route ?? null]) : "";
  const s = useAsync(() => (parsed ? bannedRules().then((r) => banFor(parsed, r)) : Promise.resolve(null)), [key]);
  return s.loading ? undefined : (s.data ?? null);
}

/** A clear warning: this combination is prohibited in India; or, for a category ban that needs a qualified
 *  reviewer's judgement, a neutral note that StripWise doesn't compare it until that is settled. */
export function BannedWarning({ ban }: { ban: BanMatch }) {
  const t = useT();
  const { rule } = ban;
  const single = rule.salts.length === 1;
  // a single-drug ban says "government notification prohibits" only when that notification was itself read;
  // otherwise (CDSCO's consolidated list, or no evidence recorded) it says only that CDSCO lists it
  const listed = single && rule.evidence !== "gazette";
  if (ban.kind === "review") return <ReviewNote notification={`${single ? "single:" : ""}${rule.notification} (${rule.date})`} />;
  return (
    <div className="callout danger" role="alert" data-testid="banned-warning" data-evidence={single ? (listed ? "consolidated-list" : "gazette") : "fdc"}>
      <Ban size={22} aria-hidden="true" />
      <span>
        <strong>{t(listed ? "banned.listTitle" : single ? "banned.singleTitle" : "banned.title")}</strong>{" "}
        {single ? t(listed ? "banned.listText" : "banned.singleText", { notification: rule.notification, date: rule.date, wording: rule.label ?? "" }) : t("banned.text", { notification: rule.notification, date: rule.date })}{" "}
        <a href="https://cdsco.gov.in/opencms/opencms/en/Drugs/Banned-Drugs/" target="_blank" rel="noopener noreferrer">CDSCO</a>
      </span>
    </div>
  );
}

/** The combination was prohibited and is before the courts (Saridon): what the record says, never "banned". */
export function CourtNote({ court }: { court: CourtCase }) {
  const t = useT();
  return (
    <div className="callout warn" role="note" data-testid="court-note">
      <Scale size={22} aria-hidden="true" />
      <span>
        <strong>{t("court.title")}</strong> {t("court.text", { notification: court.notification })}{" "}
        <a href="https://cdsco.gov.in/opencms/opencms/en/Drugs/Banned-Drugs/" target="_blank" rel="noopener noreferrer">CDSCO</a>
      </span>
    </div>
  );
}

/** "Under review": shown on a comparison or check of a composition a category ban may cover. */
export function ReviewNote({ notification: raw }: { notification: string }) {
  const t = useT();
  const single = raw.startsWith("single:");
  const notification = single ? raw.slice("single:".length) : raw;
  return (
    <div className="callout warn" role="note" data-testid="review-warning">
      <Scale size={22} aria-hidden="true" />
      <span>
        <strong>{t("banned.reviewTitle")}</strong> {t(single ? "banned.singleReviewText" : "banned.reviewText", { notification })}
      </span>
    </div>
  );
}
