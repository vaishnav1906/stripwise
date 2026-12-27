"""Batch 5C: each page's own HTML, heading levels, plain numbers, the card as text, suggestions, the 30-day note, the footer.
Usage: python e2e/pages.py <url> [folder for screenshots]"""
import html, re, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/"); SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
SITE = "https://stripwise-info.vercel.app"
results, errors = [], []
def check(name, ok, detail=""):
    results.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

def raw(path):
    try:
        with urllib.request.urlopen(BASE + path, timeout=30) as r: return r.status, r.read().decode("utf-8")
    except urllib.error.HTTPError as e: return e.code, e.read().decode("utf-8")
def head(path):
    status, t = raw(path)
    one = lambda rx: [html.unescape(x) for x in re.findall(rx, t)]
    return {"status": status, "title": one(r"<title>([^<]*)</title>"), "canonical": one(r'rel="canonical" href="([^"]*)"'), "og": one(r'property="og:url" content="([^"]*)"'), "ogt": one(r'property="og:title" content="([^"]*)"'), "noindex": 'name="robots" content="noindex"' in t}

LISTED = ["/", "/check", "/photo", "/strip", "/conditions", "/conditions/thyroid", "/conditions/fever", "/coverage", "/about", "/privacy", "/m/ja-28", "/m/ja-511", "/m/ja-1457"]
UNLISTED = ["/search?q=dolo", "/lookup?q=x", "/stores", "/list", "/list/print"]
LEVELS = """() => [...document.querySelectorAll('main h1, main h2, main h3, main h4, main h5')].filter((e) => e.getClientRects().length).map((e) => [Number(e.tagName[1]), e.textContent.trim().slice(0, 40)])"""

sm = re.findall(r"<loc>([^<]*)</loc>", raw("/sitemap.xml")[1])
sample = [u.replace(SITE, "") or "/" for u in sm[:: max(1, len(sm) // 60)]]
with ThreadPoolExecutor(8) as ex:
    heads = dict(zip(LISTED + UNLISTED, ex.map(head, LISTED + UNLISTED))); sampled = list(zip(sample, ex.map(head, sample)))
    missing = list(ex.map(head, ["/zzz", "/m/zzz", "/conditions/zzz"]))
bad = [(p, h) for p, h in list(heads.items())[:len(LISTED)] + sampled if h["status"] != 200 or h["canonical"] != [SITE + p] or h["og"] != [SITE + p] or len(h["title"]) != 1 or h["title"] != h["ogt"] or h["noindex"]]
check("HTML: listed pages name themselves", not bad, f"{len(LISTED) + len(sampled)} pages; {bad[:2]}")
bad = [(p, heads[p]) for p in UNLISTED if heads[p]["status"] != 200 or heads[p]["canonical"] or heads[p]["og"]]
check("HTML: private pages name no address", not bad, bad[:2])
titles = [h["title"][0] for p, h in heads.items()]
check("HTML: every page has its own title", len(set(titles)) == len(titles), f"{len(set(titles))}/{len(titles)}")
check("HTML: unknown pages are a real 404, not listed", all(h["status"] == 404 and h["noindex"] and not h["canonical"] for h in missing), [h["status"] for h in missing])
check("Sitemap has /strip", SITE + "/strip" in sm, len(sm))

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome"); c = b.new_context(viewport={"width": 1280, "height": 900}); pg = c.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)[:200]))
    T = lambda s: pg.locator(s).first.inner_text()
    def until(js, seconds=15):
        """Asked from here: Playwright's wait_for_function re-runs its text inside the page, which the site's policy blocks"""
        end = time.time() + seconds
        while time.time() < end:
            if pg.evaluate(js): return True
            pg.wait_for_timeout(100)
        return False
    def shot(n):
        if SHOTS: pg.screenshot(path=f"{SHOTS}/5c-{n}.png")
    # the numbers on the home page: whatever is painted is the final value or a dash
    c.add_init_script("""window.__seen = new Set(); new MutationObserver(() => document.querySelectorAll('.facts .figure').forEach((e) => window.__seen.add(e.textContent))).observe(document, {subtree: true, childList: true, characterData: true});""")
    pg.goto(BASE + "/"); until("[...document.querySelectorAll('.facts .figure')].every((e) => /\\d/.test(e.textContent))"); pg.mouse.wheel(0, 600); pg.wait_for_timeout(1500)
    final = pg.locator(".facts .figure").all_inner_texts(); seen = pg.evaluate("[...window.__seen]")
    check("Home: numbers never count through false values", set(seen) <= set(final) | {"—"}, f"{seen}")
    shot("home")

    def audit(name, path, ready, before=None):
        pg.goto(BASE + path); pg.wait_for_selector(ready, timeout=20000)
        if before: before()
        pg.wait_for_timeout(300); hs = pg.evaluate(LEVELS)
        jumps = [(a, z) for a, z in zip(hs, hs[1:]) if z[0] > a[0] + 1]
        check(f"Headings: {name}", hs and hs[0][0] == 1 and sum(h[0] == 1 for h in hs) == 1 and not jumps, jumps[:2] or f"{len(hs)} headings")
        return pg.title()
    pins = lambda: (pg.fill("[data-testid=pin-input]", "411001"), pg.click("[data-testid=pin-submit]"), pg.wait_for_selector("[data-testid=store-list]"))
    same = {}
    for name, path, ready, before in [("home", "/", ".facts", None), ("search", "/search?q=dolo", "main h3", None), ("generic", "/m/ja-511", "[data-testid=tier-item]", None), ("check", "/check?c=Paracetamol 650 mg&f=tablet&p=30&n=15&d=2", "[data-testid=tier-item]", None),
                                      ("stores", "/stores", "h1", pins), ("conditions", "/conditions", "main h3", None), ("condition", "/conditions/fever", "main h3", None), ("photo", "/photo", "h1", None), ("strip", "/strip", "h1", None), ("coverage", "/coverage", "h2", None), ("about", "/about", "h2", None), ("privacy", "/privacy", "h2", None)]:
        same[path] = audit(name, path, ready, before)
    diff = [(k, v, heads[k]["title"]) for k, v in same.items() if k in heads and not k.startswith("/search") and heads[k]["title"] != [v]]
    check("The app keeps the title its HTML had", not diff, diff)
    check("A private page opened from a listed one drops the address", (pg.goto(BASE + "/about"), pg.wait_for_selector("h2"), pg.click("nav a[href='/list']"), pg.wait_for_selector("main h1"), pg.wait_for_timeout(200), pg.locator("link[rel=canonical]").count())[-1] == 0)
    pg.click("a[href='/strip']"); pg.wait_for_selector("[data-testid=strip-guide]"); pg.wait_for_timeout(200)
    check("...and a listed page gets its own back", pg.evaluate("document.querySelector('link[rel=canonical]')?.href") == SITE + "/strip")

    # suggestions, then a brand's page
    pg.goto(BASE + "/"); pg.fill("#q", "dol"); pg.wait_for_selector("[data-testid=suggestions] li[data-kind=brand]")
    until("[...document.querySelectorAll('[data-testid=suggestions] li')].some((e) => /^Dolo /.test(e.innerText))", 5)
    s = [x.split("\n")[0] for x in pg.locator("[data-testid=suggestions] li[data-kind=brand]").all_inner_texts()]
    check("Typing 'dol' offers Dolo", any(x.startswith("Dolo ") for x in s) and s[0].startswith("Dol "), s); shot("dol")
    pg.fill("#q", "dolo 650"); pg.locator("[data-testid=suggestions] li", has_text="Dolo 650 Tablet").first.click(); pg.wait_for_selector("[data-testid=product-page] [data-testid=tier-item]")
    url = pg.url
    check("A brand's page names its own address once it opens", pg.evaluate("document.querySelector('link[rel=canonical]')?.href") == SITE + url[len(BASE):] and pg.title().startswith("Dolo 650"))
    hs = pg.evaluate(LEVELS); check("Headings: brand", not [1 for a, z in zip(hs, hs[1:]) if z[0] > a[0] + 1], f"{len(hs)} headings")
    check("A brand's HTML names no wrong address", not head(url[len(BASE):])["canonical"])

    # the card as text
    pg.click("[data-testid=card-open]"); pg.wait_for_selector("[data-testid=card-preview]")
    check("Card: the picture says where its text is", "text" in pg.get_attribute("[data-testid=card-preview]", "alt"))
    pg.click("[data-testid=card-text] summary"); txt = T("[data-testid=card-text]")
    check("Card as text: medicine, composition, price, notes", all(x in txt for x in ["Dolo 650", "Paracetamol 650 mg", "₹34.27", "Please dispense", "Information only"]), txt[:90].replace("\n", " / "))
    pg.locator("[data-testid=card-text]").scroll_into_view_if_needed(); shot("card")

    # My list and the 30-day note
    pg.click("[data-testid=add-to-list]"); pg.goto(BASE + "/list"); pg.wait_for_selector("[data-testid=list-item]")
    check("30-day note: not shown before there is a monthly figure", pg.locator("[data-testid=month-note]").count() == 0)
    pg.locator("[data-testid=list-item] select").first.select_option("2"); pg.wait_for_selector("[data-testid=month-note]")
    check("30-day note: My list", "30 days" in T("[data-testid=month-note]"))
    hs = pg.evaluate(LEVELS); check("Headings: My list", [h[0] for h in hs][:2] == [1, 2], hs); shot("list")
    pg.goto(BASE + "/check?c=Paracetamol 650 mg&f=tablet&p=60&n=15&d=2"); pg.wait_for_selector("[data-testid=savings-result]")
    check("30-day note: savings on Check", "30 days" in T("[data-testid=savings-result]"))

    for lang, word in (("hi", "कीमतें"), ("mr", "किमती")):
        pg.evaluate("(l) => localStorage.setItem('stripwise.lang', l)", lang); pg.goto(BASE + "/about"); pg.wait_for_selector("[data-testid=footer-prices]")
        f = T("[data-testid=footer-prices]"); check(f"Footer price line in {lang}", word in f and "Independent" not in f and "Prices" not in f, f[:80])
    check("no page errors", not errors, errors[:3]); b.close()
print(f"\n{sum(results)}/{len(results)} passed"); sys.exit(0 if all(results) else 1)
