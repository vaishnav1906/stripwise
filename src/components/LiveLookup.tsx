import { Check, Loader2, Minus, Radar, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "../lib/i18n";
import { streamLookup, type LookupEvent, type LookupMatch, type StepState } from "../lib/lookupClient";
import { LiveResults } from "./LiveResults";

type Step = { id: string; label: string; state: StepState; detail?: string };
type Phase =
  | { kind: "idle"; noteKey?: string }
  | { kind: "running"; steps: Step[] }
  | { kind: "ok"; steps: Step[]; matches: LookupMatch[]; source: string; at: string }
  // messageKey: a message of our own (translated); message: the lookup service's own words
  | { kind: "sorry"; steps: Step[]; message: string; messageKey?: string; status: string };

const MAX_WAIT_MS = 50_000;

function withStep(steps: Step[], e: Extract<LookupEvent, { type: "step" }>): Step[] {
  const next: Step = { id: e.id, label: e.label, state: e.state, detail: e.detail };
  return steps.some((s) => s.id === e.id) ? steps.map((s) => (s.id === e.id ? next : s)) : [...steps, next];
}

function StepIcon({ state }: { state: StepState }) {
  const t = useT();
  if (state === "running") return <Loader2 size={18} className="spin" aria-label={t("live.stepRunning")} />;
  if (state === "done") return <Check size={18} color="var(--ok)" aria-label={t("live.stepDone")} />;
  if (state === "failed") return <X size={18} color="var(--danger)" aria-label={t("live.stepFailed")} />;
  return <Minus size={18} aria-label={t("live.stepSkipped")} />;
}

export function LiveLookup({ query }: { query: string }) {
  const t = useT();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [seconds, setSeconds] = useState(0);
  const abort = useRef<AbortController | null>(null);

  const running = phase.kind === "running";
  useEffect(() => {
    if (!running) return;
    setSeconds(0);
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => () => abort.current?.abort(), []);
  // a different medicine: forget the old answer
  useEffect(() => {
    abort.current?.abort();
    setPhase({ kind: "idle" });
  }, [query]);

  const start = useCallback(async () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const timeout = window.setTimeout(() => controller.abort(new DOMException("too long", "TimeoutError")), MAX_WAIT_MS);
    let steps: Step[] = [];
    setPhase({ kind: "running", steps });
    try {
      for await (const event of streamLookup(query, controller.signal)) {
        if (event.type === "status") continue;
        if (event.type === "step") {
          steps = withStep(steps, event);
          setPhase({ kind: "running", steps });
        } else if (event.status === "ok") {
          setPhase({ kind: "ok", steps, matches: event.matches, source: event.source, at: event.at });
          return;
        } else {
          setPhase({ kind: "sorry", steps, message: event.message, status: event.status });
          return;
        }
      }
      setPhase({ kind: "sorry", steps, status: "error", message: "The lookup ended without an answer.", messageKey: "live.errNoAnswer" });
    } catch (err) {
      if (controller.signal.aborted && !(controller.signal.reason instanceof DOMException && controller.signal.reason.name === "TimeoutError")) {
        setPhase({ kind: "idle", noteKey: "live.cancelled" });
      } else {
        const tooLong = controller.signal.aborted;
        const [message, messageKey] = tooLong
          ? ["That took too long, so I stopped.", "live.errTooLong"]
          : err instanceof Error && /fetch|network/i.test(err.message)
            ? ["I couldn't reach the lookup service.", "live.errNetwork"]
            : ["Something went wrong while looking it up.", "live.errOther"];
        setPhase({ kind: "sorry", steps, status: "error", message, messageKey });
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }, [query]);

  return (
    <section className="card" aria-labelledby="live-title" data-testid="live-lookup">
      <h2 id="live-title" className="row" style={{ gap: 8 }}>
        <Radar size={22} aria-hidden="true" /> {t("live.title")} <span className="chip">{t("live.beta")}</span>
      </h2>

      {phase.kind === "idle" && (
        <>
          <p className="muted small">{t("live.intro")}</p>
          <button className="btn" type="button" onClick={() => void start()} data-testid="live-start">
            {t("live.start", { query })}
          </button>
          {phase.noteKey && <span className="small muted" style={{ marginLeft: 10 }}>{t(phase.noteKey)}</span>}
        </>
      )}

      {phase.kind === "running" && (
        <div role="status" aria-live="polite" data-testid="live-running">
          <p style={{ marginBottom: 4 }}>
            <strong>{t("live.looking", { query })}</strong>
          </p>
          <ul className="progress">
            {phase.steps.length === 0 && (
              <li>
                <Loader2 size={18} className="spin" aria-hidden="true" /> {t("live.starting")}
              </li>
            )}
            {phase.steps.map((s) => (
              <li key={s.id} data-step={s.id} data-state={s.state}>
                <StepIcon state={s.state} />
                <span>
                  {s.label}
                  {s.detail && <span className="muted"> · {s.detail}</span>}
                </span>
              </li>
            ))}
          </ul>
          <div className="skeleton" aria-hidden="true" />
          <div className="row between" style={{ marginTop: 12 }}>
            <span className="small muted">{t("live.seconds", { seconds })}</span>
            <button className="btn secondary small" type="button" onClick={() => abort.current?.abort()} data-testid="live-cancel">
              {t("live.cancel")}
            </button>
          </div>
        </div>
      )}

      {phase.kind === "ok" && (
        <>
          <LiveResults matches={phase.matches} source={phase.source} at={phase.at} />
          <p className="small muted" style={{ marginTop: 12 }}>
            {t("live.wrong")} <button className="btn secondary small" type="button" onClick={() => void start()}>{t("live.again")}</button>
          </p>
        </>
      )}

      {phase.kind === "sorry" && (
        <div role="alert" data-testid="live-sorry">
          <div className="callout warn">
            <span>
              <strong>{t("live.sorryTitle", { query })}</strong> {phase.messageKey ? t(phase.messageKey) : phase.message} {t("live.sorryText")}
            </span>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn secondary small" type="button" onClick={() => void start()} disabled={phase.status === "busy"}>
              {t("search.retry")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
