"""Saridon's note, products on hold, groups on the prescription schedules, shop links, moved links (QA batch 6A).
  python e2e/safety.py http://localhost:4173 [screenshot folder]"""
import json, re, sys
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
# name, page, group it appears to belong to, schedule shown, online shop links expected
REVIEW = ["/p/2r/br-m83pke", "/p/6h/br-6t5uqv", "/p/b1/br-393zf8", "/p/e6/br-w2hzh5", "/p/jq/br-g7iicb", "/p/lh/br-clghif", "/m/ja-595", "/m/ja-1637", "/p/ql/br-18s2w0t", "/p/ti/br-q7h6l8", "/p/x9/br-m0y4eu"]
MEDS = [
    ("Warf 1 (warfarin)", "/p/1p/br-zz9kqc", None, "none", 0),
    ("Morcontin 10 (morphine)", "/p/kh/br-1y8qjbh", "narcotic", "none", 0),
    ("Susten 200 (progesterone)", "/p/3i/br-o286lv", "hormone", "none", 0),
    ("Eptoin 50 (phenytoin)", "/p/1x/br-1avjq6r", "hydantoin", "none", 0),
    ("Phenergan 25 (promethazine)", "/p/2f/br-padrqh", None, "G", 1),
    ("Dolo 650 (paracetamol)", "/p/vd/br-4oid1e", None, "none", 1),
]
OLD = ("rj", "br-1is5k7a", "Alkasol Oral Solution Sugar Free")  # in shard "ue" since the rebuild of 27 Dec 2026
rows = []
def check(name, ok, detail=""):
    rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    pg = ctx.new_page(); pg.set_default_timeout(20000)
    errors = []; pg.on("pageerror", lambda e: errors.append(str(e)))
    n = lambda s: pg.locator(s).count()
    T = lambda s: re.sub(r"\s+", " ", pg.locator(s).first.inner_text())
    shot = lambda name: SHOTS and pg.screenshot(path=f"{SHOTS}/6a-{name}.png", full_page=False)
    def go(path, wait): pg.goto(BASE + path); pg.wait_for_selector(wait)
    SHOP = "[data-testid=store-link], main a[href*='1mg.com'], main a[href*='pharmeasy'], main a[href*='netmeds'], main a[href*='apollopharmacy']"

    # ---- Saridon
    go("/p/ar/br-yf9mjb", "[data-testid=schedule-note]")
    note = T("[data-testid=court-note]") if n("[data-testid=court-note]") else ""
    check("Saridon: a note says it was prohibited in 2018 and is still being examined", "prohibited it in September 2018" in note and "still under examination" in note, note[:90])
    check("Saridon: no online shop links", n(SHOP) == 0, n(SHOP))
    check("Saridon: nothing on the page calls it banned", not re.search(r"\bbanned\b", re.sub(r"Banned-Drugs", "", T("main")), re.I) and n("[data-testid=banned-warning]") == 0)
    check("Saridon: the page no longer says a pharmacist can usually sell it", "usually sell" not in T("main"))
    # Until batch 8A this expected a nearby-pharmacy button. The owner decided on 28 Dec 2026 that a page with this warning never says where to buy.
    NEARBY = "main a[href*='/stores']"
    check("Saridon: the page doesn't say where to buy it", n(NEARBY) == 0 and "where you can buy" not in T("main") and "Where it's sold" not in T("main"), n(NEARBY))
    check("Saridon: the printed MRP and 'ask a doctor or pharmacist' stay", "46.50" in T("[data-testid=tier1]") and "Ask a doctor or pharmacist" in note)
    shot("saridon")
    go("/check?c=Paracetamol 250 mg %2B Propyphenazone 150 mg %2B Caffeine 50 mg&f=tablet", "[data-testid=court-note]")
    check("Check: the same composition carries the note once, and no shop links", n("[data-testid=court-note]") == 1 and n(SHOP) == 0)
    check("Check: nor a nearby-pharmacy button", n(NEARBY) == 0)
    go("/check?c=Paracetamol 300 mg %2B Propyphenazone 175 mg %2B Caffeine 25 mg&f=tablet", "[data-testid=court-note]")
    check("Check: so does a strength no product has", n("[data-testid=court-note]") == 1)
    check("Check: and no nearby-pharmacy button there", n(NEARBY) == 0)

    # ---- every group a category ban may cover (11 groups, 18 products)
    for path in REVIEW:
        go(path, "[data-testid=review-warning]"); pg.wait_for_load_state("networkidle"); m = T("main")
        check(f"Under review {path}: the warning, and nothing about where to buy or 'no other brand'", n(NEARBY) == 0 and n(SHOP) == 0 and not re.search("where you can buy|Where it's sold|No other brand|No cheaper alternative", m) and "ask your doctor or pharmacist" in m)
    go("/p/ql/br-18s2w0t", "[data-testid=tier1]"); check("Allrite D: its printed MRP stays", "50.00" in T("[data-testid=tier1]")); shot("review")
    # the change stops there: an ordinary medicine still says where it's sold
    go("/p/vd/br-4oid1e", "[data-testid=tier1]"); check("Dolo 650 still offers a nearby pharmacy", n("[data-testid=find-pharmacy]") == 1 and "Where it's sold" in T("[data-testid=tier1]"))

    # ---- shop links and the "can I buy it myself" note
    def med(name, path, group=None, code="none", shops=0):
        go(path, "[data-testid=schedule-note]")
        g = pg.get_attribute("[data-testid=schedule-note]", "data-group"); c = pg.get_attribute("[data-testid=schedule-note]", "data-schedule")
        check(f"{name}: schedule {code}{f', group {group}' if group else ''}", g == group and c == code, (c, g))
        check(f"{name}: {'online shop links stay' if shops else 'no online shop links'}", (n(SHOP) > 0) == bool(shops), n(SHOP))
        if group: check(f"{name}: says it may need a prescription, and that nobody qualified has confirmed it", "May need a prescription" in T("[data-testid=schedule-note]") and "hasn't confirmed" in T("[data-testid=schedule-note]"))
    med("Thyronorm 50", "/p/75/br-1b4ii3e"); shot("thyronorm")
    check("Thyronorm: the note says to ask first, and how old the text is", "ask a pharmacist or doctor before you buy it" in T("[data-testid=schedule-note]") and "2021" in T("[data-testid=schedule-note]"))
    for name, path, group, code, shops in MEDS: med(name, path, group, code, shops)

    # ---- products on hold
    go("/search?q=lupisulide cold", "[data-testid=held-note]")
    check("Search: Lupisulide Cold is said to be on hold", "Lupisulide Cold Tablet: on hold" in T("[data-testid=held-note]"), T("[data-testid=held-note]")[:80])
    check("Search: and isn't among the results", not any("Lupisulide Cold" in x for x in pg.locator("[data-testid=brand-card]").all_inner_texts()))
    check("Search: no look-alike is offered for it (insulin was, 'Lupisulin')", n("[data-testid=close-results]") == 0 and "nsulin" not in T("main"))
    shot("held-search")
    for q in ("cetmet cold", "suhit cold", "cetcip cold", "ambrolite cold", "zextra 600"):
        go("/search?q=" + q, "[data-testid=held-note]"); check(f"Search: {q}: on hold, no look-alikes", n("[data-testid=close-results]") == 0)
    go("/p/mm/br-512s6y", "[data-testid=held-page]")
    check("Its old page says so instead of 'not found'", n("[data-testid=held-note]") == 1 and n("[data-testid=not-found-page]") == 0)
    go("/p/mm/br-nosuch", "[data-testid=not-found-page]"); check("A wrong address is still 'not found'", True)
    pg.evaluate("l => localStorage.setItem('stripwise.list.v1', JSON.stringify(l))", [{"id": "br-512s6y", "shard": "mm", "perDay": 2}, {"id": OLD[1], "shard": OLD[0], "perDay": 1}])
    go("/list", "[data-testid=held-note]")
    check("My list: a saved product on hold is named and explained", "Lupisulide Cold Tablet" in T("[data-testid=list-item]") and n("[data-testid=held-note]") == 1)
    check("My list: a saved product whose file moved is still found", OLD[2] in T("[data-testid=list-item] >> nth=1"), T("[data-testid=list-item] >> nth=1")[:70])
    go("/search?q=dolo 650", "[data-testid=brand-card]"); check("An ordinary search has no such note", n("[data-testid=held-note]") == 0)

    # ---- moved products, and strengths in g/ml
    go(f"/p/{OLD[0]}/{OLD[1]}", "[data-testid=product-page]"); check("An old link to a moved product still opens it", OLD[2] in T("h1"), T("h1"))
    go("/check?c=Disodium hydrogen citrate 0.28 g/ml&f=syrup", "[data-testid=check-results]"); pg.wait_for_selector("[data-testid=tier-item]")
    check("Check: a strength typed in g/ml finds its products", n("[data-testid=tier-item]") > 5, n("[data-testid=tier-item]"))

    # ---- Hindi and Marathi
    for lang, word in (("hi", "क़ानूनी स्थिति"), ("mr", "कायदेशीर स्थिती")):
        pg.evaluate("l => localStorage.setItem('stripwise.lang', l)", lang)
        go("/p/ar/br-yf9mjb", "[data-testid=court-note]"); check(f"Saridon's note in {lang}, no shop links", word in T("[data-testid=court-note]") and n(SHOP) == 0)
    check("no page errors", not errors, errors[:2])
    b.close()
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) else 1)
