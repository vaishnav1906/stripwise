import { RotateCw } from "lucide-react";
import { useState } from "react";
import { useT } from "../lib/i18n";

const BLISTER = ["#d7e3e1", "#cdd9d7"];

function Blisters({ y }: { y: number }) {
  return (
    <g>
      {Array.from({ length: 10 }, (_, i) => (
        <ellipse key={i} cx={36 + i * 28} cy={y} rx={11} ry={8} fill={BLISTER[i % 2]} stroke="#93a8a4" strokeWidth="1" />
      ))}
    </g>
  );
}

/** An illustration of a strip, front and back, with what each side tells you. Not a real product. */
export function StripDiagram() {
  const [back, setBack] = useState(false);
  const t = useT();
  return (
    <div>
      <div className={`flip ${back ? "back" : ""}`} data-testid="strip" data-side={back ? "back" : "front"}>
        <div className="flip-inner">
          <div className="flip-face front" aria-hidden={back}>
            <button className="face" type="button" onClick={() => setBack(true)} tabIndex={back ? -1 : 0} aria-label="Show the back of the strip">
              <svg viewBox="0 0 320 140" role="img" aria-label="Front of a medicine strip: brand name and composition">
                <rect x="2" y="2" width="316" height="136" rx="12" fill="#f5f7f6" stroke="#93a8a4" strokeWidth="2" />
                <rect x="2" y="2" width="316" height="42" rx="12" fill="#0f766e" />
                <text x="16" y="29" fill="#fff" fontSize="18" fontWeight="800">BRANDNAME 500</text>
                <text x="304" y="29" fill="#fff" fontSize="11" textAnchor="end">Tablets</text>
                <text x="16" y="62" fill="#1c2b29" fontSize="10.5" fontWeight="700">Each tablet contains:</text>
                <text x="16" y="77" fill="#1c2b29" fontSize="10.5">Paracetamol IP . . . . . . . . 500 mg</text>
                <Blisters y={108} />
              </svg>
            </button>
          </div>
          <div className="flip-face back" aria-hidden={!back}>
            <button className="face" type="button" onClick={() => setBack(false)} tabIndex={back ? 0 : -1} aria-label="Show the front of the strip">
              <svg viewBox="0 0 320 140" role="img" aria-label="Back of a medicine strip: batch, dates, price and maker">
                <rect x="2" y="2" width="316" height="136" rx="12" fill="#e9eeed" stroke="#93a8a4" strokeWidth="2" />
                <text x="16" y="28" fill="#1c2b29" fontSize="11" fontWeight="700">Batch No.: AB1234</text>
                <text x="16" y="45" fill="#1c2b29" fontSize="11">Mfg.: 08/2026   Exp.: 07/2028</text>
                <text x="16" y="66" fill="#0f766e" fontSize="13" fontWeight="800">M.R.P. ₹ 30.00 per strip of 10 tablets</text>
                <text x="16" y="81" fill="#1c2b29" fontSize="10">(inclusive of all taxes)</text>
                <text x="16" y="102" fill="#1c2b29" fontSize="10">Mfd. by: Company Name Pvt. Ltd.</text>
                <text x="16" y="117" fill="#1c2b29" fontSize="10">Store below 30 °C, away from light</text>
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div className="row" style={{ justifyContent: "center", marginTop: 12 }}>
        <button className="btn secondary small" type="button" onClick={() => setBack((b) => !b)} aria-pressed={back} data-testid="flip-strip">
          <RotateCw size={16} aria-hidden="true" /> {back ? t("strip.showFront") : t("strip.showBack")}
        </button>
      </div>
      <p className="muted small" style={{ textAlign: "center" }}>
        {t("strip.illustration")}
      </p>
    </div>
  );
}
