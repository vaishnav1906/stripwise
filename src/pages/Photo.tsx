import { Camera, ImageUp, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useT } from "../lib/i18n";
import { VIEWFINDER, type Frame, type Mode } from "../lib/ocrPreprocess";
import { readPhoto } from "../lib/readPhoto";
import { guessFromText } from "../lib/stripText";
import type { Form } from "../lib/types";
import { useTitle } from "../lib/useTitle";

type Source = { blob: Blob; frame?: Frame };
type State =
  | { kind: "idle"; error?: string }
  | { kind: "camera" }
  | { kind: "reading"; progress: number; preview: string }
  | { kind: "done"; preview: string; raw: string };

/** A live camera with a box to line the composition up in. The picture never leaves the phone. */
function Viewfinder({ onCapture, onCancel, onError }: { onCapture: (s: Source) => void; onCancel: () => void; onError: () => void }) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  // the preview takes the camera's own shape, so the box on screen is exactly the region that gets cropped
  const [aspect, setAspect] = useState(16 / 9);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((tr) => tr.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().then(() => setReady(true), () => setReady(true));
        }
      })
      .catch(onError) ?? onError();
    return () => {
      stopped = true;
      stream?.getTracks().forEach((tr) => tr.stop()); // the camera light goes off as soon as we leave
    };
  }, [onError]);

  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0);
    canvas.toBlob((b) => b && onCapture({ blob: b, frame: VIEWFINDER }), "image/png");
  };

  return (
    <div className="viewfinder-wrap" data-testid="viewfinder">
      <div className="viewfinder" style={{ aspectRatio: String(aspect) }}>
        <video
          ref={video}
          playsInline
          muted
          aria-label={t("photo.tip")}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            if (v.videoWidth && v.videoHeight) setAspect(v.videoWidth / v.videoHeight);
          }}
        />
        <div
          className="viewfinder-box"
          aria-hidden="true"
          style={{ left: `${VIEWFINDER.x * 100}%`, top: `${VIEWFINDER.y * 100}%`, width: `${VIEWFINDER.w * 100}%`, height: `${VIEWFINDER.h * 100}%` }}
        />
      </div>
      <p className="small viewfinder-tip">{t("photo.tip")}</p>
      <div className="row">
        <button className="btn" type="button" onClick={capture} disabled={!ready} data-testid="photo-capture">
          <Camera size={18} aria-hidden="true" /> {t("photo.capture")}
        </button>
        <button className="btn secondary" type="button" onClick={onCancel}>
          <X size={18} aria-hidden="true" /> {t("photo.cancel")}
        </button>
      </div>
    </div>
  );
}

export default function Photo() {
  const t = useT();
  useTitle(t("photo.title"));
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [source, setSource] = useState<Source | null>(null);
  const [mode, setMode] = useState<Mode>("enhanced");
  const [f, setF] = useState({ c: "", form: "tablet" as Form, n: "", p: "" });
  const previewUrl = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  const read = async (src: Source, m: Mode) => {
    setState({ kind: "reading", progress: 0, preview: previewUrl.current ?? "" });
    try {
      const { text, image } = await readPhoto(src.blob, { mode: m, frame: src.frame }, (progress) =>
        setState((s) => (s.kind === "reading" ? { ...s, progress } : s)),
      );
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = URL.createObjectURL(image); // show what the reader actually saw
      const g = guessFromText(text);
      setF({ c: g.composition, form: g.form ?? "tablet", n: g.packQty ? String(g.packQty) : "", p: g.price ? String(g.price) : "" });
      setState({ kind: "done", preview: previewUrl.current, raw: text });
    } catch {
      setState({ kind: "idle", error: t("photo.failed") });
    }
  };

  const start = (src: Source) => {
    setSource(src);
    void read(src, mode);
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setState({ kind: "idle", error: t("photo.failed") });
    start({ blob: file }); // a chosen photo is read whole: there was no box to line it up in
  };

  const switchMode = (m: Mode) => {
    if (m === mode || !source) return;
    setMode(m);
    void read(source, m);
  };

  const go = () => {
    const q = new URLSearchParams({ c: f.c.trim(), f: f.form });
    if (f.n) q.set("n", f.n);
    if (f.p) q.set("p", f.p);
    navigate(`/check?${q}`);
  };

  return (
    <div className="stack">
      <h1>{t("photo.title")}</h1>
      <p className="muted">{t("photo.lead")}</p>

      <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" id="photo" data-testid="photo-input" onChange={(e) => onFile(e.target.files?.[0])} />

      {state.kind === "camera" ? (
        <Viewfinder
          onCapture={start}
          onCancel={() => setState({ kind: "idle" })}
          onError={() => setState({ kind: "idle", error: t("photo.noCamera") })}
        />
      ) : (
        state.kind !== "reading" && (
          <>
            <p className="small muted">{t("photo.tip")}</p>
            <div className="row">
              <button className="btn" type="button" onClick={() => setState({ kind: "camera" })} data-testid="photo-camera">
                <Camera size={18} aria-hidden="true" /> {t("photo.camera")}
              </button>
              <button className="btn secondary" type="button" onClick={() => input.current?.click()} data-testid="photo-pick">
                <ImageUp size={18} aria-hidden="true" /> {t("photo.choose")}
              </button>
              <Link className="btn secondary" to="/check">{t("photo.type")}</Link>
            </div>
          </>
        )
      )}
      {state.kind === "idle" && state.error && <p role="alert" className="form-error">{state.error}</p>}

      {state.kind === "reading" && (
        <div className="card" role="status" aria-live="polite" data-testid="photo-reading">
          <p className="row" style={{ gap: 8 }}><Loader2 size={18} className="spin" aria-hidden="true" /> <strong>{t("photo.reading")}</strong></p>
          <p className="small muted">{t("photo.readingNote")}</p>
          <progress value={state.progress} max={1} style={{ width: "100%" }} aria-label={t("photo.reading")} />
        </div>
      )}

      {state.kind === "done" && (
        <section className="card stack" data-testid="photo-result">
          <div className="segmented" role="group" aria-label={t("photo.modeHelp")}>
            <button type="button" aria-pressed={mode === "enhanced"} onClick={() => switchMode("enhanced")} data-testid="mode-enhanced">{t("photo.enhanced")}</button>
            <button type="button" aria-pressed={mode === "original"} onClick={() => switchMode("original")} data-testid="mode-original">{t("photo.original")}</button>
          </div>
          <img src={state.preview} alt="" className="ocr-preview" data-testid="ocr-preview" data-mode={mode} />
          <p className="small muted" style={{ margin: 0 }}>{t("photo.modeHelp")}</p>
          <div className="callout warn"><span>{t("photo.checkRead")}</span></div>
          <label className="field" htmlFor="pc">
            Composition (salt and strength)
            <input id="pc" value={f.c} onChange={(e) => setF({ ...f, c: e.target.value })} placeholder="e.g. Pantoprazole 40 mg" />
          </label>
          <div className="grid two">
            <label className="field" htmlFor="pn">Number in the pack<input id="pn" type="number" min="1" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} /></label>
            <label className="field" htmlFor="pp">Price (₹)<input id="pp" type="number" min="0" step="0.01" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /></label>
          </div>
          <div className="row">
            <button className="btn" type="button" onClick={go} disabled={f.c.trim().length < 3} data-testid="photo-continue">{t("photo.continue")}</button>
          </div>
          <details>
            <summary>Text read</summary>
            <pre className="prompt">{state.raw.trim() || "—"}</pre>
          </details>
        </section>
      )}
    </div>
  );
}
