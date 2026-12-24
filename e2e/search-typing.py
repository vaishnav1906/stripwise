"""Typing is never lost while a search is opening (24 Dec 2026; root cause of the intermittent offline scenario 8).
The results page used to bring a NEW search box, so text typed between pressing Enter and the results appearing was
wiped. Here the next search is typed in the same instant the first one is sent, so the gap is hit every time.
  python e2e/search-typing.py http://localhost:4173"""
import sys
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
rows = []
def check(name, ok, note=""):
    rows.append(ok); print(("PASS " if ok else "FAIL ") + name + (f"  ({note})" if note else ""))
# sends `first`, and types `then` before the page has had any chance to draw
TYPE = """([first, then]) => { const set = (v) => { const el = document.querySelector('#q');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  document.querySelector('#q').focus(); set(first); return new Promise((r) => setTimeout(() => { document.querySelector('#q').form.requestSubmit(); if (then !== null) set(then); r(); }, 0)); }"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for label, vp in [("desktop", {"width": 1280, "height": 800}), ("mobile", {"width": 390, "height": 844})]:
        pg = b.new_context(viewport=vp, service_workers="block").new_page()
        ready = lambda q: pg.wait_for_function("(q) => new URLSearchParams(location.search).get('q') === q && document.querySelector('[data-testid=result-count]')?.innerText.includes(q)", arg=q, timeout=10000)
        box = lambda: pg.input_value("#q")
        for first, then in [("telma 40", "dolo 650"), ("pantoprazole", "zzzq"), ("Dolo 650", "telma 40")]:
            pg.goto(BASE + "/search?q=paracetamol", wait_until="networkidle")
            pg.evaluate(TYPE, [first, then]); ready(first); pg.wait_for_timeout(300)
            check(f"[{label}] typing {then!r} while {first!r} opens is kept", box() == then, box())
        pg.keyboard.press("Enter"); pg.wait_for_timeout(100)
        check(f"[{label}] and Enter then searches for it", "telma" in pg.url, pg.url.split("?")[-1])
        # what must stay as it was
        pg.goto(BASE + "/search?q=paracetamol", wait_until="networkidle")
        pg.evaluate(TYPE, ["telma 40", None]); ready("telma 40"); pg.wait_for_timeout(300)
        check(f"[{label}] after a search the box shows it", box() == "telma 40", box())
        check(f"[{label}] and gives up focus, so a phone's keyboard closes", pg.evaluate("() => document.activeElement?.id !== 'q'"))
        check(f"[{label}] no suggestions left open", pg.locator("[role=option]").count() == 0)
        pg.fill("#q", "half typed"); pg.go_back(); ready("paracetamol"); pg.wait_for_timeout(300)
        check(f"[{label}] Back shows that page's own search", box() == "paracetamol", box())
    b.close()
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) else 1)
