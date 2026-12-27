import { useT } from "../lib/i18n";
// "Save / Share Card for Pharmacist": a 1080x1350 PNG made on the phone (works offline), to download or send.
import { Download, IdCard, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Comparison } from "../lib/compare";
import { asOfText } from "../lib/data";
import { buildCard, cardLines, CARD_HEIGHT, CARD_WIDTH, drawCard, type CardData } from "../lib/pharmacistCard";
import type { Product, ProductGroup } from "../lib/shardTypes";
import { BRANDS_CREDIT, monthLabel } from "../lib/sources";

/** Paints the card and returns it as a PNG file. */
export async function renderCard(card: CardData): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't draw the card.");
  if (document.fonts?.ready) await document.fonts.ready;
  drawCard(ctx, card);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the image."))), "image/png"));
}

/** Share the PNG (Web Share with files), else open WhatsApp with the text, else download. */
export async function shareCard(blob: Blob, text: string, fileName: string): Promise<"shared" | "whatsapp"> {
  const file = new File([blob], fileName, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: "StripWise card for the pharmacist", text });
    return "shared";
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  return "whatsapp";
}

export function CardPanel({ card, fileName, shareText }: { card: CardData; fileName: string; shareText: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [status, setStatus] = useState("");
  const t = useT();

  useEffect(() => {
    let live = true;
    let made: string | null = null;
    renderCard(card).then(
      (b) => {
        if (!live) return;
        made = URL.createObjectURL(b);
        setBlob(b);
        setUrl(made);
      },
      (e: Error) => live && setStatus(e.message),
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [card]);

  return (
    <div className="card-panel" data-testid="card-panel">
      {url ? <img src={url} alt={t("card.alt")} className="card-preview" data-testid="card-preview" /> : <p className="muted small">{t("card.making")}</p>}
      <div className="row" style={{ marginTop: 10 }}>
        {url && (
          <a className="btn" href={url} download={fileName} data-testid="card-download">
            <Download size={18} aria-hidden="true" /> {t("card.download")}
          </a>
        )}
        {blob && (
          <button
            className="btn secondary"
            type="button"
            onClick={() =>
              void shareCard(blob, shareText, fileName).then(
                (how) => setStatus(how === "shared" ? t("card.shared") : t("card.whatsapp")),
                () => setStatus(t("card.cancelled")),
              )
            }
            data-testid="card-share"
          >
            <Share2 size={18} aria-hidden="true" /> {t("card.share")}
          </button>
        )}
      </div>
      <p className="small muted" role="status">{status}</p>
      {/* the card is in English for the pharmacist, whatever the app's language */}
      <details className="card-text" data-testid="card-text">
        <summary>{t("card.asText")}</summary>
        <div lang="en">
          <p><strong>{card.title}</strong></p>
          <dl>
            {cardLines(card).map((l, i) => (
              <div key={i}>
                <dt>{l.label}</dt>
                <dd>{l.value}</dd>
              </div>
            ))}
          </dl>
          <p>{card.noteEn}</p>
          <p lang="hi">{card.noteHi}</p>
          <p className="small muted">{card.footer}</p>
        </div>
      </details>
    </div>
  );
}

export function PharmacistCardButton({ group, comparison, prescribed }: { group: ProductGroup; comparison: Comparison; prescribed: Product | null }) {
  const options = useMemo(
    () => [...comparison.tier3.janAushadhi, ...comparison.tier3.chains, ...comparison.tier2].map((a) => a.product),
    [comparison],
  );
  const t = useT();
  const [open, setOpen] = useState(false);
  const [chosenId, setChosenId] = useState<string>(() => options[0]?.id ?? "");
  const chosen = options.find((p) => p.id === chosenId) ?? options[0] ?? null;
  const card = useMemo(
    () => buildCard({ group, prescribed, equivalent: chosen, brandAsOf: `(as of ${monthLabel(BRANDS_CREDIT.asOf)})`, pmbiAsOf: `(${asOfText()})` }),
    [group, prescribed, chosen],
  );
  const shareText = [
    "StripWise: medicine composition reference",
    prescribed ? `Prescribed: ${prescribed.name}` : "",
    `Composition: ${card.composition[0]?.value} (${group.form}, ${card.composition[2]?.value})`,
    chosen ? `Equivalent: ${chosen.name}${chosen.drugCode ? ` (Jan Aushadhi drug code ${chosen.drugCode})` : ""}` : "",
    card.warning ?? "",
    "Information only, not medical advice.",
  ].filter(Boolean).join("\n");

  return (
    <section className="card" data-testid="pharmacist-card">
      <h2 className="row" style={{ gap: 8 }}><IdCard size={22} aria-hidden="true" /> {t("list.cardButton")}</h2>
      <p className="small muted">{t("card.intro")}</p>
      {options.length > 1 && (
        <label className="field">
          {t("card.equivalent")}
          <select value={chosen?.id} onChange={(e) => setChosenId(e.target.value)} data-testid="card-equivalent">
            {options.slice(0, 40).map((p) => (
              <option key={p.id} value={p.id}>
                {p.source === "pmbi" ? `Jan Aushadhi: ${p.name}` : p.source === "chain" ? `${p.chain}: ${p.name}` : p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {open ? (
        <CardPanel card={card} fileName={`stripwise-${(prescribed?.name ?? chosen?.name ?? "medicine").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}.png`} shareText={shareText} />
      ) : (
        <button className="btn" type="button" onClick={() => setOpen(true)} data-testid="card-open">
          <IdCard size={18} aria-hidden="true" /> {t("card.open")}
        </button>
      )}
    </section>
  );
}
