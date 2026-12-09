// The live lookup service: reading pages, obeying robots.txt, limits, and the streamed answer.
import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { allow, resetLimits, TtlCache } from "../api/_lib/limits";
import { cleanQuery, looksBlocked, parseComposition, parseSearchCard } from "../api/_lib/parse";
import { clearRobotsCache, isAllowed } from "../api/_lib/robots";
import type { LookupEvent } from "../api/_lib/types";

describe("reading a pharmacy's search cards", () => {
  it("reads brand, pack and the listed price per unit (real text from a result page)", () => {
    expect(parseSearchCard("Add\nRx\n15 Tablet\nStrip\n\nPAN 40 Tablet 15's\n\nAcidity • Heartburn • Acid Reflux\n\nExtra 18% off\n\ncoupons\n\n₹192.50\n\n(₹12.83/unit)")).toEqual({
      name: "PAN 40 Tablet 15's",
      pack: "15 Tablet Strip",
      listedPrice: 192.5,
      listedPerUnit: 12.83,
      mrp: undefined,
    });
  });

  it("reads the MRP and the discounted price when both are shown", () => {
    expect(
      parseSearchCard("Buy 3, +4% OFF\nAdd\nRx\n10 Tablet\nStrip\n\nNicopenta 40 Tablet 10's\n\nAcidity\n\nExtra 15% off\n\ncoupons\n\nMRP ₹156.50\n\n46% off\n\n₹84.50\n\n(₹8.44/unit)"),
    ).toMatchObject({ name: "Nicopenta 40 Tablet 10's", listedPrice: 84.5, listedPerUnit: 8.44, mrp: 156.5 });
  });

  it("handles thousands separators and gives up cleanly on text that isn't a medicine card", () => {
    expect(parseSearchCard("Add Rx 1 Bottle Strip Some Syrup 100 ml's ₹1,299.50 (₹12.99/unit)")).toMatchObject({ listedPrice: 1299.5 });
    expect(parseSearchCard("Free delivery on orders above ₹499")).toBeNull();
    expect(parseSearchCard("")).toBeNull();
  });
});

describe("reading a product page", () => {
  it("finds the composition", () => {
    expect(parseComposition("PAN 40 Tablet 15's\n\nComposition\n\nPANTOPRAZOLE-40MG\n\nManufacturer/Marketer\n\nALKEM LABORATORIES LTD")).toBe("PANTOPRAZOLE-40MG");
    expect(parseComposition("Salt Composition: Paracetamol (500mg)\nMore")).toBe("Paracetamol (500mg)");
  });
  it("returns nothing when there is none, or when the next heading follows straight away", () => {
    expect(parseComposition("no such section here")).toBeNull();
    expect(parseComposition("Composition\nManufacturer/Marketer\nX")).toBeNull();
  });
});

describe("noticing a block", () => {
  it("stops on refusal codes and 'are you a robot' pages", () => {
    expect(looksBlocked(403, "", "")).toBe(true);
    expect(looksBlocked(429, "", "")).toBe(true);
    expect(looksBlocked(200, "Access Denied", "")).toBe(true);
    expect(looksBlocked(200, "", "Please complete the CAPTCHA to continue")).toBe(true);
    expect(looksBlocked(200, "", "We detected unusual traffic from your network")).toBe(true);
  });
  it("does not mistake an ordinary page for a block", () => {
    expect(looksBlocked(200, "Buy PAN 40 online", "Delivery Address | Search Medicines | Extra 15% Off")).toBe(false);
    expect(looksBlocked(null, "", "")).toBe(false);
  });
});

describe("the question that is allowed through", () => {
  it("accepts medicine-like names", () => {
    expect(cleanQuery("Pan 40")).toBe("Pan 40");
    expect(cleanQuery("  Dolo   650  ")).toBe("Dolo 650");
    expect(cleanQuery("Augmentin 625 Duo")).toBe("Augmentin 625 Duo");
    expect(cleanQuery("B-Complex + C")).toBe("B-Complex + C");
  });
  it("rejects everything else", () => {
    for (const bad of ["", "a", "x".repeat(61), "<script>alert(1)</script>", "pan; rm -rf /", "../../etc/passwd", "pan\u0000", null, undefined, 42, {}]) {
      expect(cleanQuery(bad as unknown), String(bad)).toBeNull();
    }
  });
});

describe("robots.txt", () => {
  const fake = (status: number, body = "") => async () => ({ status, text: async () => body });
  beforeEach(() => clearRobotsCache());

  it("obeys a Disallow, and allows what isn't disallowed", async () => {
    const f = fake(200, "User-agent: *\nDisallow: /search\nAllow: /\n");
    expect(await isAllowed("https://shop.test/search?q=a", f)).toBe(false);
    expect(await isAllowed("https://shop.test/medicine/pan", f)).toBe(true);
  });

  it("obeys rules written for our bot by name", async () => {
    const f = fake(200, "User-agent: StripWiseBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n");
    expect(await isAllowed("https://named.test/anything", f)).toBe(false);
  });

  it("treats a missing robots.txt as 'no rules'", async () => {
    expect(await isAllowed("https://norules.test/x", fake(404))).toBe(true);
  });

  it("stays away when the robots.txt can't be read", async () => {
    expect(await isAllowed("https://broken.test/x", fake(503))).toBe(false);
    expect(await isAllowed("https://down.test/x", async () => {
      throw new Error("network down");
    })).toBe(false);
  });

  it("remembers a site's rules for a while instead of asking every time", async () => {
    const f = vi.fn(fake(200, "User-agent: *\nAllow: /\n"));
    await isAllowed("https://cache.test/a", f);
    await isAllowed("https://cache.test/b", f);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("limits and cache", () => {
  beforeEach(() => resetLimits());

  it("lets a visitor look up a few medicines a minute, then asks them to wait", () => {
    const t = 1_000_000;
    for (let i = 0; i < 6; i++) expect(allow("1.2.3.4", 6, 60_000, t + i)).toBe(true);
    expect(allow("1.2.3.4", 6, 60_000, t + 10)).toBe(false);
    expect(allow("5.6.7.8", 6, 60_000, t + 10)).toBe(true);
    expect(allow("1.2.3.4", 6, 60_000, t + 61_000)).toBe(true);
  });

  it("keeps an answer for a while, then forgets it", () => {
    const c = new TtlCache<string>(1000, 2);
    c.set("a", "A", 0);
    expect(c.get("a", 500)).toBe("A");
    expect(c.get("a", 1500)).toBeUndefined();
    c.set("x", "1", 0);
    c.set("y", "2", 0);
    c.set("z", "3", 0);
    expect(c.get("x", 1)).toBeUndefined(); // the oldest made room
    expect(c.get("z", 1)).toBe("3");
  });
});

// ---- the whole handler, with a pretend pharmacy ----
const lookupMock = vi.fn();
vi.mock("../api/_lib/sources/apollo", () => ({ apollo: { id: "apollo", name: "Apollo Pharmacy", lookup: (...args: unknown[]) => lookupMock(...args) } }));
vi.mock("../api/_lib/browser", () => ({ launchBrowser: vi.fn(async () => ({ close: async () => undefined })) }));

type FakeRes = EventEmitter & { statusCode: number; headers: Record<string, string>; body: string; writableEnded: boolean; setHeader(k: string, v: string): void; write(s: string): void; end(): void };

function fakeRes(): FakeRes {
  const res = new EventEmitter() as FakeRes;
  res.statusCode = 200;
  res.headers = {};
  res.body = "";
  res.writableEnded = false;
  res.setHeader = (k, v) => {
    res.headers[k.toLowerCase()] = v;
  };
  res.write = (s) => {
    res.body += s;
  };
  res.end = () => {
    res.writableEnded = true;
    res.emit("close");
  };
  return res;
}

async function call(path: string, opts: { method?: string; ip?: string } = {}) {
  const { default: handler } = await import("../api/lookup");
  const req = { method: opts.method ?? "GET", url: path, headers: { "x-forwarded-for": opts.ip ?? "9.9.9.9" }, socket: { remoteAddress: "127.0.0.1" } };
  const res = fakeRes();
  await handler(req as never, res as never);
  const events = res.body.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as LookupEvent);
  return { res, events, last: events.at(-1) };
}

describe("the lookup endpoint", () => {
  beforeEach(() => {
    lookupMock.mockReset();
    resetLimits();
    delete process.env.LOOKUP_DISABLED;
    process.env.LOOKUP_SOURCES = "apollo"; // the mocked source
    process.env.ENABLE_LIVE_SCRAPER = "true";
  });

  it("streams steps and then the answer", async () => {
    lookupMock.mockImplementation(async (_q: string, ctx: { emit: (e: LookupEvent) => void }) => {
      ctx.emit({ type: "step", id: "search", label: "Searching", state: "done" });
      return { status: "ok", matches: [{ brand: "PAN 40 Tablet 15's", composition: "PANTOPRAZOLE-40MG", source: "Apollo Pharmacy", url: "https://x.test/p" }] };
    });
    const { res, events, last } = await call("/api/lookup?q=Pan%2040&x=1", { ip: "1.1.1.1" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("application/x-ndjson");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(events[0]).toMatchObject({ type: "step", id: "search" });
    expect(last).toMatchObject({ type: "result", status: "ok", source: "Apollo Pharmacy" });
    expect(lookupMock.mock.calls[0][0]).toBe("Pan 40");
  });

  it("answers a repeat question from memory without asking the pharmacy again", async () => {
    lookupMock.mockResolvedValue({ status: "ok", matches: [{ brand: "Dolo 650", source: "Apollo Pharmacy", url: "https://x.test/d" }] });
    await call("/api/lookup?q=Dolo%20650", { ip: "2.2.2.2" });
    const again = await call("/api/lookup?q=dolo%20650", { ip: "2.2.2.2" });
    expect(lookupMock).toHaveBeenCalledTimes(1);
    expect(again.events[0]).toMatchObject({ type: "step", id: "saved" });
    expect(again.last).toMatchObject({ status: "ok" });
  });

  it("passes on a block as a block, never as 'not found'", async () => {
    lookupMock.mockResolvedValue({ status: "blocked", message: "Apollo Pharmacy doesn't allow automated visitors here, so I stopped." });
    const { last } = await call("/api/lookup?q=Crocin", { ip: "3.3.3.3" });
    expect(last).toEqual({ type: "result", status: "blocked", message: "Apollo Pharmacy doesn't allow automated visitors here, so I stopped." });
  });

  it("turns a crash into a calm error", async () => {
    lookupMock.mockRejectedValue(new Error("boom"));
    const { last } = await call("/api/lookup?q=Zinc", { ip: "4.4.4.4" });
    expect(last).toMatchObject({ type: "result", status: "error", message: "Something went wrong while looking it up." });
  });

  it("rejects a bad question and a wrong method without starting a browser", async () => {
    const bad = await call("/api/lookup?q=%3Cscript%3E", { ip: "5.5.5.5" });
    expect(bad.res.statusCode).toBe(400);
    expect(bad.last).toMatchObject({ status: "error" });
    const missing = await call("/api/lookup", { ip: "5.5.5.5" });
    expect(missing.res.statusCode).toBe(400);
    const post = await call("/api/lookup?q=Pan", { method: "POST", ip: "5.5.5.5" });
    expect(post.res.statusCode).toBe(405);
    expect(lookupMock).not.toHaveBeenCalled();
  });

  it("is OFF unless ENABLE_LIVE_SCRAPER is exactly 'true', and never starts a browser then", async () => {
    for (const value of [undefined, "false", "1", "TRUE", "yes"]) {
      if (value === undefined) delete process.env.ENABLE_LIVE_SCRAPER;
      else process.env.ENABLE_LIVE_SCRAPER = value;
      const { last, res } = await call("/api/lookup?q=Pan", { ip: `9.9.9.${value?.length ?? 0}` });
      expect(res.statusCode).toBe(200);
      expect(last).toMatchObject({ type: "result", status: "disabled" });
    }
    expect(lookupMock).not.toHaveBeenCalled();
    const { liveScraperEnabled } = await import("../api/lookup");
    expect(liveScraperEnabled({ ENABLE_LIVE_SCRAPER: "true" } as never)).toBe(true);
    expect(liveScraperEnabled({ ENABLE_LIVE_SCRAPER: "true", LOOKUP_DISABLED: "1" } as never)).toBe(false);
    expect(liveScraperEnabled({} as never)).toBe(false);
  });

  it("can be switched off", async () => {
    process.env.LOOKUP_DISABLED = "1";
    const { last } = await call("/api/lookup?q=Pan", { ip: "6.6.6.6" });
    expect(last).toMatchObject({ status: "disabled" });
    expect(lookupMock).not.toHaveBeenCalled();
  });

  it("slows down a visitor who asks too often", async () => {
    lookupMock.mockResolvedValue({ status: "not_found", message: "none" });
    for (let i = 0; i < 6; i++) await call(`/api/lookup?q=Medicine${i}x`, { ip: "7.7.7.7" });
    const seventh = await call("/api/lookup?q=Another", { ip: "7.7.7.7" });
    expect(seventh.res.statusCode).toBe(429);
    expect(seventh.res.headers["retry-after"]).toBe("60");
    expect(seventh.last).toMatchObject({ status: "busy" });
  });
});

import { parseMedplusProduct } from "../api/_lib/parse";
import { medplusSearchUrl } from "../api/_lib/sources/medplus";
describe("medplus", () => {
  it("builds the search address", () => {
    expect(medplusSearchUrl("dolo 650")).toBe("https://www.medplusmart.com/searchAll/QTo6ZG9sbyA2NTA=");
  });
  it("reads a product page", () => {
    const text = "DOLO 650MG TAB\nRxPrescription Required\n\nComposition\n\nParacetamol 650 MG\n\nTherapeutic Class\n\nNon-Opioid\n\n15 Units/pack\n\nMRP32.28\nInclusive of all Taxes";
    expect(parseMedplusProduct(text)).toEqual({ composition: "Paracetamol 650 MG", pack: "15 units/pack", packQty: 15, mrp: 32.28 });
  });
});
