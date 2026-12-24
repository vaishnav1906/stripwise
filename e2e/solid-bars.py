"""Nothing shows through the header or the phone tab bar (QA batch 4C): their pixels stay the same while the page scrolls.
  python e2e/solid-bars.py http://localhost:4173 [screenshot folder]"""
import io, sys
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
rows = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for label, vp in [("desktop", {"width": 1280, "height": 800}), ("mobile", {"width": 390, "height": 844})]:
        for scheme in ["light", "dark"]:
            pg = b.new_context(viewport=vp, color_scheme=scheme, reduced_motion="reduce").new_page()
            pg.goto(BASE + "/about", wait_until="networkidle"); pg.wait_for_timeout(500)
            for name, sel in [("header", ".site-header")] + ([("tab bar", ".nav")] if label == "mobile" else []):
                box = pg.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: 0, y: Math.ceil(r.top), width: innerWidth, height: Math.floor(r.height) - 1 }; }", sel)
                shots = []
                for y in [200, 437, 701, 1130, 1502]:
                    pg.evaluate("(y) => window.scrollTo(0, y)", y); pg.wait_for_timeout(120)
                    shots.append(Image.open(io.BytesIO(pg.screenshot(clip=box))).convert("RGB"))
                diff = max(max(m for _, m in ImageChops.difference(shots[0], s).getextrema()) for s in shots[1:])
                rows.append(diff == 0); print(("PASS " if diff == 0 else "FAIL ") + f"[{label}, {scheme}] {name} is solid  (largest pixel change {diff} of 255)")
            if len(sys.argv) > 2: pg.screenshot(path=f"{sys.argv[2]}/bars-{label}-{scheme}.png")
    b.close()
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) else 1)
