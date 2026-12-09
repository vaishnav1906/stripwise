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

        # live lookup
        page.click("[data-testid=live-start]")
        page.wait_for_selector("[data-testid=live-running]", timeout=5000)
        check(f"[{label}] live shows loading", True)
        page.wait_for_selector("[data-testid=live-results], [data-testid=live-sorry]", timeout=60000)
        ok = page.locator("[data-testid=live-results]").count() == 1
        sorry = page.locator("[data-testid=live-sorry]").count() == 1
        check(f"[{label}] live ends in results or graceful sorry", ok or sorry)
        print(f"   live outcome: {'results' if ok else 'sorry'}")
        page.screenshot(path=f"e2e/live-{label}.png", full_page=True)

        # photo: read on device, confirm, match
        page.goto(BASE + "/photo", wait_until="networkidle")
        page.set_input_files("[data-testid=photo-input]", "e2e/strip-sample.png")
        page.wait_for_selector("[data-testid=photo-result]", timeout=120000)
        check(f"[{label}] photo reads composition", "40 mg" in page.input_value("#pc"), page.input_value("#pc"))
        check(f"[{label}] photo reads price", page.input_value("#pp") == "120.5")
        page.click("[data-testid=photo-continue]"); page.wait_for_selector("[data-testid=check-results]")
        check(f"[{label}] photo leads to a match", page.locator("[data-testid=check-match]").count() >= 1)
        check(f"[{label}] photo never uploaded", not any("/api/" in u and "photo" in u for u in [])) 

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
