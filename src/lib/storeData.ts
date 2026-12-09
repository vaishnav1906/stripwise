// Loads nearby stores. Kendras come from our own data files; pharmacies come from OpenStreetMap's free Overpass
// service, asked only when the person taps "Use my current location", with the position rounded to ~1 km.
// Nothing about the person is stored on any server; answers are kept 15 minutes in this tab (sessionStorage).
import { cellFile, cellsAround, overpassRequest, parseOverpass, pinFile, roundPosition, type LatLng, type NearbyStore } from "./stores";

type KendraRow = [string, string, string, string, string, number | null, number | null, string?];

function kendraStores(rows: KendraRow[]): NearbyStore[] {
  return rows.map(([code, name, address, pincode, phone, lat, lng, operator]) => ({
    id: `pmbjk-${code || `${pincode}-${name}`}`,
    name,
    kind: "janaushadhi",
    address,
    pincode,
    ...(phone ? { phone } : {}),
    ...(lat !== null && lng !== null ? { lat, lng } : {}),
    open24: false,
    code: code || undefined,
    ...(operator ? { operator } : {}),
    source: "pmbjk",
  }));
}

async function loadKendraFile(name: string, available: Set<string>): Promise<KendraRow[]> {
  if (!available.has(name)) return []; // not in the directory: don't ask
  const res = await fetch(`/data/kendras/${name}`);
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`kendras ${res.status}`);
  const json = (await res.json()) as { k?: KendraRow[] };
  return Array.isArray(json.k) ? json.k : [];
}

/** Kendras for a PIN code: that PIN first, then the rest of its 3-digit area. */
export async function kendrasForPin(pin: string, available: Set<string>): Promise<NearbyStore[]> {
  const stores = kendraStores(await loadKendraFile(pinFile(pin), available));
  return [...stores.filter((s) => s.pincode === pin), ...stores.filter((s) => s.pincode !== pin)];
}

/** Kendras within `radiusKm` of a position (the cell it is in and the eight around it). */
export async function kendrasNear(p: LatLng, available: Set<string>): Promise<NearbyStore[]> {
  const files = await Promise.all(cellsAround(p).map((c) => loadKendraFile(cellFile(c), available).catch(() => [] as KendraRow[])));
  const seen = new Set<string>();
  return kendraStores(files.flat()).filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}

const CACHE_MS = 15 * 60 * 1000;

/** Pharmacies from OpenStreetMap within 3 km of a (rounded) position, cached for 15 minutes in this tab. */
export async function osmPharmacies(p: LatLng, fetchFn: typeof fetch = fetch): Promise<NearbyStore[]> {
  const at = roundPosition(p);
  const key = `stripwise.osm.${at.lat},${at.lng}`;
  try {
    const hit = JSON.parse(sessionStorage.getItem(key) ?? "null") as { at: number; stores: NearbyStore[] } | null;
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.stores;
  } catch {
    // no cache in private mode: just ask
  }
  const req = overpassRequest(at);
  const res = await fetchFn(req.url, { ...req.init, signal: AbortSignal.timeout?.(25_000) });
  if (!res.ok) throw new Error(`overpass ${res.status}`);
  const stores = parseOverpass(await res.json());
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), stores }));
  } catch {
    // storage full or blocked: fine
  }
  return stores;
}

/** Asks the browser for the position, only when the person tapped the button. */
export function currentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(new Error(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable")),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 5 * 60_000 },
    );
  });
}
