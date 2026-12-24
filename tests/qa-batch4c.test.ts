// QA batch 4C (verdict after round 3): solid bars, and a proper picture for shared links.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DICTS } from "../src/lib/i18n";

describe("the picture for shared links", () => {
  const html = readFileSync("index.html", "utf8");
  const tag = (name: string) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1];

  it("is a full address to a file that exists, and the size the tags say", () => {
    expect(tag("og:image")).toBe("https://stripwise-info.vercel.app/og-image.png");
    const png = readFileSync("public/og-image.png");
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect([tag("og:image:width"), tag("og:image:height")]).toEqual(["1200", "630"]);
    expect(png.length).toBeLessThan(300_000); // some apps skip bigger pictures
  });

  it("is shown large, and described for screen readers", () => {
    expect(tag("twitter:card")).toBe("summary_large_image");
    expect(tag("og:image:alt")).toMatch(/not medical advice/);
  });
});

describe("header and phone tab bar", () => {
  const css = readFileSync("src/index.css", "utf8");
  it("are solid, so scrolled text never shows through", () => {
    const bars = css.split("\n").filter((l) => /^\s*\.site-header \{ position|^\s*\.nav \{ position: fixed/.test(l));
    expect(bars).toHaveLength(2);
    for (const l of bars) {
      expect(l).toMatch(/background: var\(--(?:bg|surface)\);/);
      expect(l).not.toMatch(/backdrop-filter|transparent|opacity/);
    }
  });
});

describe("the live lookup, which is switched off", () => {
  it("is said to be unavailable on the About page, in all three languages", () => {
    expect(readFileSync("src/pages/About.tsx", "utf8")).toMatch(/live\.data !== true && <p[^>]*data-testid="live-off"/);
    for (const lang of ["en", "hi", "mr"] as const) expect(DICTS[lang]["about.live.off"]).toBeTruthy();
    expect(readFileSync("docs/qa/round2/review-package/language-review-package.csv", "utf8")).toMatch(/,about\.live\.off,.*batch 4C\): new\. AWAITING/);
  });
});
