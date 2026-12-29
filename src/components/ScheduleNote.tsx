import { FileWarning, ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { GROUPS, scheduleFor, SCHEDULES_AS_OF, SCHEDULES_SOURCE_URL, type ScheduleInfo } from "../lib/schedules";
import { monthLabel } from "../lib/sources";
import { useT } from "../lib/i18n";
import type { Form } from "../lib/types";

/** Salts from a group descriptor: "ibuprofen=400 mg; paracetamol=325 mg | tablet | immediate" -> ["ibuprofen", "paracetamol"] */
export function saltsFromDescriptor(descriptor: string): string[] {
  return descriptor.split(" | ")[0].split("; ").map((x) => x.split("=")[0].trim()).filter(Boolean);
}

function headline(t: ReturnType<typeof useT>, info: ScheduleInfo): string {
  if (info.kind === "unlisted") return t(info.group ? "sched.group.title" : "sched.unlisted.title");
  if (info.kind === "injection") return t("sched.injection.title");
  if (info.kind === "external-exempt") return t("sched.exempt.title");
  return t(`sched.${info.schedule}.title`);
}

/** "Can I buy it myself?": the medicine's prescription schedule, in plain words. */
export function ScheduleNote({ salts, form, compact = false }: { salts: string[]; form: Form; compact?: boolean }) {
  const t = useT();
  const info = scheduleFor(salts, form);
  const tone = (info.kind === "scheduled" && info.schedule !== "G") || info.kind === "injection" ? "rx" : info.kind === "unlisted" ? "unknown" : info.kind === "scheduled" ? "care" : "ok";
  const Icon = tone === "rx" ? ShieldAlert : tone === "unknown" ? ShieldQuestion : info.kind === "scheduled" ? FileWarning : ShieldCheck;
  const code = info.kind === "unlisted" ? "none" : info.kind === "injection" ? "injection" : info.kind === "external-exempt" ? `exempt-${info.schedule}` : info.schedule;

  if (compact) {
    return (
      <span className={`sched-chip ${tone}`} data-testid="schedule-chip" data-schedule={code}>
        <Icon size={13} aria-hidden="true" /> {info.kind === "scheduled" ? t(`sched.${info.schedule}.chip`) : info.kind === "external-exempt" ? t("sched.exempt.chip") : info.kind === "injection" ? t("sched.injection.chip") : t(info.group ? "sched.group.chip" : "sched.unlisted.chip")}
      </span>
    );
  }
  return (
    <section className={`sched-note ${tone}`} data-testid="schedule-note" data-schedule={code} data-group={info.kind === "unlisted" ? info.group : undefined} aria-label={t("sched.question")}>
      <Icon size={22} aria-hidden="true" />
      <div>
        <p className="sched-q">{t("sched.question")}</p>
        <p className="sched-head"><strong>{headline(t, info)}</strong></p>
        <p className="sched-text">
          {info.kind === "unlisted"
            ? info.group ? t("sched.group.text", { group: t(`sched.group.${info.group}`), schedule: GROUPS[info.group].schedule }) : t("sched.unlisted.text")
            : info.kind === "injection"
              ? t("sched.injection.text")
            : info.kind === "external-exempt"
              ? t("sched.exempt.text", { schedule: info.schedule })
              : t(`sched.${info.schedule}.text`)}
          {info.kind === "scheduled" && info.byClass && <> {t(`sched.class.${info.byClass}`)}</>}
          {info.kind === "scheduled" && info.variantOf && <span data-testid="schedule-variant"> {t("sched.variant", { listed: info.variantOf })}</span>}
        </p>
        <p className="small sched-label">{t("sched.label")}</p>
        <p className="small muted sched-src">
          {t("sched.source", { date: monthLabel(SCHEDULES_AS_OF, t.lang) })}{" "}
          <a href={SCHEDULES_SOURCE_URL} target="_blank" rel="noopener noreferrer">CDSCO</a>
        </p>
      </div>
    </section>
  );
}
