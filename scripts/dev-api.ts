// Runs the lookup function on http://localhost:3001 for development (Vite proxies /api to it).
// Uses your installed Chrome. Set CHROME_PATH if it isn't in the usual place.
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import handler from "../api/lookup";

if (!process.env.CHROME_PATH) {
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  process.env.CHROME_PATH = candidates.find((p) => existsSync(p));
}

const port = Number(process.env.API_PORT ?? 3001);
createServer((req, res) => {
  if ((req.url ?? "").startsWith("/api/lookup")) void handler(req, res);
  else {
    res.statusCode = 404;
    res.end("Not found");
  }
}).listen(port, () => console.log(`lookup API on http://localhost:${port}/api/lookup  (Chrome: ${process.env.CHROME_PATH ?? "serverless build"})`));
