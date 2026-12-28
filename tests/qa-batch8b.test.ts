// Batch 8B: a wrong "not found" for one of the app's files, given during a deployment, must not stay in the browser.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("browsers ask before reusing the app's files: the header also goes out with a 404", () => {
  const { headers } = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const cache = headers.filter((h) => h.source.startsWith("/assets/")).flatMap((h) => h.headers).find((h) => h.key === "Cache-Control");
  expect(cache?.value).toBe("public, max-age=0, must-revalidate");
});
