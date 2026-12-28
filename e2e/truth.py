"""Unusually high prices, names in Hindi letters, stores by PIN, paise on per-unit prices (QA batch 7A).
  python e2e/truth.py http://localhost:4173 [screenshot folder]"""
import re, sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
HIGH = [('Fabrimol 500mg Tablet', '/p/8g/br-f61cv4'), ('Opitone 30 Tablet', '/p/1l/br-1q4ywua'), ('Betafoam Tablet', '/p/jn/br-ttn9nj'), ('Nexavar 200mg Tablet', '/p/om/br-1t6cjd5')]
rows = []
def check(name, ok, detail=""):
    rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome"); errors = []
    ctx = b.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page(); pg.set_default_timeout(15000); pg.on("pageerror", lambda e: errors.append(str(e)))
    T = lambda s: re.sub(r"\s+", " ", pg.locator(s).first.inner_text()) if pg.locator(s).count() else ""
    has = lambda s: pg.locator(s).count() > 0
    shot = lambda n: SHOTS and pg.screenshot(path=f"{SHOTS}/7a-{n}.png")

    # ---- unusually high prices
    for name, path in HIGH:
        pg.goto(BASE + path); pg.wait_for_selector("[data-testid=tier-item]")
        check(f"{name}: says its own price is unusually high", "unusually high" in T("[data-testid=own-price-high]"))
        check(f"{name}: no headline, no badge and no saving line", not any(has(f"[data-testid={x}]") for x in ("best-deal", "best-saving", "saving")))
        check(f"{name}: cheaper products are still listed, and the rule is explained", pg.locator("[data-testid=tier-item]").count() >= 3 and "10 times" in T("[data-testid=unusual-high-rule]"))
        shot(name.split()[0].lower())
    name, path = HIGH[0]; _, _, shard, pid = path.split("/")
    pg.goto(BASE + "/p/vd/br-4oid1e"); pg.wait_for_selector("[data-testid=best-deal]")
    check("Dolo 650 keeps its headline", re.match(r"\d\d%$", T("[data-testid=saving-percent]")) and not has("[data-testid=own-price-high]"), T("[data-testid=saving-percent]"))
    # listed on another product's page, it carries the same warning
    pg.goto(BASE + path); pg.wait_for_selector("[data-testid=tier-item] a[href^='/p/']")
    other = pg.locator("[data-testid=tier-item] a[href^='/p/']").first.get_attribute("href")
    pg.goto(BASE + other); pg.wait_for_selector("[data-testid=tier-item]")
    row = pg.locator(f"[data-testid=tier-item][data-id='{pid}']")
    if not row.count(): pg.get_by_role("button", name=re.compile("Show all")).first.click()
    check(f"{name} is marked where another page lists it", row.locator("[data-testid=unusual-high]").count() == 1, other)

    # ---- My list
    pg.evaluate("l => localStorage.setItem('stripwise.list.v1', JSON.stringify(l))", [{"id": pid, "shard": shard, "perDay": 1, "choice": "brand"}])
    pg.goto(BASE + "/list"); pg.wait_for_selector("[data-testid=list-unusual-high]")
    words = T("[data-testid=list-totals]") + T("[data-testid=item-monthly]")
    check("My list: cost only, no saving against an unusually high price", "₹" in words and not re.search(r"less|sav", words), words[:120])
    pg.fill("[data-testid=your-price]", "40"); pg.fill("[data-testid=your-qty]", "10"); pg.wait_for_timeout(400)
    check("My list: with the price the person pays, the comparison is back", "less" in T("[data-testid=item-monthly]") and not has("[data-testid=list-unusual-high]"), T("[data-testid=item-monthly]"))
    pg.evaluate("localStorage.removeItem('stripwise.list.v1')")

    # ---- paise
    pg.goto(BASE + "/p/75/br-1b4ii3e"); pg.wait_for_selector("[data-testid=tier-item]")
    figs = pg.locator(".product-price .figure, .unit-figure").all_inner_texts()
    check("Every per-tablet price shows paise", len(figs) > 5 and all(re.fullmatch(r"₹[\d,]+\.\d\d", f) for f in figs), figs[:4])

    # ---- names in Hindi or Marathi letters
    for q in ("डोलो 650", "पैरासिटामोल", "पॅरासिटामॉल"):
        for route in ("search", "lookup"):
            pg.goto(f"{BASE}/{route}?q={quote(q)}"); pg.wait_for_selector("[data-testid=no-medicine-name]"); pg.wait_for_timeout(500)
            body = T("main")
            check(f"/{route} {q}: asks for English letters, never 'not in our list yet'", "/search?" in pg.url and "English letters" in body and "isn't in our list yet" not in body and not has("[data-testid=not-listed]") and not has("[data-testid=result-count]"))
    shot("hindi")
    check("It offers the photo and the strip", has("[data-testid=no-medicine-name] a[href='/photo']") and has("[data-testid=no-medicine-name] a[href='/check']"))
    pg.goto(f"{BASE}/search?q={quote('बुखार')}"); pg.wait_for_selector("[data-testid=condition-hit]"); check("A problem in Hindi still works", not has("[data-testid=no-medicine-name]"))
    pg.goto(BASE + "/search?q=650"); pg.wait_for_selector("[data-testid=no-medicine-name]"); check("A number alone: says a number names no medicine", "alone doesn't name a medicine" in T("main"))
    pg.goto(BASE + "/search?q=zzqxjkw"); pg.wait_for_selector("[data-testid=not-listed]"); check("A name we looked for and don't have still says so", "/lookup" in pg.url)

    # ---- stores by PIN
    pg.goto(BASE + "/stores"); pg.fill("[data-testid=pin-input]", "411001"); pg.click("[data-testid=pin-submit]"); pg.wait_for_selector("[data-testid=store-list] > *")
    n = pg.locator("[data-testid=store-list] > *").count()
    for f in ("generic-chain", "retail-chain", "local"):
        pg.click(f"[data-filter={f}]"); m = T("[data-testid=no-stores]")
        check(f"Stores by PIN, {f}: says we haven't looked, not that there are none", "only Jan Aushadhi stores by PIN" in m and "No stores found" not in T("main") and has("[data-testid=maps-links] a"))
    shot("stores")
    pg.click("[data-filter=janaushadhi]"); check("Stores by PIN: Jan Aushadhi still lists its stores", pg.locator("[data-testid=store-list] > *").count() == n, n)
    check("No page errors", not errors, errors[:2])

    # ---- Hindi and Marathi screens fit a phone
    for lang in ("hi", "mr"):
        pg.evaluate("l => localStorage.setItem('stripwise.lang', l)", lang)
        for path in (HIGH[0][1], f"/search?q={quote('डोलो 650')}"):
            pg.goto(BASE + path); pg.wait_for_selector("[data-testid=tier-item], [data-testid=no-medicine-name]")
            check(f"{lang} {path[:9]}: translated, no sideways scroll", pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and not re.search(r"unusually high|English letters", T("main")), pg.evaluate("document.documentElement.lang"))
    b.close()
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) else 1)
