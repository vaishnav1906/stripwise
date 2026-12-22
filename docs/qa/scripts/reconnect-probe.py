"""Does a data request sent the instant the network comes back fail? Each trial: offline -> online -> immediately
fetch a data file never fetched before (so the service worker cannot answer from its cache).
python reconnect_probe.py BASE TRIALS"""
import os, sys, time
from playwright.sync_api import sync_playwright
BASE = sys.argv[1].rstrip("/"); N = int(sys.argv[2])
shards = sorted(os.listdir("public/data/shards"))
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(); page = ctx.new_page()
    page.goto(BASE + "/", wait_until="networkidle")
    page.evaluate("() => navigator.serviceWorker.ready")
    page.reload(wait_until="networkidle")
    assert page.evaluate("() => !!navigator.serviceWorker.controller")
    res = {"ok": 0, "fail": 0, "delays": []}
    for i in range(N):
        f = shards[(i * 7) % len(shards)]
        ctx.set_offline(True); page.wait_for_timeout(50)
        ctx.set_offline(False)
        r = page.evaluate("""async (u) => { const t = performance.now();
            try { const x = await fetch(u, {cache: 'no-store'}); return {ok: x.ok, status: x.status, ms: performance.now() - t}; }
            catch (e) { return {ok: false, err: String(e), ms: performance.now() - t}; } }""", f"/data/shards/{f}?probe={i}")
        if r.get("ok"): res["ok"] += 1
        else:
            res["fail"] += 1
            if res["fail"] <= 3: print("  fail:", f, r)
    print(f"{BASE}: {res['ok']} ok, {res['fail']} failed of {N}")
    b.close()
