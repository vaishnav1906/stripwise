import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { LANGS, useT, type Lang } from "../lib/i18n";
import { loadVoices, planVoice, speak, speechSupported, stopSpeaking } from "../lib/speech";

/**
 * "Listen / सुनें / ऐका": reads a short summary aloud in the chosen language, falling back gracefully when the
 * device has no voice for it. `build(lang)` returns the text in a language (English is used for the fallback).
 */
export function ListenButton({ build, testId = "listen" }: { build: (lang: Lang) => string; testId?: string }) {
  const t = useT();
  const [speaking, setSpeaking] = useState(false);
  const [note, setNote] = useState("");

  // leaving the page (or this card) stops the voice
  useEffect(() => () => stopSpeaking(), []);

  if (!speechSupported()) return <p className="small muted">{t("listen.unsupported")}</p>;

  const toggle = async () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const voices = await loadVoices();
    const plan = planVoice(voices, t.lang);
    const language = LANGS.find((l) => l.code === t.lang)!.englishName;
    setNote(plan.note === "english-fallback" ? t("listen.fallback", { language }) : plan.note === "hindi-voice" ? t("listen.fallbackHindi") : "");
    setSpeaking(true);
    speak(build(plan.textLang), plan, { onEnd: () => setSpeaking(false) });
  };

  return (
    <div className="row" style={{ gap: 8 }}>
      <button
        type="button"
        className="btn secondary small listen-btn"
        aria-pressed={speaking}
        onClick={() => void toggle()}
        data-testid={testId}
        data-state={speaking ? "speaking" : "idle"}
      >
        {speaking ? <Square size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
        {speaking ? t("listen.stop") : t("listen.play")}
      </button>
      {note && <span className="small muted" role="status">{note}</span>}
    </div>
  );
}
