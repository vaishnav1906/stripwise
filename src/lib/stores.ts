// Nearby stores: distances, store kinds, the OpenStreetMap (Overpass) query and its answer, and map links.
// Pure functions only (tested); fetching lives in storeData.ts.

export type LatLng = { lat: number; lng: number };

export type StoreKind = "janaushadhi" | "generic-chain" | "retail-chain" | "local";

export type NearbyStore = {
  id: string;
  name: string;
  kind: StoreKind;
  lat?: number;
  lng?: number;
  address?: string;
  pincode?: string;
  phone?: string;
  openingHours?: string;
  open24: boolean;
  /** PMBJK store code, for Jan Aushadhi Kendras from the official directory */
  code?: string;
  /** Who runs the Kendra, as published by PMBI */
  operator?: string;
  source: "pmbjk" | "osm";
  distanceKm?: number;
};

/** Great-circle distance in km (Haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Adds distances and sorts nearest first; stores without coordinates go last, in their original order. */
export function sortByDistance(stores: NearbyStore[], from: LatLng): NearbyStore[] {
  return stores
    .map((s, i) => ({ s: s.lat !== undefined && s.lng !== undefined ? { ...s, distanceKm: Math.round(haversineKm(from, { lat: s.lat, lng: s.lng }) * 100) / 100 } : s, i }))
    .sort((a, b) => (a.s.distanceKm ?? Infinity) - (b.s.distanceKm ?? Infinity) || a.i - b.i)
    .map((x) => x.s);
}

const JAN_AUSHADHI = /jan\s*-?\s*aushadh|janaushadh|pmbjk|pmbjp|pradhan\s*mantri\s*bhartiya/i;
const GENERIC_CHAINS = /dava\s*india|davaindia|zeelab|stay\s*happi|stayhappi|generic\s*aadhaar|medkart|generico/i;
const RETAIL_CHAINS = /wellness\s*forever|apollo|med\s*plus|medplus|noble\s*plus|frank\s*ross|netmeds|guardian|truemeds|1\s*mg|tata\s*1mg|pharmeasy|sanjivani\s*chemists?|hetero|well\s*care/i;

/** Which kind of store a name is, from the words in it. */
export function classifyStore(name: string, brand = ""): StoreKind {
  const text = `${name} ${brand}`;
  if (JAN_AUSHADHI.test(text)) return "janaushadhi";
  if (GENERIC_CHAINS.test(text)) return "generic-chain";
  if (RETAIL_CHAINS.test(text)) return "retail-chain";
  return "local";
}

/** OSM opening_hours that mean "always open". */
export function isOpen24(openingHours?: string): boolean {
  if (!openingHours) return false;
  const h = openingHours.toLowerCase().replace(/\s+/g, "");
  return h === "24/7" || /mo-su00:00-(24:00|23:59)/.test(h) || /^00:00-(24:00|23:59)$/.test(h);
}

/** Rounds a position to ~1 km (2 decimal places) before it leaves the device. */
export function roundPosition(p: LatLng): LatLng {
  return { lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 };
}

/** The Overpass query: pharmacies (points and buildings) within `radius` metres. */
export function overpassQuery(p: LatLng, radius = 3000): string {
  const at = `${radius},${p.lat},${p.lng}`;
  return `[out:json][timeout:20];(node["amenity"="pharmacy"](around:${at});way["amenity"="pharmacy"](around:${at}););out center tags 80;`;
}

/** The public Overpass API server (it answers questions about OpenStreetMap's map data). */
export const OVERPASS_ENDPOINT = "https://overpass-api.de/api/interpreter";

/**
 * The request for pharmacies near a (rounded) position. Sent as POST, so the position travels in the request body
 * rather than in the web address, where it would end up in ordinary server and proxy logs.
 */
export function overpassRequest(p: LatLng, radius = 3000): { url: string; init: RequestInit } {
  return {
    url: OVERPASS_ENDPOINT,
    init: { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ data: overpassQuery(p, radius) }).toString() },
  };
}

type OsmElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

const cleanPhone = (p?: string) => {
  const first = p?.split(/[;,/]/)[0]?.trim();
  const digits = first?.replace(/[^\d+]/g, "");
  return digits && digits.replace(/\D/g, "").length >= 8 ? digits : undefined;
};

/** Turns an Overpass JSON answer into stores; elements without a position are skipped. */
export function parseOverpass(json: unknown): NearbyStore[] {
  const elements = (json as { elements?: OsmElement[] })?.elements;
  if (!Array.isArray(elements)) return [];
  const out: NearbyStore[] = [];
  for (const e of elements) {
    const lat = e.lat ?? e.center?.lat;
    const lng = e.lon ?? e.center?.lon;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const t = e.tags ?? {};
    const name = (t.name || t["name:en"] || t.brand || "Pharmacy").trim();
    const address = [t["addr:housenumber"], t["addr:street"], t["addr:suburb"], t["addr:city"]].filter(Boolean).join(", ") || undefined;
    out.push({
      id: `osm-${e.type}-${e.id}`,
      name,
      kind: classifyStore(name, t.brand ?? ""),
      lat,
      lng,
      address,
      pincode: t["addr:postcode"],
      phone: cleanPhone(t.phone ?? t["contact:phone"]),
      openingHours: t.opening_hours,
      open24: isOpen24(t.opening_hours),
      source: "osm",
    });
  }
  return out;
}

/** A 6-digit Indian PIN code (first digit 1-9). */
export function validPin(text: string): string | null {
  const pin = text.replace(/\s/g, "");
  return /^[1-9]\d{5}$/.test(pin) ? pin : null;
}

/** Kendra files: by 3-digit PIN prefix, and by half-degree map cell for GPS. */
export const pinFile = (pin: string) => `pin-${pin.slice(0, 3)}.json`;
export function cellOf(p: LatLng): string {
  return `${Math.floor(p.lat * 2)}_${Math.floor(p.lng * 2)}`;
}
/** The cell of a point and its eight neighbours, so a store just over a cell edge is never missed. */
export function cellsAround(p: LatLng): string[] {
  const la = Math.floor(p.lat * 2);
  const ln = Math.floor(p.lng * 2);
  const out: string[] = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) out.push(`${la + dy}_${ln + dx}`);
  return out;
}
export const cellFile = (cell: string) => `geo-${cell}.json`;

/** Map links: around a position, or around a PIN code. */
export function mapsSearch(query: string, where: LatLng | string): string {
  if (typeof where === "string") return `https://www.google.com/maps/search/${encodeURIComponent(`${query} near ${where}`)}`;
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${where.lat},${where.lng},14z`;
}

export function directionsUrl(s: NearbyStore): string {
  if (s.lat !== undefined && s.lng !== undefined) return `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`;
  return `https://www.google.com/maps/search/${encodeURIComponent([s.name, s.address, s.pincode].filter(Boolean).join(", "))}`;
}

export function telUrl(phone?: string): string | null {
  const digits = phone?.replace(/[^\d+]/g, "");
  return digits && digits.replace(/\D/g, "").length >= 8 ? `tel:${digits}` : null;
}
