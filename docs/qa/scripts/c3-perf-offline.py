# QA C3/C4: load performance on throttled networks, PWA/offline behaviour, viewport overflow, browser engines.
import sys, json, time
from playwright.sync_api import sync_playwright
Q = sys.argv[1]; B = "https://stripwise-info.vercel.app"; out = {}
PROFILES = {"slow-3g": (400*1024/8, 400*1024/8, 2000), "fast-3g": (1.6*1024*1024/8, 750*1024/8, 560), "4g": (9*1024*1024/8, 9*1024*1024/8, 170)}
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for name, (down, up, lat) in PROFILES.items():
        runs = []
        for i in range(3):
            ctx = b.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page()
            cdp = ctx.new_cdp_session(pg); cdp.send("Network.enable"); cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
            cdp.send("Network.emulateNetworkConditions", {"offline": False, "downloadThroughput": down, "uploadThroughput": up, "latency": lat})
            cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
            t = time.time(); pg.goto(B + "/", wait_until="domcontentloaded"); pg.wait_for_selector("#q", timeout=120000); home = time.time() - t
            t = time.time(); pg.fill("#q", "Dolo 650"); pg.keyboard.press("Enter"); pg.wait_for_selector("[data-testid=brand-card]", timeout=120000); search = time.time() - t
            t = time.time(); pg.locator("[data-testid=brand-card]").first.click(); pg.wait_for_selector("[data-testid=tiers]", timeout=120000); compare = time.time() - t
            tr = pg.evaluate("() => performance.getEntriesByType('resource').reduce((a, r) => a + (r.transferSize || 0), 0)")
            runs.append({"home_s": round(home, 2), "search_s": round(search, 2), "compare_s": round(compare, 2), "bytes": tr}); ctx.close()
        out[name] = runs
    # offline: install SW, then go offline and revisit pages already seen + a new search
    ctx = b.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page()
    pg.goto(B + "/", wait_until="networkidle"); pg.wait_for_timeout(4000)
    sw = pg.evaluate("async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? (r.active ? 'active' : 'installing') : 'none' }")
    pg.goto(B + "/search?q=Dolo%20650", wait_until="networkidle"); pg.locator("[data-testid=brand-card]").first.click(); pg.wait_for_selector("[data-testid=tiers]"); pg.wait_for_timeout(1500)
    ctx.set_offline(True); off = {"service_worker": sw}
    for label, url, sel in [("home", "/", "#q"), ("seen search", "/search?q=Dolo%20650", "[data-testid=brand-card]"), ("unseen search", "/search?q=Telma%2040", "[data-testid=brand-card]"), ("conditions", "/conditions", "[data-testid=condition-card]")]:
        try:
            pg.goto(B + url, wait_until="domcontentloaded", timeout=20000); pg.wait_for_selector(sel, timeout=15000); off[label] = "works"
        except Exception as e:
            txt = ""
            try: txt = pg.locator("body").inner_text()[:140].replace("\n", " ")
            except Exception: pass
            off[label] = f"fails: {txt or str(e)[:80]}"
    out["offline"] = off; ctx.close()
    # overflow at several widths on key pages
    ov = []
    for w in [320, 360, 768, 1280]:
        ctx = b.new_context(viewport={"width": w, "height": 800}); pg = ctx.new_page()
        for path in ["/", "/search?q=Dolo%20650", "/check", "/conditions", "/conditions/acidity", "/photo", "/stores", "/privacy", "/kinds"]:
            pg.goto(B + path, wait_until="networkidle"); d = pg.evaluate("() => document.documentElement.scrollWidth - innerWidth")
            if d > 2: ov.append(f"{w}px {path} +{d}px")
        ctx.close()
    out["overflow"] = ov or "none"
    b.close()
    # other engines
    eng = {}
    for name, launcher in [("firefox", p.firefox), ("webkit", p.webkit)]:
        try:
            bb = launcher.launch(); pg = bb.new_page(viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:100]))
            pg.goto(B + "/search?q=Dolo%20650", wait_until="networkidle"); pg.locator("[data-testid=brand-card]").first.click(); pg.wait_for_selector("[data-testid=tiers]", timeout=30000)
            pg.goto(B + "/conditions/acidity", wait_until="networkidle"); n = pg.locator("[data-testid=condition-ingredient]").count()
            eng[name] = f"search+compare OK, acidity ingredients {n}, page errors {errs}"; bb.close()
        except Exception as e: eng[name] = f"not run: {str(e)[:120]}"
    out["engines"] = eng
json.dump(out, open(f"{Q}/evidence/C3-perf-offline-compat.json", "w"), indent=1)
print(json.dumps(out, indent=1))
