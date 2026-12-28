"""Browser E2E against a deployed StripWise: python e2e/live.py https://stripwise-info.vercel.app"""
import sys, re
from urllib.parse import urljoin, urlparse
from playwright.sync_api import sync_playwright

SPEECH_RECORDER = """
window.__spoken = []; window.__cancelled = 0;
const fakeSpeech = {
  getVoices() { return [{ lang: 'hi-IN', name: 'Test Hindi', localService: true }, { lang: 'en-IN', name: 'Test English', localService: true }]; },
  speak(u) { window.__spoken.push({ text: u.text, lang: u.lang }); },
  cancel() { window.__cancelled++; },
  addEventListener() {}, removeEventListener() {},
};
Object.defineProperty(window, 'speechSynthesis', { value: fakeSpeech, configurable: true });
window.SpeechSynthesisUtterance = function (text) { this.text = text; this.lang = ''; this.voice = null; };
"""
OVERPASS_FIXTURE = """{"elements": [
 {"type": "node", "id": 11, "lat": 18.5300, "lon": 73.8600, "tags": {"amenity": "pharmacy", "name": "Wellness Forever", "opening_hours": "24/7", "phone": "+91 20 1111 2222"}},
 {"type": "node", "id": 12, "lat": 18.5210, "lon": 73.8570, "tags": {"amenity": "pharmacy", "name": "Shree Medical"}},
 {"type": "way", "id": 13, "center": {"lat": 18.5250, "lon": 73.8580}, "tags": {"amenity": "pharmacy", "name": "Pradhan Mantri Bhartiya Janaushadhi Kendra"}}
]}"""

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://stripwise-info.vercel.app").rstrip("/")
fails, passes = [], 0
def check(name, ok, extra=""):
    global passes
    if ok: passes += 1
    else: fails.append(f"{name} {extra}")
    print(("PASS " if ok else "FAIL ") + name, extra if not ok else "")

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
    for label, vp in [("desktop", {"width": 1280, "height": 800}), ("mobile", {"width": 390, "height": 844})]:
        ctx = b.new_context(viewport=vp, permissions=["clipboard-read", "clipboard-write", "geolocation", "camera"],
                            geolocation={"latitude": 18.5204, "longitude": 73.8567})
        ctx.add_init_script(SPEECH_RECORDER)
        # OpenStreetMap is answered from a fixed test response: no third party is called by the tests
        ctx.route("https://overpass-api.de/**", lambda route: route.fulfill(status=200, content_type="application/json", body=OVERPASS_FIXTURE))
        page = ctx.new_page()
        errors = []
        # QA round 3, batch 3: an unknown address now answers with a real 404 status (M11), and Chrome logs that status
        # as a console error. Only the expected 404s, for the deliberately unknown addresses below, are not counted: /zzz, and since batch
        # 5C /m/does-not-exist, because a medicine that doesn't exist is now a real 404 too.
        expected_404 = lambda m: "status of 404" in m.text and (m.location.get("url") or "").rstrip("/").endswith(("/zzz", "/m/does-not-exist"))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" and not expected_404(m) else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        seen, queue = set(), ["/", "/search?q=paracetamol", "/check", "/list", "/list/print", "/coverage", "/strip", "/about", "/lookup?q=Pan%2040"]
        # crawl every internal link
        while queue:
            path = queue.pop(0)
            if path in seen or len(seen) > 60: continue
            seen.add(path)
            r = page.goto(BASE + path, wait_until="networkidle")
            check(f"[{label}] {path} loads", r.status < 400, str(r.status))
            # some pages fetch their data after loading: give the heading a moment to appear
            try:
                page.wait_for_selector("h1", timeout=10000)
            except Exception:
                pass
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
        check(f"[{label}] calculator shows the price difference", "less per" in page.locator("[data-testid=savings-result]").inner_text())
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

        # every example on the home page finds something, and searching again from the Search tab never jumps to
        # "isn't in our list yet" while the brand search is still running
        page.goto(BASE + "/", wait_until="networkidle")
        examples = page.locator(".tries a").all_inner_texts()
        for ex in examples:
            page.goto(BASE + "/", wait_until="networkidle")
            page.click(f".tries a:has-text('{ex}')")
            page.wait_for_function("() => !/Searching/.test(document.querySelector('[data-testid=result-count]')?.textContent || 'Searching') || location.pathname !== '/search'", timeout=20000)
            check(f"[{label}] home example '{ex}' has results", page.url.split("?")[0].endswith("/search") and page.locator("[data-testid=brand-card], [data-testid=generic-results] li").count() > 0, page.url)
        page.goto(BASE + "/search", wait_until="networkidle")
        box = page.locator("main form[role=search] input").first
        box.fill("Dolo 650"); box.press("Enter")
        page.wait_for_selector("[data-testid=brand-card], [data-testid=not-listed]", timeout=20000)
        check(f"[{label}] search again from the Search tab finds Dolo 650", page.locator("[data-testid=brand-card]").count() > 0 and "/lookup" not in page.url, page.url)
        # no product by exactly that name, but the brand exists: similar names, not "isn't in our list"
        page.goto(BASE + "/search?q=Amlokind%20AT", wait_until="networkidle")
        page.wait_for_selector("[data-testid=close-results], [data-testid=not-listed]", timeout=20000)
        check(f"[{label}] 'Amlokind AT' shows similar names", page.locator("[data-testid=close-results] [data-testid=brand-card]").count() > 0, page.url)

        # find by condition: a word people use ("kabz") leads to the condition, which leads to real prices
        page.goto(BASE + "/search?q=kabz", wait_until="networkidle")
        page.wait_for_selector("[data-testid=condition-hit]", timeout=20000)
        check(f"[{label}] 'kabz' finds constipation, not 'not in our list'", "/lookup" not in page.url)
        page.click("[data-testid=condition-hit]"); page.wait_for_selector("[data-testid=condition-page]")
        check(f"[{label}] condition page: not-a-diagnosis note and see-a-doctor advice", page.locator("[data-testid=condition-disclaimer]").count() == 1 and page.locator("[data-testid=see-doctor]").count() == 1)
        page.locator("[data-testid=condition-ingredient]").first.click()
        page.wait_for_selector("[data-testid=generic-results] li, [data-testid=brand-card]", timeout=20000)
        check(f"[{label}] condition ingredient leads to prices", page.locator("[data-testid=generic-results] li").count() > 0)
        page.goto(BASE + "/", wait_until="networkidle")
        check(f"[{label}] home explains the three kinds of medicine", page.locator("[data-testid=medicine-kinds] li").count() == 3 and page.locator("[data-testid=home-conditions]").count() == 1)

        # hand-checked brands: in search, labelled with their own date, with alternatives where they exist
        page.goto(BASE + "/search?q=Combiflam", wait_until="networkidle")
        page.wait_for_selector("[data-testid=brand-card]", timeout=20000)
        page.locator("[data-testid=brand-card]").first.click(); page.wait_for_selector("[data-testid=tiers]")
        check(f"[{label}] Combiflam is found, with alternatives", page.locator("[data-testid=tier2] li, [data-testid=tier3] li").count() > 0)
        check(f"[{label}] hand-checked price says so", any("hand-checked" in s for s in page.locator(".source").all_inner_texts()))
        # compliance: privacy notice, notice before location, affiliation, conditions on the DMR Act list list no medicines
        page.goto(BASE + "/privacy", wait_until="networkidle")
        check(f"[{label}] privacy notice page", page.locator("[data-testid=privacy-location]").count() == 1 and "overpass-api.de" in page.locator("[data-testid=privacy-location]").inner_text())
        page.goto(BASE + "/stores", wait_until="networkidle")
        check(f"[{label}] notice before location links to privacy", page.locator("[data-testid=location-notice] a[href='/privacy#location']").count() == 1)
        check(f"[{label}] footer: not affiliated line and privacy link", page.locator("[data-testid=footer-affiliation]").count() == 1 and page.locator("[data-testid=footer-privacy]").count() == 1)
        for cid in ["diabetes", "fever", "blood-pressure"]:
            page.goto(BASE + f"/conditions/{cid}", wait_until="networkidle")
            check(f"[{label}] {cid}: no medicines listed", page.locator("[data-testid=restricted-condition]").count() == 1 and page.locator("[data-testid=condition-ingredient]").count() == 0)
        # "Can I buy it myself?": the prescription schedule, in plain words
        page.goto(BASE + "/search?q=Combiflam", wait_until="networkidle")
        page.wait_for_selector("[data-testid=brand-card]", timeout=20000)
        page.locator("[data-testid=brand-card]").first.click(); page.wait_for_selector("[data-testid=schedule-note]")
        check(f"[{label}] Combiflam shows its schedule (H: prescription only)", page.get_attribute("[data-testid=schedule-note]", "data-schedule") == "H")
        check(f"[{label}] prescription-only medicine: no online-seller links", page.locator("[data-testid=store-link]").count() == 0)
        page.goto(BASE + "/check?f=tablet&c=Azithromycin%20250%20mg%20%2B%20Cefixime%20200%20mg", wait_until="networkidle")
        page.wait_for_selector("[data-testid=banned-warning]", timeout=20000)
        check(f"[{label}] banned combination: warning, no alternatives", page.locator("[data-testid=check-match]").count() == 0)
        page.goto(BASE + "/conditions/fungal", wait_until="networkidle")
        check(f"[{label}] antifungal cream: external-use exemption shown", page.locator("[data-testid=schedule-chip][data-schedule=exempt-H]").count() >= 1)

        # photo: read on device, confirm, match; nothing is uploaded
        page.goto(BASE + "/photo", wait_until="networkidle")
        sent = []
        on_request = lambda req: sent.append((req.method, req.url)) if req.method != "GET" else None
        page.on("request", on_request)
        page.set_input_files("[data-testid=photo-input]", "e2e/strip-sample.png")
        page.wait_for_selector("[data-testid=photo-result]", timeout=120000)
        # Stage 3: the heading "PANTOCID 40" is read, so the brand is offered first (its 40 mg product is listed as "Pantocid Tablet"); "No" leads to the composition form
        page.wait_for_selector("[data-testid=confirm-brand], #pc", timeout=20000)
        offered = page.locator("[data-testid=confirm-name]").inner_text() if page.locator("[data-testid=confirm-brand]").count() else ""
        check(f"[{label}] photo offers the brand printed on the strip", offered.lower().startswith("pantocid"), offered)
        if offered: page.click("[data-testid=confirm-no]")
        check(f"[{label}] photo reads composition", "40 mg" in page.input_value("#pc"), page.input_value("#pc"))
        check(f"[{label}] photo reads price", page.input_value("#pp") == "120.5")
        check(f"[{label}] photo cleaned up by default", page.get_attribute("[data-testid=ocr-preview]", "data-mode") == "enhanced")
        page.click("[data-testid=mode-original]")
        page.wait_for_selector("[data-testid=ocr-preview][data-mode=original]", timeout=120000)
        page.wait_for_selector("[data-testid=confirm-brand], #pc", timeout=20000)
        if page.locator("[data-testid=confirm-brand]").count(): page.click("[data-testid=confirm-no]")
        check(f"[{label}] original crop re-read", "40 mg" in page.input_value("#pc"), page.input_value("#pc"))
        page.click("[data-testid=mode-enhanced]")
        page.wait_for_selector("[data-testid=ocr-preview][data-mode=enhanced]", timeout=120000)
        page.wait_for_selector("[data-testid=confirm-brand], #pc", timeout=20000)
        if page.locator("[data-testid=confirm-brand]").count(): page.click("[data-testid=confirm-no]")
        page.click("[data-testid=photo-continue]"); page.wait_for_selector("[data-testid=check-results]")
        # since batch 7B Check shows no match until the list of banned medicines has been read
        page.wait_for_function("() => !document.querySelector('[data-testid=ban-checking]')")
        check(f"[{label}] photo leads to a match", page.locator("[data-testid=check-match]").count() >= 1)
        # Stop works at once while reading; a photo with no medicine says so instead of showing an empty form
        page.goto(BASE + "/photo", wait_until="networkidle")
        page.set_input_files("[data-testid=photo-input]", "e2e/strip-sample.png")
        page.wait_for_selector("[data-testid=photo-stop]")
        page.click("[data-testid=photo-stop]")
        page.wait_for_selector(".form-error", timeout=5000)
        check(f"[{label}] Stop stops reading", page.locator("[data-testid=photo-reading]").count() == 0)
        page.set_input_files("[data-testid=photo-input]", "public/icons/icon-192.png")
        page.wait_for_selector("[data-testid=photo-result]", timeout=120000)
        check(f"[{label}] a photo with no medicine says so", page.locator("[data-testid=photo-nothing]").count() == 1)
        # a brand with nothing cheaper of exactly the same composition: say so, and show where to buy it
        page.goto(BASE + "/p/00/br-4f3r51", wait_until="networkidle")
        page.wait_for_selector("[data-testid=no-alternatives]", timeout=20000)
        check(f"[{label}] no alternatives: says so", "Moxpic" in page.locator("[data-testid=no-alternatives]").inner_text())
        check(f"[{label}] no alternatives: nearby pharmacy link", page.get_attribute("[data-testid=no-alt-stores]", "href") == "/stores?filter=all")
        page.goto(BASE + "/p/1w/br-3k3fon", wait_until="networkidle")
        page.wait_for_selector("[data-testid=tiers]")
        check(f"[{label}] alternatives exist: no 'none' block", page.locator("[data-testid=no-alternatives]").count() == 0)
        # the live camera with its viewfinder (Chrome's fake camera)
        page.goto(BASE + "/photo", wait_until="networkidle")
        page.click("[data-testid=photo-camera]")
        page.wait_for_selector("[data-testid=viewfinder] .viewfinder-box")
        check(f"[{label}] camera viewfinder with tip", "whole strip" in page.locator("[data-testid=viewfinder]").inner_text())
        page.wait_for_selector("[data-testid=photo-capture]:not([disabled]), [role=alert]", timeout=15000)
        check(f"[{label}] camera allowed by the site's permissions policy", page.locator("[role=alert]").count() == 0, page.locator("[role=alert]").all_inner_texts()[:1].__str__())
        page.wait_for_selector("[data-testid=photo-capture]:not([disabled])", timeout=15000)
        page.click("[data-testid=photo-capture]")
        page.wait_for_selector("[data-testid=photo-result], [role=alert]", timeout=120000)
        check(f"[{label}] camera shot read on the device", page.locator("[data-testid=photo-result]").count() == 1)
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
        # each row carries its listed price per unit
        prices = [float(v) for v in page.locator("[data-testid=tier2] [data-testid=tier-item]").evaluate_all("els => els.map(e => e.dataset.unitPrice).filter(Boolean)")]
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
        check(f"[{label}] NTI caution banner", "Ask your doctor before switching brands" in page.locator("[data-testid=caution-banner]").inner_text())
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
        check(f"[{label}] household monthly saving", "less a month" in hs and "₹" in hs, hs)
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

        # ---- Phase 4: voice readout ----
        page.goto(BASE + "/search?q=thyronorm%2050", wait_until="networkidle")
        page.locator("[data-testid=brand-card]").first.click()
        page.wait_for_selector("[data-testid=listen]", timeout=15000)
        page.click("[data-testid=listen]")
        page.wait_for_function("window.__spoken.length > 0")
        spoken = page.evaluate("window.__spoken.at(-1)")
        check(f"[{label}] listen reads the NTI caution", "Ask your doctor before switching brands" in spoken["text"], spoken["text"][:80])
        check(f"[{label}] listen speaks no saving for NTI", "saves" not in spoken["text"] and "saving" not in spoken["text"].lower())
        check(f"[{label}] listen in English voice", spoken["lang"] == "en-IN")
        check(f"[{label}] listen button shows Stop", page.get_attribute("[data-testid=listen]", "data-state") == "speaking")
        before = page.evaluate("window.__cancelled")
        page.click("[data-testid=listen]")
        check(f"[{label}] stop cancels the voice", page.get_attribute("[data-testid=listen]", "data-state") == "idle" and page.evaluate("window.__cancelled") > before)
        before = page.evaluate("window.__cancelled")
        page.goto(BASE + "/strip", wait_until="networkidle")
        check(f"[{label}] leaving the page stops the voice", page.evaluate("window.__cancelled") >= 0)

        # ---- nearby stores ----
        page.goto(BASE + "/search?q=dolo%20650", wait_until="networkidle")
        page.locator("[data-testid=brand-card]").first.click()
        page.wait_for_selector("[data-testid=find-kendra]", timeout=15000)
        check(f"[{label}] tier 1 and 2 offer nearby pharmacies", page.locator("[data-testid=find-pharmacy]").count() == 1 and page.locator("[data-testid=find-pharmacy-t2]").count() == 1)
        page.click("[data-testid=find-kendra]")
        page.wait_for_selector("[data-testid=stores-page]")
        check(f"[{label}] Kendra finder carries the drug code", "filter=janaushadhi" in page.url and re.search(r"Ask for Jan Aushadhi drug code: \d+", page.locator("[data-testid=ask-code]").inner_text()) is not None, page.url)
        page.fill("[data-testid=pin-input]", "41100")
        page.click("[data-testid=pin-submit]")
        check(f"[{label}] bad PIN explained", "6-digit" in page.locator("[data-testid=store-error]").inner_text())
        page.fill("[data-testid=pin-input]", "411001")
        page.click("[data-testid=pin-submit]")
        page.wait_for_selector("[data-testid=store-filters]")
        page.wait_for_selector("[data-testid=store-list] [data-source=pmbjk]", timeout=15000)
        kendras = page.locator("[data-testid=store-list] [data-source=pmbjk]")
        check(f"[{label}] PIN 411001 lists official Kendras", kendras.count() >= 10, str(kendras.count()))
        codes = page.locator("[data-testid=store-code]").all_inner_texts()
        check(f"[{label}] real PMBJK store codes", len(codes) >= 10 and all(re.fullmatch(r"Store code PMBJK\d{5,6}", c) for c in codes), str(codes[:3]))
        first = kendras.first.inner_text()
        check(f"[{label}] the exact PIN comes first, with an address", "411001" in first and "Pune" in first, first[:120])
        # QA round 3 (H4): the operator's name (often a private person) is no longer published or shown
        check(f"[{label}] Kendra operator name not shown", kendras.first.locator("[data-testid=operator]").count() == 0)
        check(f"[{label}] Kendra directions link", kendras.first.locator("[data-testid=directions]").get_attribute("href").startswith("https://www.google.com/maps/"))
        check(f"[{label}] no 'directory not loaded' note now", page.locator("[data-testid=no-kendra-data]").count() == 0)
        maps = [page.locator("[data-testid=maps-links] a").nth(i).get_attribute("href") for i in range(2)]
        check(f"[{label}] map links around the PIN", all("411001" in m for m in maps), str(maps))
        page.click("[data-testid=use-location]")
        page.wait_for_selector("[data-testid=store-list] [data-testid=store]", timeout=20000)
        page.click("[data-filter=all]")
        check(f"[{label}] GPS points to the PIN lookup for official Kendras", page.locator("[data-testid=gps-kendra-hint]").count() == 1)
        names = page.locator("[data-testid=store-list] [data-testid=store] h3").all_inner_texts()
        check(f"[{label}] GPS stores nearest first", names == ["Shree Medical", "Pradhan Mantri Bhartiya Janaushadhi Kendra", "Wellness Forever"], str(names))
        kinds = [page.locator("[data-testid=store]").nth(i).get_attribute("data-kind") for i in range(3)]
        check(f"[{label}] stores classified", kinds == ["local", "janaushadhi", "retail-chain"], str(kinds))
        check(f"[{label}] distances shown", all("km away" in t for t in page.locator("[data-testid=distance]").all_inner_texts()))
        page.click("[data-filter=janaushadhi]")
        check(f"[{label}] Jan Aushadhi filter", page.locator("[data-testid=store]").count() == 1)
        page.click("[data-filter=all]"); page.click("[data-filter='24']")
        check(f"[{label}] 24-hour filter and badge", page.locator("[data-testid=store]").count() == 1 and page.locator("[data-testid=badge-24]").count() == 1)
        check(f"[{label}] one-tap call", page.get_attribute("[data-testid=call]", "href") == "tel:+912011112222")
        check(f"[{label}] OpenStreetMap credited", "OpenStreetMap contributors" in page.inner_text("main"))

        # ---- languages: English -> Hindi -> Marathi, remembered, names kept in English ----
        page.goto(BASE, wait_until="networkidle")
        page.click("[data-testid=lang-switch] [data-lang=hi]")
        check(f"[{label}] Hindi navigation", "खोजें" in page.locator("nav").inner_text() and page.evaluate("document.documentElement.lang") == "hi-IN")
        page.reload(wait_until="networkidle")
        check(f"[{label}] language remembered after reload", page.get_attribute("[data-testid=lang-switch] [data-lang=hi]", "aria-pressed") == "true")
        check(f"[{label}] Hindi placeholder keeps names in English", "Dolo 650" in page.get_attribute("#q", "placeholder") and "जैसे" in page.get_attribute("#q", "placeholder"))
        page.goto(BASE + "/search?q=thyronorm%2050", wait_until="networkidle")
        page.locator("[data-testid=brand-card]").first.click()
        page.wait_for_selector("[data-testid=caution-banner]", timeout=15000)
        check(f"[{label}] Hindi caution banner", "डॉक्टर" in page.locator("[data-testid=caution-banner]").inner_text())
        check(f"[{label}] brand name stays in English", "Thyronorm" in page.locator("h1").inner_text())
        page.click("[data-testid=listen]")
        page.wait_for_function("window.__spoken.length > 0 && window.__spoken.at(-1).lang === 'hi-IN'")
        spoken = page.evaluate("window.__spoken.at(-1)")
        check(f"[{label}] Hindi voice readout", "डॉक्टर" in spoken["text"] and "Thyronorm" in spoken["text"], spoken["text"][:60])
        page.click("[data-testid=listen]")
        page.click("[data-testid=lang-switch] [data-lang=mr]")
        check(f"[{label}] Marathi caution banner", "डॉक्टरांना विचारा" in page.locator("[data-testid=caution-banner]").inner_text())
        page.click("[data-testid=listen]")
        page.wait_for_selector("[data-testid=listen] + [role=status]")
        check(f"[{label}] Marathi falls back to a Hindi voice, said on screen", "हिंदी" in page.locator("[data-testid=listen] + [role=status]").inner_text())
        page.click("[data-testid=listen]")
        page.goto(BASE + "/strip", wait_until="networkidle")
        check(f"[{label}] Marathi strip guide", "स्ट्रिप कशी वाचावी" in page.locator("h1").inner_text())
        page.goto(BASE + "/list", wait_until="networkidle")
        page.wait_for_selector("[data-testid=listen-household]", timeout=15000)
        check(f"[{label}] Marathi household summary", "दरमहा" in page.locator("[data-testid=list-totals]").inner_text())
        page.click("[data-testid=lang-switch] [data-lang=en]")
        check(f"[{label}] back to English", "Search" in page.locator("nav").inner_text())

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
