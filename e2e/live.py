"""Browser E2E against a deployed StripWise: python e2e/live.py https://stripwise-weld.vercel.app"""
import sys, re
from urllib.parse import urljoin, urlparse
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://stripwise-weld.vercel.app").rstrip("/")
fails, passes = [], 0
def check(name, ok, extra=""):
    global passes
    if ok: passes += 1
    else: fails.append(f"{name} {extra}")
    print(("PASS " if ok else "FAIL ") + name, extra if not ok else "")

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for label, vp in [("desktop", {"width": 1280, "height": 800}), ("mobile", {"width": 390, "height": 844})]:
        ctx = b.new_context(viewport=vp, permissions=["clipboard-read", "clipboard-write"])
        page = ctx.new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        seen, queue = set(), ["/", "/search?q=paracetamol", "/check", "/list", "/list/print", "/coverage", "/strip", "/about", "/lookup?q=Pan%2040"]
        # crawl every internal link
        while queue:
            path = queue.pop(0)
            if path in seen or len(seen) > 60: continue
            seen.add(path)
            r = page.goto(BASE + path, wait_until="networkidle")
            check(f"[{label}] {path} loads", r.status < 400, str(r.status))
            check(f"[{label}] {path} has h1", page.locator("h1").count() >= 1)
            for a in page.locator("a[href]").evaluate_all("els=>els.map(e=>e.getAttribute('href'))"):
                if a.startswith("/") and not a.startswith("//") and not a.startswith("/api"):
                    queue.append(a)
        # redirects
        for src, dest in [("/how-it-works", "/about"), ("/compare", "/check"), ("/my-medicines", "/list"), ("/data", "/about")]:
            page.goto(BASE + src, wait_until="networkidle")
            check(f"[{label}] redirect {src}", urlparse(page.url).path == dest, page.url)
        first = page.goto(BASE + "/search?q=paracetamol", wait_until="networkidle")
        href = page.locator("[data-testid=medicine-card]").first.get_attribute("href")
        page.goto(BASE + href.replace("/m/", "/medicine/"), wait_until="networkidle")
        check(f"[{label}] /medicine/:id -> /m/:id", "/m/" in page.url, page.url)
        page.goto(BASE + "/m/does-not-exist", wait_until="networkidle")
        check(f"[{label}] unknown medicine 404 page", page.locator("[data-testid=not-found-page]").count() == 1)
        page.goto(BASE + "/zzz", wait_until="networkidle")
        check(f"[{label}] unknown route 404 page", page.locator("[data-testid=not-found-page]").count() == 1)

        # search + detail + calculator + add to list + persistence
        page.goto(BASE, wait_until="networkidle")
        page.fill("#q", "pantoprazole gastro resistant 40"); page.keyboard.press("Enter")
        page.wait_for_selector("[data-testid=medicine-card]")
        page.locator("[data-testid=medicine-card]", has_text="Gastro Resistant Tablets IP 40").first.click()
        page.wait_for_selector("[data-testid=price]")
        check(f"[{label}] detail shows price", "₹" in page.locator("[data-testid=price]").inner_text())
        check(f"[{label}] flags for gastro-resistant", page.locator("[data-flag=delayed]").count() >= 1)
        page.fill("input[id$='-p']", "120"); page.fill("input[id$='-q']", "10"); page.fill("input[id$='-d']", "1")
        check(f"[{label}] calculator shows saving", "Save" in page.locator("[data-testid=savings-result]").inner_text())
        page.click("[data-testid=add-to-list]")
        page.reload(wait_until="networkidle")
        page.goto(BASE + "/list", wait_until="networkidle")
        check(f"[{label}] list persists after reload", page.locator("[data-testid=list-item]").count() == 1)
        check(f"[{label}] list monthly total", page.locator("[data-testid=list-totals]").count() == 1)
        page.click("text=Show my pharmacist")
        page.wait_for_selector("[data-testid=pharmacist-sheet]")
        n = page.locator("[data-testid=pharmacist-sheet] li").count()
        check(f"[{label}] print sheet", n == 1, f"{n} items")

        # check my strip: exact, different strength (not equivalent), no strength
        page.goto(BASE + "/check?c=Pantoprazole+40+mg&f=tablet&n=10&p=120", wait_until="networkidle")
        check(f"[{label}] strip exact match", page.locator("[data-testid=check-match]").count() >= 1)
        page.goto(BASE + "/check?c=Pantoprazole+7+mg&f=tablet", wait_until="networkidle")
        check(f"[{label}] wrong strength is NOT matched", page.locator("[data-testid=check-match]").count() == 0)
        page.goto(BASE + "/check?c=Pantoprazole&f=tablet", wait_until="networkidle")
        check(f"[{label}] no strength warns", "couldn't find a strength" in page.inner_text("main"))

        # ask-AI copy + google chips
        page.goto(BASE + "/lookup?q=Pan%2040", wait_until="networkidle")
        page.click("[data-testid=copy-prompt]")
        clip = page.evaluate("navigator.clipboard.readText()")
        check(f"[{label}] copy puts prompt on clipboard", "Pan 40" in clip and len(clip) > 80, clip[:60])
        for a in page.locator("[data-testid=google-searches] a").all():
            h = a.get_attribute("href")
            check(f"[{label}] google chip safe", h.startswith("https://www.google.com/search?q=") and a.get_attribute("rel") == "noopener noreferrer" and a.get_attribute("target") == "_blank", h)

        # live lookup is switched off in production: no dead "switched off" box is offered
        page.wait_for_timeout(800)
        check(f"[{label}] live box hidden while live lookup is off", page.locator("[data-testid=live-lookup]").count() == 0)
        check(f"[{label}] other ways to check still shown", page.locator("[data-testid=ask-ai]").count() == 1 and page.locator("[data-testid=use-strip]").count() == 1)

        # photo: read on device, confirm, match; nothing is uploaded
        page.goto(BASE + "/photo", wait_until="networkidle")
        sent = []
        on_request = lambda req: sent.append((req.method, req.url)) if req.method != "GET" else None
        page.on("request", on_request)
        page.set_input_files("[data-testid=photo-input]", "e2e/strip-sample.png")
        page.wait_for_selector("[data-testid=photo-result]", timeout=120000)
        check(f"[{label}] photo reads composition", "40 mg" in page.input_value("#pc"), page.input_value("#pc"))
        check(f"[{label}] photo reads price", page.input_value("#pp") == "120.5")
        page.click("[data-testid=photo-continue]"); page.wait_for_selector("[data-testid=check-results]")
        check(f"[{label}] photo leads to a match", page.locator("[data-testid=check-match]").count() >= 1)
        page.remove_listener("request", on_request)
        check(f"[{label}] photo never uploaded", not sent, str(sent[:2]))

        # ---- Phase 3: brand search, 3 tiers, stores, report, card, caution, household ----
        page.goto(BASE, wait_until="networkidle")
        page.fill("#q", "dolo 65")
        page.wait_for_selector("[data-testid=suggestions] li[data-kind=brand]", timeout=10000)
        sugg = page.locator("[data-testid=suggestions] li[data-kind=brand]").all_inner_texts()
        check(f"[{label}] brand autocomplete with pack size", any("Dolo 650 Tablet" in t and "strip of 15" in t for t in sugg), str(sugg[:2]))
        page.locator("[data-testid=suggestions] li[data-kind=brand]", has_text="Dolo 650 Tablet").first.click()
        page.wait_for_selector("[data-testid=tier1]", timeout=15000)
        check(f"[{label}] brand page opens on /p/", "/p/" in page.url, page.url)
        check(f"[{label}] tier 1 shows listed MRP with date", "Listed MRP (as of Nov 2022)" in page.locator("[data-testid=tier1]").inner_text())
        links = page.locator("[data-testid=store-link]")
        hosts = sorted(urlparse(links.nth(i).get_attribute("href")).hostname for i in range(links.count()))
        check(f"[{label}] five store deep-links", hosts == sorted(["www.wellnessforever.com", "pharmeasy.in", "www.1mg.com", "www.apollopharmacy.in", "www.netmeds.com"]), str(hosts))
        check(f"[{label}] store links open safely", all(links.nth(i).get_attribute("rel") == "noopener noreferrer" and links.nth(i).get_attribute("target") == "_blank" for i in range(links.count())))
        check(f"[{label}] no invented store prices", page.locator("[data-testid=store-rows]").inner_text().count("No price known") == 5)
        tier2_text = " ".join(page.locator("[data-testid=tier2] [data-testid=tier-item]").all_inner_texts()).replace(",", "")
        # the listed price per unit ("· ₹0.33 per tablet"), not the "Save ₹1.95 per tablet" amounts
        prices = [float(m) for m in re.findall(r"· ₹([\d.]+) per tablet", tier2_text)]
        check(f"[{label}] tier 2 cheapest per unit first", len(prices) > 5 and prices == sorted(prices), str(prices[:6]))
        check(f"[{label}] best-saving badge shown once", page.locator("[data-testid=best-saving]").count() == 1)
        check(f"[{label}] tier 3 Jan Aushadhi with drug code", page.locator("[data-testid=tier3] [data-testid=drug-code]").count() >= 1)
        all_n = page.locator("[data-testid=tier2] [data-testid=tier-item]").count()
        page.click("[data-testid=filter-established]")
        est_n = page.locator("[data-testid=tier2] [data-testid=tier-item]").count()
        check(f"[{label}] established-pharma filter narrows tier 2", 0 < est_n < all_n and page.get_attribute("[data-testid=filter-established]", "aria-pressed") == "true", f"{all_n}->{est_n}")
        page.click("[data-testid=filter-all]")
        # report a price: refused above 115% of MRP, then saved and shown at once
        page.locator("[data-testid=tier1] [data-testid=report-open]").click()
        page.wait_for_selector("[data-testid=report-dialog]")
        page.locator("[data-testid=report-dialog] input[type=number]").first.fill("999")
        page.click("[data-testid=report-save]")
        check(f"[{label}] report refuses a price far above MRP", "15%" in page.locator("[data-testid=report-error]").inner_text())
        page.locator("[data-testid=report-dialog] input[type=number]").first.fill("25")
        page.click("[data-testid=report-save]")
        page.wait_for_selector("[data-testid=tier1] [data-testid=community-price]", timeout=5000)
        check(f"[{label}] reported price shown on the card", "1.67" in page.locator("[data-testid=tier1] [data-testid=community-price]").inner_text())
        # pharmacist card
        page.click("[data-testid=card-open]")
        page.wait_for_selector("[data-testid=card-preview]", timeout=10000)
        size = page.evaluate("(async () => { const i = document.querySelector('[data-testid=card-preview]'); await i.decode(); return [i.naturalWidth, i.naturalHeight]; })()")
        check(f"[{label}] pharmacist card is 1080x1350", size == [1080, 1350], str(size))
        check(f"[{label}] card download is a PNG", page.get_attribute("[data-testid=card-download]", "download").endswith(".png"))
        page.click("[data-testid=add-to-list]")
        # NTI: caution, no best-saving badge, equivalents still listed
        page.goto(BASE + "/search?q=thyronorm%2050", wait_until="networkidle")
        page.wait_for_selector("[data-testid=brand-card]", timeout=10000)
        page.locator("[data-testid=brand-card]").first.click()
        page.wait_for_selector("[data-testid=tiers]", timeout=15000)
        check(f"[{label}] NTI caution banner", "Consult your doctor before switching brands" in page.locator("[data-testid=caution-banner]").inner_text())
        check(f"[{label}] NTI has no best-saving badge", page.locator("[data-testid=best-saving]").count() == 0)
        check(f"[{label}] NTI equivalents still listed", page.locator("[data-testid=tier2] [data-testid=tier-item]").count() > 0)
        check(f"[{label}] mcg shown as printed", "50 mcg" in page.locator("[data-testid=descriptor]").inner_text())
        # strip check shows every product with the composition
        page.goto(BASE + "/check?c=Paracetamol+650+mg&f=tablet&d=3", wait_until="networkidle")
        page.wait_for_selector("[data-testid=check-tiers]", timeout=15000)
        check(f"[{label}] strip check lists brands with the composition", page.locator("[data-testid=check-tiers] [data-testid=tier-item]").count() > 10)
        # household savings
        page.goto(BASE + "/list", wait_until="networkidle")
        page.wait_for_selector("[data-testid=list-item]", timeout=15000)
        page.wait_for_timeout(800)
        check(f"[{label}] brand saved to My medicines", page.locator("[data-testid=list-item]").count() == 2)
        row = page.locator("[data-testid=list-item]", has_text="Dolo 650")
        row.locator("[data-testid=frequency]").select_option("3")
        row.locator("[data-testid=choice]").select_option("generic")
        page.wait_for_timeout(500)
        hs = page.locator("[data-testid=household-saving]").inner_text()
        check(f"[{label}] household monthly saving", hs.startswith("Save ₹") and "a month" in hs, hs)
        check(f"[{label}] yearly figure shown", "a year" in page.locator("[data-testid=list-totals]").inner_text())
        page.click("[data-testid=list-card-open]")
        page.wait_for_selector("[data-testid=card-preview]", timeout=10000)
        check(f"[{label}] combined list card", page.locator("[data-testid=card-download]").count() == 1)
        page.goto(BASE + "/list/print", wait_until="networkidle")
        page.wait_for_selector("[data-testid=pharmacist-sheet] li", timeout=10000)
        page.wait_for_timeout(500)
        check(f"[{label}] print sheet includes the brand", page.locator("[data-testid=pharmacist-sheet] li").count() == 2)
        page.goto(BASE + "/coverage", wait_until="networkidle")
        cov = page.locator("[data-testid=sources]").inner_text()
        check(f"[{label}] Kaggle dataset credited with licence", "Shudhanshu Singh" in cov and "CC BY-SA 4.0" in cov and "Nov 2022" in cov)
        page.screenshot(path=f"e2e/live-{label}.png", full_page=False)

        # strip flip
        page.goto(BASE + "/strip", wait_until="networkidle")
        page.click("[data-testid=flip-strip]")
        check(f"[{label}] strip flips", page.locator("[data-testid=strip]").get_attribute("data-side") == "back")

        check(f"[{label}] no console errors", not errors, "; ".join(errors[:3]))
        ctx.close()
    b.close()
print(f"\n{passes} passed, {len(fails)} failed")
for f in fails: print("  FAIL:", f)
sys.exit(1 if fails else 0)
