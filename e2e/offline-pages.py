"""Offline pages (QA round 3, batch 3): pages are now fetched when they first open, so the service worker saves every
page's code when the app first loads. After one online visit to the home page, each page must open offline.
Needs the production build: python e2e/offline-pages.py http://localhost:4173"""
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
# each page and something only that page shows
PAGES = [("/check", "#c"), ("/photo", "[data-testid=photo-pick]"), ("/list", "h1"), ("/about", "h1"), ("/privacy", "[data-testid=privacy-page]"),
         ("/coverage", "h1"), ("/strip", "h1"), ("/conditions", "h1"), ("/lookup", "#brand"), ("/stores", "h1"), ("/bogus", "[data-testid=not-found-page]")]
rows = []

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for label, vp in [("desktop", {"width": 1280, "height": 800}), ("mobile", {"width": 390, "height": 844})]:
        ctx = b.new_context(viewport=vp)
        page = ctx.new_page()
        page.goto(BASE + "/", wait_until="networkidle")  # only the home page, online
        page.evaluate("() => navigator.serviceWorker.ready")
        page.reload(wait_until="networkidle")
        ctx.set_offline(True)
        for path, sel in PAGES:
            try:
                page.goto(BASE + path, timeout=10000)
                page.wait_for_selector(sel, timeout=8000)
                ok = page.locator("[data-testid=page-failed]").count() == 0
                rows.append((label, path, ok, "" if ok else "page-failed shown"))
            except Exception as e:
                rows.append((label, path, False, str(e).split("\n")[0][:90]))
        ctx.set_offline(False)
        ctx.close()
    b.close()

for label, path, ok, note in rows:
    print(("PASS " if ok else "FAIL ") + f"[{label}] {path} opens offline" + (f"  ({note})" if note else ""))
good = sum(1 for r in rows if r[2])
print(f"\n{good}/{len(rows)} passed")
sys.exit(0 if good == len(rows) else 1)
