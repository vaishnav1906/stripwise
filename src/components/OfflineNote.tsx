// While the phone is offline, every page says so: what is shown comes from data saved on this phone, which may be out
// of date, and anything not saved yet can't be loaded (Round 2, Stage 3, F-15).
import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "../lib/i18n";

export function useOnline(): boolean {
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

export function OfflineNote() {
  const t = useT();
  if (useOnline()) return null;
  return (
    <div className="callout info offline-note" role="status" data-testid="offline-note">
      <WifiOff size={18} aria-hidden="true" />
      <span>{t("offline.note")}</span>
    </div>
  );
}
