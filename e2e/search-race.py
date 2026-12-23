"""A slow "no results" answer must never replace a newer search (offline scenario 4, found 23 Dec 2026).
The old search's typo-index file is held back on purpose; a new search starts meanwhile; when the old answer
finally arrives, the page must stay on the new search. Deterministic: no timing luck needed.
python e2e/search-race.py http://localhost:4173"""
import sys, threading, time
from playwright.sync_api import sync_playwright

B = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
fails = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    RUNS = int(sys.argv[2]) if len(sys.argv) > 2 else 8
    cases = [(f"{label} try {i + 1} (+{delay} ms)", vp, delay) for label, vp in [("desktop", {"width": 1280, "height": 800}), ("mobile", {"width": 390, "height": 844})] for i, delay in enumerate([0, 5, 10, 20, 30, 50, 80, 120][:RUNS])]
    for label, vp, delay in cases:
        ctx = b.new_context(viewport=vp, service_workers="block")
        page = ctx.new_page()
        held = []
        state = {"holding": True}
        def hold(route):
            if state["holding"]:
                held.append(route)  # answered later, after the new search has started
            else:
                route.continue_()
        ctx.route("**/data/names/typo-z.json", hold)
        page.goto(B + "/", wait_until="networkidle")
        page.fill("#q", "zzzqx")
        page.keyboard.press("Enter")
        for _ in range(50):
            if held: break
            page.wait_for_timeout(100)
        # the new search is typed while the old one waits; the old answer is released and Enter pressed at once:
        # the old "no results" redirect and the new search then land in the same moment
        page.fill("#q", "metformin 500")
        state["holding"] = False
        release = list(held)
        held.clear()
        for r in release:
            r.continue_()
        page.wait_for_timeout(delay)
        page.keyboard.press("Enter")
        page.wait_for_timeout(5000)  # the old answer (and its near-name budget) has had time to arrive
        url = page.url
        ok = "/search" in url and "metformin" in url
        print(("PASS " if ok else "FAIL ") + f"[{label}] new search kept after a slow old answer: {url.replace(B, '')}")
        if not ok:
            fails.append(label)
        ctx.close()
    b.close()
print(f"{len(cases) - len(fails)}/{len(cases)} passed")
