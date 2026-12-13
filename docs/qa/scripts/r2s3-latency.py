# Stage 3, S3-2: search latency on the frozen perf-queries set (30 common, 30 typo, 20 invalid), every query in a FRESH
# browser (cold: nothing cached; service worker blocked so the throttling applies to every fetch), over an emulated mobile connection (150 ms round trip, 1.6 Mbps down). Timed from
# asking for the page to a settled answer (results, "did you mean", "not in our list" or a message).
# python docs/qa/scripts/r2s3-latency.py <repo> <base url> [label]
import json, sys, time
from urllib.parse import quote
from playwright.sync_api import sync_playwright
ROOT, B = sys.argv[1], sys.argv[2].rstrip("/")
Q = json.load(open(f"{ROOT}/docs/qa/round2/validation-stage3/perf-queries.json", encoding="utf-8"))
JS = """(q) => { if (new URLSearchParams(location.search).get('q') !== q) return null;
  for (const id of ['not-listed','search-offline','no-medicine-name']) if (document.querySelector(`[data-testid=${id}]`)) return id;
  const rc = document.querySelector('[data-testid=result-count]');
  return rc && !rc.innerText.includes('Searching') ? 'result' : null; }"""
def pct(xs, p):
    xs = sorted(xs); k = (len(xs) - 1) * p; f = int(k); c = min(f + 1, len(xs) - 1)
    return xs[f] + (xs[c] - xs[f]) * (k - f)
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    out = {}
    for kind in ["common", "typo", "invalid"]:
        ts = []; files = []
        for q in Q[kind]:
            ctx = b.new_context(service_workers="block"); pg = ctx.new_page()
            n = [0]; pg.on("request", lambda r: n.__setitem__(0, n[0] + 1) if "/data/" in r.url else None)
            cdp = ctx.new_cdp_session(pg); cdp.send("Network.enable")
            cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 150, "downloadThroughput": 200 * 1024, "uploadThroughput": 90 * 1024})
            # the app itself loads first (as a returning visitor would have it), then the search is timed
            pg.goto(B + "/", wait_until="networkidle"); n[0] = 0
            t0 = time.time(); pg.goto(f"{B}/search?q={quote(q)}", wait_until="commit")
            r = None
            while time.time() - t0 < 20 and not r:
                try: r = pg.evaluate(JS, q)
                except Exception: r = None
                if not r: pg.wait_for_timeout(50)
            ts.append(time.time() - t0); files.append(n[0]); ctx.close()
        out[kind] = ts
        print(f"{kind:8} n={len(ts)} p50={pct(ts,.5):.2f}s p95={pct(ts,.95):.2f}s max={max(ts):.2f}s data files p50={pct(files,.5):.0f} max={max(files)}")
    b.close()
