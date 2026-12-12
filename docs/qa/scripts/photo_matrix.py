import sys, json, time, glob, os
from playwright.sync_api import sync_playwright
BASE, D = sys.argv[1], sys.argv[2]
only = sys.argv[3] if len(sys.argv) > 3 else ""
out = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for f in sorted(glob.glob(D + "/img/*")):
        name = os.path.basename(f)
        if only and only not in name: continue
        ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        pg = ctx.new_page()
        sent, errors = [], []
        pg.on("request", lambda r: sent.append(r.method + " " + r.url) if r.method != "GET" else None)
        pg.on("console", lambda m: errors.append(m.text[:160]) if m.type == "error" else None)
        pg.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)[:160]))
        r = {"image": name}
        try:
            pg.goto(BASE + "/photo", wait_until="networkidle")
            t0 = time.time()
            pg.set_input_files("[data-testid=photo-input]", f)
            pg.wait_for_selector("[data-testid=photo-result], .form-error", timeout=240000)
            pg.wait_for_timeout(800)
            r["seconds"] = round(time.time() - t0, 1)
            if pg.locator(".form-error").count():
                r["state"] = "error: " + pg.locator(".form-error").inner_text()
            elif pg.locator("[data-testid=confirm-brand]").count():
                r["state"] = "confirm"
                r["brand"] = pg.locator("[data-testid=confirm-name]").inner_text()
                r["ingredients"] = pg.locator("[data-testid=confirm-ingredients]").inner_text().replace("\n", " + ")
                r["badge"] = pg.locator("[data-testid=confirm-brand] .meta").inner_text().split("\n")[0]
                r["paid"] = pg.locator("[data-testid=confirm-paid]").inner_text() if pg.locator("[data-testid=confirm-paid]").count() else ""
                pg.click("[data-testid=confirm-no]")
            else:
                r["state"] = "form"
            if pg.locator("#pc").count():
                r["composition"], r["pack"], r["price"] = pg.input_value("#pc"), pg.input_value("#pn"), pg.input_value("#pp")
                if len(r["composition"]) >= 3:
                    pg.click("[data-testid=photo-continue]"); pg.wait_for_selector("[data-testid=check-results]", timeout=30000)
                    r["check"] = pg.locator("[data-testid=check-results] p").first.inner_text()
                    r["official"] = pg.locator("[data-testid=check-match]").count()
        except Exception as e:
            r["state"] = "CRASH " + str(e).split("\n")[0][:200]
        r["posts"] = sent; r["console_errors"] = [e for e in errors if "/api/" not in e]
        out.append(r); print(json.dumps(r, ensure_ascii=False), flush=True)
        ctx.close()
    b.close()
json.dump(out, open(D + "/matrix.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
