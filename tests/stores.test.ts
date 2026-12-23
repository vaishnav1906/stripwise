import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kendrasFromCsv } from "../scripts/ingest/extras";
import { buildKendraShards } from "../scripts/ingest/kendraShards";
import {
  cellOf, cellsAround, classifyStore, directionsUrl, haversineKm, isOpen24, mapsSearch, overpassQuery, overpassRequest,
  parseOverpass, roundPosition, sortByDistance, telUrl, validPin, type NearbyStore,
} from "../src/lib/stores";

describe("distance", () => {
  it("measures great-circle distance in km (Haversine)", () => {
    const pune = { lat: 18.5204, lng: 73.8567 };
    const mumbai = { lat: 19.076, lng: 72.8777 };
    expect(haversineKm(pune, mumbai)).toBeGreaterThan(118);
    expect(haversineKm(pune, mumbai)).toBeLessThan(122);
    expect(haversineKm(pune, pune)).toBe(0);
  });
  it("sorts nearest first, adds distances, and puts stores without a position last", () => {
    const here = { lat: 18.52, lng: 73.85 };
    const s = (id: string, lat?: number, lng?: number): NearbyStore => ({ id, name: id, kind: "local", lat, lng, open24: false, source: "osm" });
    const sorted = sortByDistance([s("far", 18.6, 73.9), s("nopos"), s("near", 18.521, 73.851), s("mid", 18.53, 73.86)], here);
    expect(sorted.map((x) => x.id)).toEqual(["near", "mid", "far", "nopos"]);
    expect(sorted[0].distanceKm).toBeLessThan(0.2);
    expect(sorted[3].distanceKm).toBeUndefined();
  });
});

describe("store kinds from names", () => {
  it.each([
    ["Pradhan Mantri Bhartiya Janaushadhi Kendra", "janaushadhi"],
    ["Jan Aushadhi Medical Store", "janaushadhi"],
    ["PMBJK 12345 Kothrud", "janaushadhi"],
    ["Davaindia Generic Pharmacy", "generic-chain"],
    ["Zeelab Pharmacy", "generic-chain"],
    ["Wellness Forever", "retail-chain"],
    ["Apollo Pharmacy", "retail-chain"],
    ["MedPlus", "retail-chain"],
    ["Noble Plus Chemist", "retail-chain"],
    ["Shree Ganesh Medical", "local"],
  ])("%s -> %s", (name, kind) => {
    expect(classifyStore(name)).toBe(kind);
  });
  it("uses the OSM brand tag too", () => {
    expect(classifyStore("Pharmacy", "Apollo Pharmacy")).toBe("retail-chain");
  });
  it("recognises 24-hour opening", () => {
    expect(isOpen24("24/7")).toBe(true);
    expect(isOpen24("Mo-Su 00:00-24:00")).toBe(true);
    expect(isOpen24("Mo-Sa 09:00-22:00")).toBe(false);
    expect(isOpen24(undefined)).toBe(false);
  });
});

describe("OpenStreetMap (Overpass)", () => {
  it("asks for pharmacy points and buildings within 3 km, with the position rounded to ~1 km", () => {
    const at = roundPosition({ lat: 18.520437, lng: 73.856743 });
    expect(at).toEqual({ lat: 18.52, lng: 73.86 });
    const q = overpassQuery(at);
    expect(q).toContain('node["amenity"="pharmacy"](around:3000,18.52,73.86)');
    expect(q).toContain('way["amenity"="pharmacy"](around:3000,18.52,73.86)');
    expect(q).toContain("out center");
    const req = overpassRequest(at);
    expect(req.url).toBe("https://overpass-api.de/api/interpreter"); // no position in the web address
    expect(req.init.method).toBe("POST");
    expect(String(req.init.body)).toContain(encodeURIComponent(`around:3000,${at.lat},${at.lng}`).replace(/%20/g, "+"));
  });
  it("parses points and buildings, phones, opening hours and kinds; skips elements without a position", () => {
    const json = {
      elements: [
        { type: "node", id: 1, lat: 18.53, lon: 73.85, tags: { amenity: "pharmacy", name: "Wellness Forever", opening_hours: "24/7", phone: "+91 20 1234 5678" } },
        { type: "way", id: 2, center: { lat: 18.52, lon: 73.86 }, tags: { amenity: "pharmacy", name: "Jan Aushadhi Kendra", "addr:street": "FC Road", "addr:postcode": "411004" } },
        { type: "node", id: 3, lat: 18.51, lon: 73.84, tags: { amenity: "pharmacy" } },
        { type: "way", id: 4, tags: { amenity: "pharmacy", name: "No position" } },
      ],
    };
    const stores = parseOverpass(json);
    expect(stores.map((s) => s.id)).toEqual(["osm-node-1", "osm-way-2", "osm-node-3"]);
    expect(stores[0]).toMatchObject({ name: "Wellness Forever", kind: "retail-chain", open24: true, phone: "+912012345678", source: "osm" });
    expect(stores[1]).toMatchObject({ kind: "janaushadhi", lat: 18.52, lng: 73.86, address: "FC Road", pincode: "411004" });
    expect(stores[2]).toMatchObject({ name: "Pharmacy", kind: "local" });
    expect(parseOverpass({})).toEqual([]);
    expect(parseOverpass(null)).toEqual([]);
  });
});

describe("PIN codes, cells and links", () => {
  it("accepts only 6-digit Indian PIN codes", () => {
    expect(validPin("411 001")).toBe("411001");
    expect(validPin("011001")).toBeNull();
    expect(validPin("41100")).toBeNull();
    expect(validPin("41100a")).toBeNull();
  });
  it("looks in the GPS cell and its eight neighbours", () => {
    expect(cellOf({ lat: 18.52, lng: 73.85 })).toBe("37_147");
    expect(cellsAround({ lat: 18.52, lng: 73.85 })).toHaveLength(9);
    expect(cellsAround({ lat: 18.52, lng: 73.85 })).toContain("36_146");
  });
  it("builds map, directions and call links", () => {
    expect(mapsSearch("Jan Aushadhi Kendra", "411001")).toBe("https://www.google.com/maps/search/Jan%20Aushadhi%20Kendra%20near%20411001");
    expect(mapsSearch("24 hours chemist", { lat: 18.52, lng: 73.86 })).toBe("https://www.google.com/maps/search/24%20hours%20chemist/@18.52,73.86,14z");
    expect(directionsUrl({ id: "x", name: "x", kind: "local", lat: 18.5, lng: 73.8, open24: false, source: "osm" })).toBe("https://www.google.com/maps/dir/?api=1&destination=18.5,73.8");
    expect(telUrl("+91 20 1234 5678")).toBe("tel:+912012345678");
    expect(telUrl("12")).toBeNull();
    expect(telUrl(undefined)).toBeNull();
  });
});

describe("Kendra directory files", () => {
  it("files Kendras by 3-digit PIN prefix and by map cell, with code, phone and position", () => {
    const csv = readFileSync("data/fixtures/kendras.csv", "utf8").replace("kendra_code,", "kendra_code,phone,").replace(/^(PMBJK0000\d),/gm, (_m, c) => `${c},${c === "PMBJK00001" ? "020 2553 1234" : ""},`);
    const { kendras } = kendrasFromCsv(csv);
    expect(kendras[0]).toMatchObject({ code: "PMBJK00001", pincode: "411001", phone: "020 2553 1234", lat: 18.52 });
    const files = buildKendraShards(kendras);
    expect([...files.keys()]).toEqual(["geo-37_147.json", "pin-400.json", "pin-411.json"]);
    const pune = JSON.parse(files.get("pin-411.json")!);
    // seven fields: since QA round 3 (H4) the operator's name is not published
    expect(pune.k[0]).toEqual(["PMBJK00001", "Jan Aushadhi Kendra Test 1", "Shop 1 Main Road, Pune", "411001", "020 2553 1234", 18.52, 73.85]);
    expect(buildKendraShards([]).size).toBe(0); // no directory: no files, never invented ones
  });
});
