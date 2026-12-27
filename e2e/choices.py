"""Private pages, the PIN, and clearer choices, in the real app (QA batch 5B).
  python e2e/choices.py http://localhost:4173 [screenshot folder]"""
import json, re, sys
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
rows = []
def check(name, ok, detail=""):
    rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    pg = ctx.new_page(); pg.set_default_timeout(20000)
    errors, asked = [], []
    pg.on("pageerror", lambda e: errors.append(str(e))); pg.on("request", lambda r: asked.append(r.url))
    T = lambda s: re.sub(r"\s+", " ", pg.locator(s).first.inner_text())
    has = lambda s: pg.locator(s).count() > 0
    shot = lambda n: SHOTS and pg.screenshot(path=f"{SHOTS}/5b-{n}.png", full_page=True)
    listed = "[data-testid=store-list] [data-source=pmbjk]"

    # ---- the PIN
    pg.goto(BASE + "/stores?filter=janaushadhi&code=28"); pg.fill("[data-testid=pin-input]", "411001"); asked.clear(); pg.click("[data-testid=pin-submit]"); pg.wait_for_selector(listed)
    check("PIN typed: stores listed, and the PIN is not in the address", "411001" not in pg.url and "code=28" in pg.url, pg.url)
    check("PIN typed: no request carries the full PIN", not any("411001" in u for u in asked), [u for u in asked if "411001" in u])
    n = pg.locator(listed).count()
    pg.click("nav a[href='/check']"); pg.wait_for_url("**/check"); pg.go_back(); pg.wait_for_selector(listed)
    check("Back shows the same stores again", pg.locator(listed).count() == n and pg.input_value("[data-testid=pin-input]") == "411001", n)
    asked.clear(); pg.reload(); pg.wait_for_selector(listed)
    check("Reload shows them too, and sends no PIN", pg.locator(listed).count() == n and not any("411001" in u for u in asked))
    pg.goto(BASE + "/stores?pin=411001"); pg.wait_for_selector(listed); pg.wait_for_timeout(300)
    check("An old link with a PIN still works, then drops it from the address", pg.url == BASE + "/stores", pg.url)
    pg.goto(BASE + "/stores?pin=41"); pg.wait_for_selector("[data-testid=store-error]")
    check("An old link with a bad PIN still says so", "6-digit" in T("[data-testid=store-error]"))

    # ---- Kendras
    pg.goto(BASE + "/stores?pin=411001"); pg.wait_for_selector(listed)
    text = T("[data-testid=kendra-count]")
    check("Kendras: the order and the missing opening hours are stated", "not by distance" in text and "opening hours" in text, text[:120])
    m = re.search(r"411001: (\d+)\. .*?: (\d+),", text)
    check("Kendras: the numbers match the list", m and int(m[1]) + int(m[2]) == pg.locator(listed).count(), m and m.groups())
    check("Kendras: no 24-hour filter that could never match", not has("[data-filter='24']"))
    shot("stores")
    pg.click("[data-filter=local]")
    check("Another filter: no Kendra count above an empty list", has("[data-testid=no-stores]") and not has("[data-testid=kendra-count]"))

    # ---- My list
    def my_list(items):
        pg.goto(BASE + "/about"); pg.evaluate("l => localStorage.setItem('stripwise.list.v1', JSON.stringify(l))", items)
        pg.goto(BASE + "/list"); pg.wait_for_selector("[data-testid=choice] option[value=generic]:not([disabled])", state="attached")
    my_list([{"id": "br-4oid1e", "shard": "vd", "perDay": 2, "choice": "generic"}])
    opts = pg.locator("[data-testid=choice] option").all_inner_texts()
    ja = [o for o in opts if o.startswith("Jan Aushadhi: ")]
    check("My list: Dolo 650 offers Jan Aushadhi beside the cheaper chain", len(ja) == 1 and "Jan Aushadhi" not in opts[2], opts[2:])
    check("My list: an earlier 'generic' choice still means the cheapest", pg.input_value("[data-testid=choice]") == "generic")
    before = T("[data-testid=item-monthly]"); pg.select_option("[data-testid=choice]", "janaushadhi")
    check("My list: choosing Jan Aushadhi changes the figure", T("[data-testid=item-monthly]") != before and "less" in T("[data-testid=item-monthly]"), T("[data-testid=item-monthly]"))
    dates = T("[data-testid=household-dates]")
    check("My list: the claim names the months of its prices", "Nov 2022" in dates and "Dec 2026" in dates, dates)
    pg.reload(); pg.wait_for_selector("[data-testid=choice] option[value=janaushadhi]", state="attached")
    check("My list: the choice is remembered", pg.input_value("[data-testid=choice]") == "janaushadhi")
    freq = pg.locator("[data-testid=frequency] option").all_inner_texts()
    check("My list: 1 tablet, 2 tablets", freq[1] == "1 tablet a day" and freq[2] == "2 tablets a day", freq)
    check("My list: tablets in that pack", "tablets in that pack" in T("[data-testid=list-item]"))
    shot("list")
    my_list([{"id": "br-4oid1e", "shard": "vd"}])
    check("My list: no dates line when there is no claim", not has("[data-testid=household-dates]"))

    # ---- the comparison
    pg.goto(BASE + "/p/vd/br-4oid1e"); pg.wait_for_selector("[data-testid=tier3] [data-testid=tier-item]")
    prices = [float(x.get_attribute("data-unit-price") or "inf") for x in pg.locator("[data-testid=tier3] [data-testid=tier-item]").all()]
    check("Dolo 650: Jan Aushadhi and chains are in price order", len(prices) > 1 and prices == sorted(prices), prices)
    heads = [re.sub(r"\s+", " ", h) for h in pg.locator(".tier-title").all_inner_texts()]
    check("Section headings start with words, not a number", len(heads) == 3 and not any(re.match(r"\d", h) for h in heads), heads)
    shot("dolo")
    pg.goto(BASE + "/m/ja-28"); pg.wait_for_selector("[data-testid=calculator]")
    check("Medicine page: tablets in your pack", "tablets in your pack" in T("[data-testid=calculator]") and "tablets per day" in T("[data-testid=calculator]"))

    # ---- one brand
    counts = pg.evaluate("fetch('/data/generic-brands.json').then(r => r.json()).then(f => Object.entries(f.c).filter(([, n]) => n === 1).map(([k]) => k))")
    pg.goto(BASE + f"/m/{counts[0]}"); pg.wait_for_selector("main h1"); name = T("main h1")
    pg.goto(BASE + f"/search?q={name}"); card = pg.locator(f"[data-testid=medicine-card][href='/m/{counts[0]}']"); card.wait_for(); pg.wait_for_timeout(1500)
    txt = card.inner_text()
    check("Search: one is '1 branded product', with no 'see all 1'", "1 branded product with" in txt and "see all 1 " not in T("main"), f"{name}: {txt[-60:]!r}")

    # ---- coverage
    pg.goto(BASE + "/coverage"); pg.wait_for_selector("[data-testid=coverage-table]")
    groups = [g.lower() for g in pg.locator("[data-testid=coverage-table] tbody th").all_inner_texts()]
    check("Coverage: no group appears twice", len(groups) == len(set(groups)) and str(len(groups)) in T("main"), len(groups))
    pg.goto(BASE + "/privacy"); pg.wait_for_selector("main h1")
    check("Privacy notice: a PIN is not put in the address", "pin=" not in T("main") and "not put in the page's address" in T("main"))
    for lang, code in (("hi", "PIN के क्रम में"), ("mr", "PIN च्या क्रमाने")):
        pg.evaluate("l => localStorage.setItem('stripwise.lang', l)", lang); pg.goto(BASE + "/stores?pin=411001"); pg.wait_for_selector(listed)
        check(f"Stores: the order is stated in {lang}", code in T("[data-testid=kendra-count]"))
    check("no page errors", not errors, errors[:2])
    b.close()
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) else 1)
