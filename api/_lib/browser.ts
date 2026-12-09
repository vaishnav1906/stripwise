import chromium from "@sparticuz/chromium";
import puppeteer, { type Browser } from "puppeteer-core";
import { USER_AGENT } from "./robots.js";

/** Starts a headless Chromium: the serverless build on Vercel, or your own Chrome when CHROME_PATH is set. */
export async function launchBrowser(): Promise<Browser> {
  const local = process.env.CHROME_PATH;
  if (local) {
    return puppeteer.launch({ executablePath: local, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  }
  return puppeteer.launch({
    args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
    executablePath: await chromium.executablePath(),
    headless: "shell",
  });
}

/** A page that identifies itself honestly and skips images, fonts and media (we only read text). */
export async function newLeanPage(browser: Browser) {
  const page = await browser.newPage();
  await page.setUserAgent({ userAgent: USER_AGENT });
  await page.setViewport({ width: 1280, height: 900 });
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const type = req.resourceType();
    // (stylesheets stay: some pages only render their results once they are styled)
    if (type === "image" || type === "font" || type === "media") void req.abort();
    else void req.continue();
  });
  return page;
}
