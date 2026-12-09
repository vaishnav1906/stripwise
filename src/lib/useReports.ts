import { useEffect, useState } from "react";
import { LocalPriceReportStore, type CommunityPriceReport } from "./priceReports";

let store: LocalPriceReportStore | null = null;
/** The device's price-report store (created on first use, so tests and old browsers without storage don't break). */
export function priceStore(): LocalPriceReportStore {
  store ??= new LocalPriceReportStore();
  return store;
}

/** Every report on this device, refreshed whenever one is added or removed. */
export function useReports(): CommunityPriceReport[] {
  const [reports, setReports] = useState<CommunityPriceReport[]>([]);
  useEffect(() => {
    let live = true;
    const load = () => void priceStore().all().then((r) => live && setReports(r)).catch(() => undefined);
    load();
    window.addEventListener("stripwise-prices", load);
    window.addEventListener("storage", load);
    return () => {
      live = false;
      window.removeEventListener("stripwise-prices", load);
      window.removeEventListener("storage", load);
    };
  }, []);
  return reports;
}
