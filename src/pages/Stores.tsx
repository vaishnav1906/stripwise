import { Clock, ExternalLink, LocateFixed, MapPin, Navigation, Phone } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { LoadFailed } from "../components/LoadFailed";
import { useT } from "../lib/i18n";
import { shards } from "../lib/shards";
import { currentPosition, kendrasForPin, kendrasNear, osmPharmacies } from "../lib/storeData";
import { directionsUrl, mapsSearch, sortByDistance, telUrl, validPin, type LatLng, type NearbyStore, type StoreKind } from "../lib/stores";
import { useAsync } from "../lib/useAsync";
import { useTitle } from "../lib/useTitle";

type Filter = "all" | StoreKind;
const FILTERS: Filter[] = ["all", "janaushadhi", "generic-chain", "retail-chain", "local"];

type Where = { kind: "gps"; at: LatLng } | { kind: "pin"; pin: string };
type Phase =
  | { kind: "idle"; error?: string }
  | { kind: "locating" }
  | { kind: "loading"; where: Where }
  | { kind: "done"; where: Where; kendras: NearbyStore[]; pharmacies: NearbyStore[]; osmError: boolean; /** our own Jan Aushadhi list couldn't be read: not the same as "none here" */ kendraError?: boolean };

function StoreCard({ s, i = 0 }: { s: NearbyStore; i?: number }) {
  const t = useT();
  const tel = telUrl(s.phone);
  return (
    <li className="card store-card" data-testid="store" data-kind={s.kind} data-source={s.source} style={{ "--i": i } as React.CSSProperties}>
      <div className="row between">
        <div>
          <h3 style={{ margin: 0 }}>{s.source === "pmbjk" ? t("store.filter.janaushadhi") + " Kendra" : s.name}</h3>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <span className={`chip kind-${s.kind}`}>{t(`store.filter.${s.kind}`)}</span>
          {s.open24 && <span className="chip ok-chip" data-testid="badge-24"><Clock size={12} aria-hidden="true" /> {t("store.badge24")}</span>}
        </div>
      </div>
      {s.code && <p className="small" style={{ margin: "4px 0" }} data-testid="store-code">{t("store.code", { code: s.code })}</p>}
      {(s.address || s.pincode) && <p className="small muted" style={{ margin: "4px 0" }}>{[s.address, s.pincode].filter(Boolean).join(", ")}</p>}
      {s.distanceKm !== undefined && <p className="small" style={{ margin: "4px 0" }} data-testid="distance">{t("store.kmAway", { km: s.distanceKm.toFixed(1) })}</p>}
      <div className="row" style={{ marginTop: 6 }}>
        {tel && (
          <a className="btn small" href={tel} data-testid="call">
            <Phone size={14} aria-hidden="true" /> {t("store.call")}
          </a>
        )}
        <a className="btn secondary small" href={directionsUrl(s)} target="_blank" rel="noopener noreferrer" data-testid="directions">
          <Navigation size={14} aria-hidden="true" /> {t("store.directions")}
        </a>
      </div>
    </li>
  );
}

export default function Stores() {
  const t = useT();
  useTitle(t("store.title"));
  const [params, setParams] = useSearchParams();
  // The PIN never stays in the address (deep QA, D5): it is kept in this tab's history entry, so Back and reload still
  // show the same stores. A link that has one (?pin=411001) works, and is then tidied.
  const { state } = useLocation();
  const typedPin = params.get("pin") ?? (state as { pin?: string } | null)?.pin ?? null;
  const initial = (params.get("filter") ?? "all") as Filter;
  const [filter, setFilter] = useState<Filter>(FILTERS.includes(initial) ? initial : "all");
  const [only24, setOnly24] = useState(false);
  const [pinText, setPinText] = useState(typedPin ?? "");
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const code = params.get("code")?.replace(/\D/g, "").slice(0, 8) || null;
  const manifest = useAsync(() => shards.manifest().catch(() => null), []);
  const directoryLoaded = (manifest.data?.counts.kendras ?? 0) > 0;
  const kendraFiles = new Set(manifest.data?.kendraFiles ?? []);

  const load = async (where: Where) => {
    setPhase({ kind: "loading", where });
    if (where.kind === "pin") {
      try {
        const available = new Set((await shards.manifest())?.kendraFiles ?? []);
        setPhase({ kind: "done", where, kendras: await kendrasForPin(where.pin, available), pharmacies: [], osmError: false });
      } catch {
        setPhase({ kind: "done", where, kendras: [], pharmacies: [], osmError: false, kendraError: true });
      }
      return;
    }
    const [kendras, osm] = await Promise.all([
      kendrasNear(where.at, kendraFiles).catch(() => [] as NearbyStore[]),
      osmPharmacies(where.at).then((s) => ({ s, error: false }), () => ({ s: [] as NearbyStore[], error: true })),
    ]);
    const near = sortByDistance(kendras, where.at).filter((s) => (s.distanceKm ?? 0) <= 10);
    setPhase({ kind: "done", where, kendras: near, pharmacies: sortByDistance(osm.s, where.at), osmError: osm.error });
  };

  const locateMe = async () => {
    setPhase({ kind: "locating" });
    try {
      await load({ kind: "gps", at: await currentPosition() });
    } catch (e) {
      setPhase({ kind: "idle", error: e instanceof Error && e.message === "denied" ? t("store.denied") : t("store.unavailable") });
    }
  };

  const submitPin = (e: FormEvent) => {
    e.preventDefault();
    const pin = validPin(pinText);
    if (!pin) return setPhase({ kind: "idle", error: t("store.pinInvalid") });
    keepPin(pin);
    void load({ kind: "pin", pin });
  };

  const keepPin = (pin: string | null) => {
    const next = new URLSearchParams(params);
    next.delete("pin");
    setParams(next, { replace: true, state: pin ? { pin } : null });
  };

  // a PIN from a link, Back or a reload is looked up straight away; a malformed one says so
  useEffect(() => {
    const raw = typedPin;
    const pin = validPin(raw ?? "");
    if (params.has("pin")) keepPin(pin);
    if (raw !== null && raw.trim() !== "" && !pin) setPhase({ kind: "idle", error: t("store.pinInvalid") });
    else if (pin && phase.kind === "idle" && !phase.error) void load({ kind: "pin", pin });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const where = phase.kind === "done" || phase.kind === "loading" ? phase.where : null;
  const mapsAt: LatLng | string | null = where ? (where.kind === "gps" ? where.at : where.pin) : null;
  const all = phase.kind === "done" ? [...phase.kendras, ...phase.pharmacies] : [];
  // the official Kendra list has no opening hours, so "Open 24 hours" is only offered for the map's pharmacies
  const hours = phase.kind === "done" && phase.where.kind === "gps";
  const shown = all.filter((s) => (filter === "all" || s.kind === filter) && (!only24 || !hours || s.open24));
  // only Jan Aushadhi stores are held by PIN: an empty list of the others means "not looked up", not "none there"
  const notByPin = phase.kind === "done" && phase.where.kind === "pin" && filter !== "all" && filter !== "janaushadhi";
  const kendrasShown = filter === "all" || filter === "janaushadhi";

  return (
    <div className="stack" data-testid="stores-page">
      <h1>{t("store.title")}</h1>
      <p className="muted">{t("store.lead")}</p>
      {code && (
        <div className="callout" data-testid="ask-code">
          <span><strong>{t("store.askCode", { code })}</strong></span>
        </div>
      )}

      <section className="card stack">
        <div>
          <button className="btn" type="button" onClick={() => void locateMe()} disabled={phase.kind === "locating" || phase.kind === "loading"} data-testid="use-location">
            <LocateFixed size={18} aria-hidden="true" /> {t("store.useLocation")}
          </button>
          <p className="small muted" style={{ margin: "6px 0 0" }} data-testid="location-notice">
            {t("store.locationNote")} <Link to="/privacy#location">{t("nav.privacy")}</Link>
          </p>
        </div>
        <form className="row" onSubmit={submitPin} noValidate>
          <label className="field" htmlFor="pin" style={{ flex: "1 1 200px" }}>
            {t("store.pinLabel")}
            <input id="pin" inputMode="numeric" maxLength={6} autoComplete="postal-code" value={pinText} onChange={(e) => setPinText(e.target.value)} placeholder="411001" data-testid="pin-input" />
          </label>
          <button className="btn secondary" type="submit" style={{ alignSelf: "flex-end" }} data-testid="pin-submit">
            <MapPin size={18} aria-hidden="true" /> {t("store.pinButton")}
          </button>
        </form>
        {phase.kind === "idle" && phase.error && <p role="alert" className="form-error" data-testid="store-error">{phase.error}</p>}
        {(phase.kind === "locating" || phase.kind === "loading") && (
          <p role="status" className="muted">{phase.kind === "locating" ? t("store.locating") : t("store.loading")}</p>
        )}
      </section>

      {phase.kind === "done" && (
        <>
          <div className="row" role="group" aria-label="Filter" data-testid="store-filters">
            {FILTERS.map((f) => (
              <button key={f} type="button" className="chip filter-pill" aria-pressed={filter === f} onClick={() => setFilter(f)} data-filter={f}>
                {t(`store.filter.${f}`)}
              </button>
            ))}
            {hours && (
              <button type="button" className="chip filter-pill" aria-pressed={only24} onClick={() => setOnly24((v) => !v)} data-filter="24">
                <Clock size={12} aria-hidden="true" /> {t("store.only24")}
              </button>
            )}
          </div>
          {!directoryLoaded && kendrasShown && !phase.kendraError && <p className="small muted" data-testid="no-kendra-data">{t("store.noKendraData")}</p>}
          {phase.where.kind === "gps" && directoryLoaded && phase.kendras.length === 0 && kendrasShown && (
            <p className="small" data-testid="gps-kendra-hint">{t("store.gpsKendraHint")}</p>
          )}
          {phase.where.kind === "pin" && <p className="small muted">{t("store.pinArea", { pin: phase.where.pin })}{!notByPin && ` · ${t("store.pinNoOsm")}`}</p>}
          {phase.where.kind === "pin" && directoryLoaded && kendrasShown && !phase.kendraError && (
            <p className="small" data-testid="kendra-count">{t("store.kendraCount", { n: phase.kendras.filter((k) => k.pincode === (phase.where.kind === "pin" ? phase.where.pin : "")).length, near: phase.kendras.filter((k) => k.pincode !== (phase.where.kind === "pin" ? phase.where.pin : "")).length, pin: phase.where.pin, prefix: phase.where.pin.slice(0, 3) })}{shown.length > 60 ? ` ${t("store.first60")}` : ""}</p>
          )}
          {phase.osmError && <p className="small form-error" role="alert">{t("store.osmFailed")}</p>}
          {notByPin ? (
            <p className="callout" role="status" data-testid="no-stores">{t("store.notByPin")}</p>
          ) : phase.kendraError ? (
            <LoadFailed text={t("load.stores")} onRetry={() => void load(phase.where)} testId="stores-failed" />
          ) : shown.length === 0 ? (
            <p className="muted" data-testid="no-stores">{t("store.none")}</p>
          ) : (
            <>
              <h2 className="sr-only">{t("store.listTitle")}</h2>
              <ul className="result-list stagger" data-testid="store-list">
                {shown.slice(0, 60).map((s, i) => <StoreCard key={s.id} s={s} i={i} />)}
              </ul>
            </>
          )}
          {phase.pharmacies.length > 0 && <p className="small muted">{t("store.osmCredit")}</p>}
        </>
      )}

      <section className="row" data-testid="maps-links">
        <a className="btn secondary" href={mapsSearch("Jan Aushadhi Kendra", mapsAt ?? "India")} target="_blank" rel="noopener noreferrer">
          {t("store.mapsKendra")} <ExternalLink size={14} aria-hidden="true" />
        </a>
        <a className="btn secondary" href={mapsSearch("24 hours chemist", mapsAt ?? "India")} target="_blank" rel="noopener noreferrer">
          {t("store.maps247")} <ExternalLink size={14} aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}
