import { Camera, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { readPhoto } from "../lib/readPhoto";
import { guessFromText } from "../lib/stripText";
import type { Form } from "../lib/types";
import { useTitle } from "../lib/useTitle";

type State =
  | { kind: "idle"; error?: string }
  | { kind: "reading"; progress: number; preview: string }
  | { kind: "done"; preview: string; raw: string };

export default function Photo() {
  useTitle("Check my strip with a photo");
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [f, setF] = useState({ c: "", form: "tablet" as Form, n: "", p: "", d: "" });

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setState({ kind: "idle", error: "That doesn't look like a photo. Please choose a picture." });
      return;
    }
    const preview = URL.createObjectURL(file);
    setState({ kind: "reading", progress: 0, preview });
    try {
      const raw = await readPhoto(file, (progress) => setState({ kind: "reading", progress, preview }));
      const g = guessFromText(raw);
      setF({ c: g.composition, form: g.form ?? "tablet", n: g.packQty ? String(g.packQty) : "", p: g.price ? String(g.price) : "", d: "" });
      setState({ kind: "done", preview, raw });
    } catch {
      URL.revokeObjectURL(preview);
      setState({ kind: "idle", error: "I couldn't read that photo. Try again in good light, or type the composition instead." });
    }
  };

  const go = () => {
    const q = new URLSearchParams({ c: f.c.trim(), f: f.form });
    if (f.n) q.set("n", f.n);
    if (f.p) q.set("p", f.p);
    if (f.d) q.set("d", f.d);
    navigate(`/check?${q}`);
  };

  return (
    <div className="stack">
      <h1>Check my strip with a photo</h1>
      <p className="muted">Take a clear photo of the side of the strip or box that lists what's in it. The photo is read on your phone: it is never uploaded or saved.</p>

      <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" id="photo" data-testid="photo-input" onChange={(e) => void onFile(e.target.files?.[0])} />
      {state.kind !== "reading" && (
        <div className="row">
          <button className="btn" type="button" onClick={() => input.current?.click()} data-testid="photo-pick">
            <Camera size={18} aria-hidden="true" /> {state.kind === "done" ? "Use a different photo" : "Take or choose a photo"}
          </button>
          <Link className="btn secondary" to="/check">Type it instead</Link>
        </div>
      )}
      {state.kind === "idle" && state.error && <p role="alert" style={{ color: "var(--danger)" }}>{state.error}</p>}

      {state.kind === "reading" && (
        <div className="card" role="status" aria-live="polite" data-testid="photo-reading">
          <p className="row" style={{ gap: 8 }}><Loader2 size={18} className="spin" aria-hidden="true" /> <strong>Reading the photo…</strong></p>
          <p className="small muted">The first time can take about 20 seconds while the reader loads. Nothing leaves your phone.</p>
          <progress value={state.progress} max={1} style={{ width: "100%" }} aria-label="Reading progress" />
          <img src={state.preview} alt="Your photo" style={{ maxWidth: "100%", maxHeight: 220, marginTop: 10, borderRadius: 8 }} />
        </div>
      )}

      {state.kind === "done" && (
        <section className="card stack" data-testid="photo-result">
          <img src={state.preview} alt="Your photo" style={{ maxWidth: "100%", maxHeight: 220, borderRadius: 8 }} />
          <div className="callout warn">
            <span><strong>Check what I read.</strong> Photos can be misread. Fix anything that doesn't match your strip, then continue.</span>
          </div>
          <label className="field" htmlFor="pc">
            Composition (salt and strength)
            <input id="pc" value={f.c} onChange={(e) => setF({ ...f, c: e.target.value })} placeholder="I couldn't find it: type it here" />
          </label>
          <div className="grid two">
            <label className="field" htmlFor="pn">Number in the pack<input id="pn" type="number" min="1" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} /></label>
            <label className="field" htmlFor="pp">Price (₹)<input id="pp" type="number" min="0" step="0.01" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /></label>
          </div>
          <div className="row">
            <button className="btn" type="button" onClick={go} disabled={f.c.trim().length < 3} data-testid="photo-continue">Find the official generic</button>
          </div>
          <details>
            <summary>Everything I read</summary>
            <pre className="prompt">{state.raw.trim() || "(nothing readable)"}</pre>
          </details>
        </section>
      )}
    </div>
  );
}
