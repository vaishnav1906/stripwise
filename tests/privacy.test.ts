import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { overpassRequest, roundPosition, OVERPASS_ENDPOINT } from "../src/lib/stores";

// The privacy notice (src/pages/Privacy.tsx) makes promises about what the code does. These keep them true.
const notice = readFileSync("src/pages/Privacy.tsx", "utf8");

describe("privacy notice matches the code", () => {
  it("names the only server a location is sent to", () => {
    expect(OVERPASS_ENDPOINT).toBe("https://overpass-api.de/api/interpreter");
    expect(notice).toContain("overpass-api.de");
  });

  it("the location is rounded to about 1 km before it leaves the device, and not put in the web address", () => {
    const p = roundPosition({ lat: 18.520431, lng: 73.856743 });
    expect(p).toEqual({ lat: 18.52, lng: 73.86 }); // 0.01 degree ~ 1.1 km
    const req = overpassRequest(p);
    expect(req.url).not.toMatch(/18\.52|73\.86/);
    expect(req.init.method).toBe("POST");
    expect(notice).toMatch(/rounded to about 1 km/);
  });

  it("results are kept 15 minutes in the tab, as the notice says", () => {
    expect(readFileSync("src/lib/storeData.ts", "utf8")).toMatch(/CACHE_MS = 15 \* 60 \* 1000/);
    expect(notice).toMatch(/15 minutes/);
  });

  it("no analytics or tracking scripts are added to the page", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).not.toMatch(/googletagmanager|google-analytics|gtag\(|plausible|umami|clarity\.ms|facebook\.net/i);
    const pkg = readFileSync("package.json", "utf8");
    expect(pkg).not.toMatch(/@vercel\/analytics|@vercel\/speed-insights|posthog|mixpanel|segment/i);
  });
});
