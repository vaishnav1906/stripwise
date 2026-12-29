// Small drawn badges for the dosage form and release type. Drawn by us: no packaging photos.
import { useT } from "../lib/i18n";
import { formName } from "../lib/localText";
import type { Form, Release } from "../lib/types";

const S = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

function Icon({ form }: { form: Form }) {
  switch (form) {
    case "tablet":
      return <svg {...S}><ellipse cx="12" cy="9.5" rx="9" ry="4.5" /><path d="M3 9.5v5c0 2.5 4 4.5 9 4.5s9-2 9-4.5v-5M8.5 9.5h7" /></svg>;
    case "capsule":
      return <svg {...S}><rect x="3" y="8" width="18" height="8" rx="4" /><path d="M12 8v8" /></svg>;
    case "syrup": case "suspension": case "solution": case "liquid": case "emulsion": case "mouthwash":
      return <svg {...S}><path d="M9 3h6M10 3v3l-3 3v11a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9l-3-3V3" /><path d="M7 13h10" /></svg>;
    case "drops":
      return <svg {...S}><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" /></svg>;
    case "injection": case "infusion":
      return <svg {...S}><path d="m18 2 4 4M17 7l-9 9M14 4l6 6M7 13l4 4M3 21l3.5-3.5" /></svg>;
    case "film":
      return <svg {...S}><rect x="4" y="6" width="16" height="12" rx="2" /><path d="M8 10h8M8 14h5" /></svg>;
    case "inhaler": case "spray":
      return <svg {...S}><path d="M9 3h4v6H9zM7 9h8l2 10H5z" /><path d="M17 5h2M17 8h3" /></svg>;
    case "cream": case "ointment": case "gel": case "lotion": case "shampoo":
      return <svg {...S}><path d="M8 3h8l-1 4H9zM9 7h6l2 14H7z" /></svg>;
    default:
      return <svg {...S}><circle cx="12" cy="12" r="8" /></svg>;
  }
}

const RELEASE: Partial<Record<Release, { code: string; title: string }>> = {
  sustained: { code: "SR", title: "Slow / extended release" },
  delayed: { code: "EC", title: "Gastro-resistant (enteric-coated)" },
  dispersible: { code: "DT", title: "Dispersible" },
  dissolving: { code: "MD", title: "Mouth-dissolving" },
  chewable: { code: "CHW", title: "Chewable" },
};

export function FormBadge({ form, release }: { form: Form; release?: Release }) {
  const t = useT();
  const r = release ? RELEASE[release] : undefined;
  return (
    <span className="form-badge" data-form={form}>
      <Icon form={form} />
      <span>{formName(t.lang, form)}</span>
      {r && (
        <abbr className="release-pill" title={t.lang === "en" ? r.title : t(`release.${release}`)} data-release={release}>
          {r.code}
        </abbr>
      )}
    </span>
  );
}
