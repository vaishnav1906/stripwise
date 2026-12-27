"""Look-alike names by medicine, report buttons that name their product, the home search box, insulin (QA batch 6B).
  python e2e/clarity.py http://localhost:4173 [screenshot folder]"""
import re, sys
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
INSULIN = [
    ("Wosulin 30/70 Injection", "/p/8o/br-13s3pr9"),
    ("Basalog 100IU/ml Injection", "/p/i2/br-14zx4cs"),
    ("Eglucent Rapid 100IU/ml Solution for Injection", "/p/4x/br-1l0013z"),
]
rows = []
def check(name, ok, detail=""):
    rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    errors = []
    for label, size in (("desktop", (1280, 900)), ("phone", (390, 844))):
        # motion on: the fade was only seen by people who haven't asked for less motion
        ctx = b.new_context(viewport={"width": size[0], "height": size[1]}, reduced_motion="no-preference")
        pg = ctx.new_page(); pg.set_default_timeout(20000); pg.on("pageerror", lambda e: errors.append(str(e)))
        T = lambda s: re.sub(r"\s+", " ", pg.locator(s).first.inner_text())
        n = lambda s: pg.locator(s).count()
        shot = lambda name: SHOTS and pg.screenshot(path=f"{SHOTS}/6b-{name}-{label}.png")

        # ---- the home search box: recorded on every frame from the moment it exists
        pg.add_init_script("""window.__o = []; const f = () => { const e = document.querySelector('.hero .search');
          if (e && window.__o.length < 60) { let o = 1; for (let x = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); window.__o.push([o, Math.round(e.getBoundingClientRect().top)]); }
          requestAnimationFrame(f); }; requestAnimationFrame(f);""")
        pg.goto(BASE + "/"); pg.wait_for_selector(".hero .search"); pg.wait_for_timeout(1500)
        seen = pg.evaluate("window.__o")
        check(f"{label}: home search box is fully visible on its first frame and every one after", len(seen) > 20 and all(o == 1 for o, _ in seen), f"{len(seen)} frames, lowest {min(o for o, _ in seen)}")
        # one step is allowed: on a phone the headline takes a third line when its web font arrives (as before this batch)
        check(f"{label}: nothing slides it into place", pg.evaluate("getComputedStyle(document.querySelector('.hero .search')).animationName") == "none" and len({y for _, y in seen}) <= 2, sorted({y for _, y in seen}))

        # ---- "Did you mean", by medicine
        def search(q, wait): pg.goto(f"{BASE}/search?q={q}"); pg.wait_for_selector(wait)
        search("zantac", "[data-testid=close-results]"); pg.wait_for_timeout(1200)
        blocks = pg.locator("[data-testid=lookalike-medicine]"); heads = [blocks.nth(i).locator("h3").inner_text() for i in range(blocks.count())]
        check(f"{label}: 'zantac': names under their medicine", len(heads) > 1 and len(set(heads)) == len(heads), heads)
        check(f"{label}: and it says how many different medicines they are", f"These are {len(heads)} different medicines" in T("[data-testid=different-medicines]"))
        wrong = []
        for i in range(blocks.count()):
            want = [w.strip().lower() for w in heads[i].split("+")]
            for c in range(blocks.nth(i).locator("[data-testid=brand-card]").count()):
                card = blocks.nth(i).locator("[data-testid=brand-card]").nth(c); card.scroll_into_view_if_needed()
                line = card.locator("[data-testid=brand-composition] span").first
                for _ in range(40):
                    if line.count() and line.inner_text().strip(): break
                    pg.wait_for_timeout(100)
                got = line.inner_text().lower()
                if not all(w in got for w in want) or got.count(" + ") != len(want) - 1: wrong.append((heads[i], got))
        check(f"{label}: every card's own composition matches the heading it is under", not wrong, wrong[:2])
        levels = pg.evaluate("[...document.querySelectorAll('main h1,main h2,main h3,main h4')].map(h => +h.tagName[1])")
        check(f"{label}: headings don't skip a level", all(b_ - a_ <= 1 for a_, b_ in zip(levels, levels[1:])), levels[:8])
        check(f"{label}: nothing wider than the screen", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        pg.evaluate("scrollTo(0,0)"); shot("zantac")
        blocks.first.locator("[data-testid=brand-card]").first.click(); pg.wait_for_selector("[data-testid=product-page]")
        check(f"{label}: a name there opens its own page", "/p/" in pg.url, pg.url.replace(BASE, ""))

        if label == "phone": ctx.close(); continue

        # ---- compositions that can't be read: a plain list, no claim
        # (without the service worker, which would answer from its saved copy)
        block = b.new_context(service_workers="block").new_page(); block.set_default_timeout(20000)
        block.route("**/data/shards/**", lambda r: r.abort())
        block.goto(BASE + "/search?q=zantac"); block.wait_for_selector("[data-testid=close-results] [data-testid=brand-card]")
        check("without the compositions: a plain list that says they can be different medicines", block.locator("[data-testid=lookalike-medicine], [data-testid=different-medicines]").count() == 0 and "can be different medicines" in block.locator("[data-testid=close-results]").inner_text())
        block.close()
        search("dolo", "[data-testid=brand-list]"); check("an exact name has no such warning", n("[data-testid=different-medicines]") == 0)

        # ---- report buttons
        pg.goto(BASE + "/p/vd/br-4oid1e"); pg.wait_for_selector("[data-testid=tier-item]")
        names = pg.evaluate("[...document.querySelectorAll('[data-testid=report-open]')].map(b => b.textContent.replace(/\\s+/g,' ').trim())")
        check("Dolo 650: every report button has its own name", len(names) > 50 and len(set(names)) == len(names), f"{len(names)} buttons, {len(set(names))} names")
        check("Dolo 650: starting with the words on the button", all(x.startswith("Report price paid: ") for x in names) and "Report price paid: Dolo 650 Tablet, Micro Labs Ltd" in names, names[:2])
        first = pg.locator("[data-testid=tier-item]").first; title = first.locator("h3").inner_text().split("\n")[0]
        pg.get_by_role("button", name=re.compile("^Report price paid ?: " + re.escape(title))).first.click(); pg.wait_for_selector("dialog[open]")
        check("and opens the form for that product", title in pg.locator("dialog[open]").inner_text(), title); pg.keyboard.press("Escape")
        shown = first.locator("[data-testid=report-open] .sr-only").bounding_box()
        check("the added name isn't visible", shown is None or shown["width"] <= 1.5, shown)

        # ---- insulin
        search("wosulin 30/70", "[data-testid=brand-card]")
        check("search: insulin has no 'DT' badge", n("[data-release=dispersible]") == 0)
        for name, path in INSULIN:
            pg.goto(BASE + path); pg.wait_for_selector("[data-testid=tiers]")
            check(f"{name}: no 'DT' badge", n("[data-release]") == 0, n("[data-release]"))
            check(f"{name}: ask your doctor before switching brands, for the right reason", "Ask your doctor before switching brands" in T("[data-testid=caution-banner]") and "release type" not in T("[data-testid=caution-banner]"))
            check(f"{name}: no best saving, no online shop links", n("[data-testid=best-saving]") == 0 and n("[data-testid=store-link]") == 0)
        shot("insulin")
        pg.goto(BASE + "/p/00/" + INSULIN[0][1].split("/")[-1]); pg.wait_for_selector("[data-testid=product-page]"); check("an insulin's page opens from an older link", True)
        pg.goto(BASE + "/check?c=Amoxycillin 250 mg Dispersible&f=tablet"); pg.wait_for_selector("[data-testid=tier-item]"); check("a dispersible tablet still has its badge", n("[data-release=dispersible]") > 0)

        # ---- Hindi and Marathi
        for lang, word in (("hi", "अलग-अलग दवाएँ हैं"), ("mr", "वेगवेगळी औषधे आहेत")):
            pg.evaluate("l => localStorage.setItem('stripwise.lang', l)", lang)
            search("zantac", "[data-testid=different-medicines]"); check(f"the warning in {lang}", word in T("[data-testid=different-medicines]"))
        ctx.close()
    check("no page errors", not errors, errors[:2])
    b.close()
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) else 1)
