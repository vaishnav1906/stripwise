import { Camera, ImageUp, Loader2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { canonicalKey, shardOf } from "../lib/canonical";
import { FormBadge } from "../components/FormBadge";
import { ScheduleNote, saltsFromDescriptor } from "../components/ScheduleNote";
import { data } from "../lib/data";
import { useT } from "../lib/i18n";
import { rupees } from "../lib/money";
import { parseMedicine } from "../lib/normalise";
import { ingredientsFromDescriptor } from "../lib/pharmacistCard";
import type { Product, ProductGroup } from "../lib/shardTypes";
import { VIEWFINDER, type Frame, type Mode } from "../lib/ocrPreprocess";
import { readPhoto } from "../lib/readPhoto";
import { shards, type NameHit } from "../lib/shards";
import { brandsInText, catalogVocabulary, guessFromText, type SaltVocabulary } from "../lib/stripText";
import type { Form } from "../lib/types";
import { useTitle } from "../lib/useTitle";
import { priceMonth, priceStatus } from "../lib/priceStatus";
import { packText } from "../lib/localText";
import { monthLabel } from "../lib/sources";
import { pmbiAsOf } from "../lib/data";

type Source = { blob: Blob; frame?: Frame };
type State =
  | { kind: "idle"; error?: string }
  | { kind: "camera" }
  | { kind: "reading"; progress: number; retrying: boolean; preview: string }
  | { kind: "done"; preview: string; raw: string };

type BrandMatch = { hit: NameHit; product: Product; group: ProductGroup };
/** What the photo gave: brands whose name was read ("read"), or, when no name was read, the few brands with exactly
 *  the composition read for the person to choose from ("choose") */
type BrandResult = { kind: "read" | "choose"; matches: BrandMatch[] };

/** Brands with this many products or fewer are offered to choose from when the name wasn't read */
const MAX_CHOICES = 3;

/** The group of products with exactly the composition read, or null */
async function groupFor(composition: string, form: Form): Promise<ProductGroup | null> {
  const key = canonicalKey(parseMedicine(composition, form));
  if (!key) return null;
  return shards.group(key).catch(() => null);
}

/**
 * The brand on the strip. To avoid naming the wrong medicine, only brands with EXACTLY the composition read are
 * considered (so "Storvas 10 CP", atorvastatin + clopidogrel, is never offered for atorvastatin alone); among those,
 * any whose name appears anywhere in what was read. The price never decides which medicine it is. With no name read
 * and only a few brands of that composition, those are offered to choose from; with many, none is guessed.
 */
async function findBrands(text: string, composition: string, form: Form, packQty: number | null, vocab: SaltVocabulary): Promise<BrandResult> {
  const group = await groupFor(composition, form);
  if (!group || group.review) return { kind: "read", matches: [] };
  const key = group.key;
  const toMatch = (p: Product): BrandMatch => ({ hit: { name: p.name, id: p.id, shard: shardOf(key), pack: p.unitSize, form: group.form, release: group.release }, product: p, group });
  const packFits = (p: Product) => (packQty && p.unitCount === packQty ? 0 : 1);
  const read = await readBrands(text, group.products, vocab);
  if (read.length) {
    // the best-read name, then its other packs (the pack read first)
    const best = read[0].name.toLowerCase().split(/[^a-z0-9]+/)[0];
    const same = read.filter((p) => p.name.toLowerCase().split(/[^a-z0-9]+/)[0] === best);
    return { kind: "read", matches: same.sort((a, b) => packFits(a) - packFits(b)).slice(0, 4).map(toMatch) };
  }
  const brands = group.products.filter((p) => p.source !== "pmbi");
  const names = new Set(brands.map((p) => p.name.toLowerCase()));
  if (brands.length === 0 || names.size > MAX_CHOICES) return { kind: "read", matches: [] };
  return { kind: "choose", matches: brands.sort((a, b) => packFits(a) - packFits(b)).slice(0, MAX_CHOICES).map(toMatch) };
}

/** Brands of this composition named in what was read. A one-letter misread only counts when the word read is not
 *  itself another brand's name ("STORVAS" read on a Storvas CP strip must not become "Etorvas CV"). */
async function readBrands(text: string, products: Product[], vocab: SaltVocabulary): Promise<Product[]> {
  const misread = new Set<string>();
  const first = brandsInText(text, products, vocab, undefined, misread);
  if (misread.size === 0) return first;
  const taken = new Set<string>();
  for (const w of misread) if (await shards.isBrandWord(w).catch(() => true)) taken.add(w);
  return taken.size ? brandsInText(text, products, vocab, taken) : first;
}

/** True once what was read gives a composition AND (a brand of it, or a composition only Jan Aushadhi sells) */
async function brandFound(text: string, vocab: SaltVocabulary): Promise<boolean> {
  const g = guessFromText(text, vocab);
  if (!g.composition) return false;
  if (/jan\s*aushadhi|pmbi|bppi/i.test(text)) return true;
  const group = await groupFor(g.composition, g.form ?? "tablet");
  if (!group) return true; // nothing more to look for
  if (!group.products.some((p) => p.source !== "pmbi")) return true;
  return (await readBrands(text, group.products, vocab)).length > 0;
}

/** Step 1 after reading: "Is this your medicine?", with the brand, what's in it, the pack and its listed price. */
function ConfirmBrand({ matches, choose, paid, onYes, onNo }: { matches: BrandMatch[]; choose: boolean; paid: string; onYes: (m: BrandMatch) => void; onNo: () => void }) {
  const t = useT();
  const [pick, setPick] = useState(0);
  const m = matches[pick];
  return (
    <div className="confirm-med stack" data-testid="confirm-brand" data-id={m.product.id} data-kind={choose ? "choose" : "read"}>
      <h2 style={{ margin: 0 }}>{t("photo.confirmTitle")}</h2>
      {choose && <p className="small warn-text" style={{ margin: 0 }} data-testid="confirm-choose">{t("photo.chooseBrand")}</p>}
      <div className="confirm-card">
        <p className="confirm-name" data-testid="confirm-name">{m.product.name}</p>
        <div className="meta">
          <FormBadge form={m.group.form} release={m.group.release} />
          {m.product.manufacturer && <span className="small muted">{m.product.manufacturer}</span>}
          <ScheduleNote salts={saltsFromDescriptor(m.group.descriptor)} form={m.group.form} compact />
        </div>
        <p className="small muted" style={{ margin: "12px 0 4px" }}>{t("photo.contains")}</p>
        <ul className="ingredients" data-testid="confirm-ingredients">
          {ingredientsFromDescriptor(m.group.descriptor).map((i) => <li key={i}>{i}</li>)}
        </ul>
        <dl className="confirm-facts small">
          <div><dt>{t("photo.pack")}</dt><dd>{packText(t.lang, m.hit.pack)}</dd></div>
          {m.product.mrp > 0 && <div><dt>{t("photo.listed")}</dt><dd>{rupees(m.product.mrp)} <span className="muted" data-testid="confirm-price-status">· {t(`price.${priceStatus(m.product)}`, { month: monthLabel(priceMonth(m.product, pmbiAsOf()) ?? "", t.lang) })}</span></dd></div>}
          {paid && <div><dt>{t("photo.onStrip")}</dt><dd data-testid="confirm-paid">{rupees(Number(paid))}</dd></div>}
        </dl>
      </div>
      {matches.length > 1 && (
        <div className="stack" style={{ gap: 6 }}>
          <p className="small muted" style={{ margin: 0 }}>{choose ? t("photo.chooseOne") : t("photo.otherPacks")}</p>
          <div className="row" data-testid="confirm-packs">
            {matches.map((x, i) => (
              <button key={x.product.id} type="button" className={`chip-btn${i === pick ? " on" : ""}`} aria-pressed={i === pick} onClick={() => setPick(i)}>
                {x.product.name} · {x.hit.pack}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="row">
        <button className="btn" type="button" onClick={() => onYes(m)} data-testid="confirm-yes">{t("photo.confirmYes")}</button>
        <button className="btn secondary" type="button" onClick={onNo} data-testid="confirm-no">{t("photo.confirmNo")}</button>
      </div>
    </div>
  );
}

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
      ?.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((tr) => tr.stop());
        stream = s;
        // keep the strip in focus where the camera allows it
        const track = s.getVideoTracks()[0];
        void track?.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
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

  const [busy, setBusy] = useState(false);
  const capture = async () => {
    const v = video.current;
    if (!v || !v.videoWidth || busy) return;
    setBusy(true);
    // a real still photo (full sensor resolution, focused) where the browser can take one: a frame of the video
    // preview is much smaller and blurrier, and small print on foil doesn't survive it
    const track = (v.srcObject as MediaStream | null)?.getVideoTracks()[0];
    const IC = (window as unknown as { ImageCapture?: new (t: MediaStreamTrack) => { takePhoto(): Promise<Blob> } }).ImageCapture;
    if (IC && track) {
      try {
        const still = await new IC(track).takePhoto();
        if (still.size > 0) return onCapture({ blob: still, frame: VIEWFINDER });
      } catch {
        // fall back to the video frame
      }
    }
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
        <button className="btn" type="button" onClick={() => void capture()} disabled={!ready || busy} data-testid="photo-capture">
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
  const cameraInput = useRef<HTMLInputElement>(null);
  // phones: the phone's own camera app takes a full-resolution, focused photo, far better for small print on foil than
  // a frame of a live video preview; computers (webcams) get the in-page viewfinder
  const phone = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const [state, setState] = useState<State>({ kind: "idle" });
  const [source, setSource] = useState<Source | null>(null);
  const [mode, setMode] = useState<Mode>("enhanced");
  const [f, setF] = useState({ c: "", form: "tablet" as Form, n: "", p: "" });
  const [brands, setBrands] = useState<BrandResult>({ kind: "read", matches: [] });
  const [editing, setEditing] = useState(false);
  const previewUrl = useRef<string | null>(null);
  // every salt name in the official list: misread words are corrected against these
  const vocab = useMemo(() => catalogVocabulary(data.catalog), []);

  useEffect(() => () => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  const reading = useRef<AbortController | null>(null);
  useEffect(() => () => reading.current?.abort(), []); // leaving the page stops the reader

  const read = async (src: Source, m: Mode) => {
    reading.current?.abort();
    const ctrl = new AbortController();
    reading.current = ctrl;
    setState({ kind: "reading", progress: 0, retrying: false, preview: previewUrl.current ?? "" });
    try {
      const { text, image } = await readPhoto(
        src.blob,
        { mode: m, frame: src.frame, signal: ctrl.signal },
        (p) => setState((s) => (s.kind === "reading" ? { ...s, progress: p.fraction, retrying: p.retrying } : s)),
        (soFar) => brandFound(soFar, vocab), // keep trying other turns/versions until the medicine AND its brand are found
      );
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = URL.createObjectURL(image); // show what the reader actually saw
      const g = guessFromText(text, vocab);
      // the form only counts with a composition: in a reading with no medicine it is just a stray word
      setF({ c: g.composition, form: (g.composition && g.form) || "tablet", n: g.packQty ? String(g.packQty) : "", p: g.price ? String(g.price) : "" });
      setBrands(g.composition ? await findBrands(text, g.composition, g.form ?? "tablet", g.packQty, vocab) : { kind: "read", matches: [] });
      setEditing(false);
      setState({ kind: "done", preview: previewUrl.current, raw: text });
    } catch {
      if (ctrl.signal.aborted) return setState({ kind: "idle", error: t("photo.stopped") });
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

      {/* both file inputs are opened by the buttons below, so neither is a stop of its own when tabbing */}
      <input ref={input} type="file" accept="image/*" className="sr-only" id="photo" data-testid="photo-input" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} tabIndex={-1} aria-hidden="true" />
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="sr-only" data-testid="photo-camera-input" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} tabIndex={-1} aria-hidden="true" />

      {state.kind === "camera" ? (
        <Viewfinder
          onCapture={start}
          onCancel={() => setState({ kind: "idle" })}
          onError={() => setState({ kind: "idle", error: t("photo.noCamera") })}
        />
      ) : (
        state.kind !== "reading" && (
          <>
            <p className="small muted" data-testid="photo-tip-before">{t("photo.tipBefore")}</p>
            <div className="row">
              <button className="btn" type="button" onClick={() => (phone ? cameraInput.current?.click() : setState({ kind: "camera" }))} data-testid="photo-camera">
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
          <p className="small muted" data-testid="reading-note">{state.retrying ? t("photo.retrying") : t("photo.readingNote")}</p>
          <progress value={state.progress} max={1} style={{ width: "100%" }} aria-label={t("photo.reading")} />
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn secondary small" type="button" onClick={() => reading.current?.abort()} data-testid="photo-stop">
              <X size={16} aria-hidden="true" /> {t("photo.stop")}
            </button>
          </div>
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
          {brands.matches.length > 0 && !editing ? (
            <ConfirmBrand
              key={brands.matches[0].product.id}
              matches={brands.matches}
              choose={brands.kind === "choose"}
              paid={f.p}
              onYes={(m) => navigate(`/p/${m.hit.shard}/${m.hit.id}`)}
              onNo={() => setEditing(true)}
            />
          ) : (
          <>
          <h2 style={{ margin: 0 }}>{t("photo.confirmComposition")}</h2>
          {!f.c && (
            <div className="callout warn stack" role="status" data-testid="photo-nothing" style={{ gap: 4 }}>
              <span>{t("photo.nothingFound")}</span>
              <span className="small" data-testid="photo-unclear-tips">{t("photo.unclearTips")}</span>
            </div>
          )}
          {f.c && <div className="callout warn"><span>{t("photo.checkRead")}</span></div>}
          <label className="field" htmlFor="pc">
            {t("photo.fieldComposition")}
            <input id="pc" value={f.c} onChange={(e) => setF({ ...f, c: e.target.value })} placeholder="e.g. Pantoprazole 40 mg" />
          </label>
          <div className="grid two">
            <label className="field" htmlFor="pn">{t("photo.fieldPack")}<input id="pn" type="number" min="1" value={f.n} onChange={(e) => setF({ ...f, n: e.target.value })} /></label>
            <label className="field" htmlFor="pp">{t("photo.fieldPrice")}<input id="pp" type="number" min="0" step="0.01" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /></label>
          </div>
          <div className="row">
            <button className="btn" type="button" onClick={go} disabled={f.c.trim().length < 3} data-testid="photo-continue">{t("photo.continue")}</button>
          </div>
          </>
          )}
          <details>
            <summary>{t("photo.textRead")}</summary>
            <pre className="prompt">{state.raw.trim() || "—"}</pre>
          </details>
        </section>
      )}
    </div>
  );
}
