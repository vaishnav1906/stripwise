"""Data requests that hang or fail, the list of banned medicines, "dol" and Dolo, compositions, the home note (QA batch 7B).
  python e2e/loading.py http://localhost:4173 [screenshot folder]"""
import re, sys, threading, time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
DOLO, READY = "/p/vd/br-4oid1e", "[data-testid=tier-item]"
BANNED = "/check?f=tablet&c=" + quote("Azithromycin 250 mg + Cefixime 200 mg")
PRINT = "/list/print"
PLAIN = "/check?f=tablet&c=" + quote("Paracetamol 650 mg")
rows, lock = [], threading.Lock()
def check(name, ok, detail=""):
    with lock: rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

HELD = []
class Net:
    """what happens to requests for a data file: 'hang', 'fail' or 'ok', in turn"""
    def __init__(self, ctx, part, *plan):
        self.plan, self.asked = list(plan), 0
        ctx.route(re.compile(re.escape(part)), self.on)
    def on(self, route):
        self.asked += 1; do = self.plan.pop(0) if self.plan else "ok"
        if do == "ok": route.continue_()
        elif do == "fail": route.fulfill(status=503, body="busy")
        else: HELD.append(route)  # never answered, until the end of the session

def session(run):
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        def new(sw="block", **k):
            c = b.new_context(viewport={"width": 390, "height": 844}, service_workers=sw, **k); g = c.new_page(); g.set_default_timeout(30000); return c, g
        try: run(new)
        except Exception as e: check(run.__name__, False, str(e)[:200])
        for r in [r for r in HELD if r._loop is p.chromium._loop]:
            try: r.abort()
            except Exception: pass
        b.close()
T = lambda g, s: re.sub(r"\s+", " ", g.locator(s).first.inner_text()) if g.locator(s).count() else ""
has = lambda g, s: g.locator(s).count() > 0

def hang_once(new):
    c, g = new(); n = Net(c, "/shards/vd.json", "hang"); t = time.time()
    g.goto(BASE + DOLO); g.wait_for_selector(READY); s = time.time() - t
    check("A medicine page whose request hangs once recovers by itself", n.asked == 2 and s < 14, f"{s:.1f} s, asked {n.asked} times")

def hang_twice(new):
    c, g = new(); Net(c, "/shards/vd.json", "hang", "hang"); t = time.time()
    g.goto(BASE + DOLO); g.wait_for_selector("[data-testid=product-failed]"); s = time.time() - t
    check("Hanging twice: it says so instead of loading for ever", s < 22 and "Couldn't load this medicine" in T(g, "[data-testid=product-failed]"), f"{s:.1f} s")
    if SHOTS: g.screenshot(path=f"{SHOTS}/7b-failed.png")
    g.click("[data-testid=load-retry]"); g.wait_for_selector(READY); check("Try again loads it", has(g, "[data-testid=best-deal]"))

def banned(new):
    c, g = new(); n = Net(c, "/data/banned.json", "fail", "fail", "fail", "fail")
    g.goto(BASE + PLAIN); g.wait_for_selector("[data-testid=ban-unchecked]")
    check("Check: the banned list can't be read, so nothing is compared", not any(has(g, f"[data-testid={x}]") for x in ("check-tiers", "savings-result", "tier-item")), T(g, "[data-testid=ban-unchecked]")[:60])
    if SHOTS: g.screenshot(path=f"{SHOTS}/7b-unchecked.png")
    g.click("[data-testid=load-retry]"); g.wait_for_function("() => !document.querySelector('[data-testid=ban-checking]')"); g.wait_for_selector("[data-testid=ban-unchecked]")
    g.click("[data-testid=load-retry]"); g.wait_for_selector("[data-testid=check-tiers]"); check("Check: Try again brings the comparison", n.asked == 5, n.asked)
    c2, g2 = new(); Net(c2, "/data/banned.json", "fail")
    g2.goto(BASE + BANNED); g2.wait_for_selector("[data-testid=banned-warning]"); check("Check: one failure doesn't lose a ban's warning", not has(g2, "[data-testid=check-tiers]"))
    c3, g3 = new(); Net(c3, "/data/banned.json", "hang")
    g3.goto(BASE + BANNED); g3.wait_for_selector("[data-testid=check-results]"); g3.wait_for_timeout(1500)
    check("Check: while the list is still loading, no equivalents are shown", has(g3, "[data-testid=ban-checking]") and not any(has(g3, f"[data-testid={x}]") for x in ("check-tiers", "no-exact")))
    g3.wait_for_selector("[data-testid=banned-warning]"); check("Check: and then the ban is shown", True)

def page_code(new):
    c, g = new(); n = Net(c, "/assets/Medicine-", "hang"); t = time.time()
    g.goto(BASE + "/m/ja-1751"); g.wait_for_selector("h1"); check("A page whose own code hangs once recovers by itself", n.asked == 2 and time.time() - t < 20, f"{time.time() - t:.1f} s, asked {n.asked} times")
    c, g = new(); g.set_default_timeout(40000); Net(c, "/assets/Medicine-", "hang", "hang")
    g.goto(BASE + "/m/ja-1751"); g.wait_for_selector("[data-testid=page-failed]"); g.click("[data-testid=page-failed] a"); g.wait_for_selector("h1"); check("Hanging twice: it says so, and Try again opens the page", True)

def lists(new):
    c, g = new(); Net(c, "/data/kendras/", "fail", "fail")
    g.goto(BASE + "/stores?pin=411001"); g.wait_for_selector("[data-testid=stores-failed]")
    check("Stores: a list that didn't load isn't 'no stores'", "doesn't mean there are none" in T(g, "[data-testid=stores-failed]") and not has(g, "[data-testid=no-stores]") and not has(g, "[data-testid=kendra-count]"))
    g.click("[data-testid=load-retry]"); g.wait_for_selector("[data-testid=store-list]"); check("Stores: Try again lists them", True)
    c, g = new(); c.add_init_script("""localStorage.setItem('stripwise.list.v1', JSON.stringify([{id:'br-4oid1e',shard:'vd',perDay:1},{id:'ja-1221',perDay:1}]))""")
    Net(c, "/shards/vd.json", *["fail"] * 4)
    g.goto(BASE + "/list"); g.wait_for_selector("[data-testid=list-failed]"); check("My list says a medicine couldn't be loaded", "(1)" in T(g, "[data-testid=list-failed]"))
    g.goto(BASE + PRINT); g.wait_for_selector("[data-testid=print-missing]"); check("The pharmacist's sheet says a medicine is missing from it", "incomplete" in T(g, "[data-testid=print-missing]") and "Levothyroxine" in T(g, "[data-testid=pharmacist-sheet]").title())
    g.evaluate("""() => { window.__gap = 0; const look = () => { const s = document.querySelector('[data-testid=pharmacist-sheet]'); if (!s.innerText.includes('Paracetamol 650') && !document.querySelector('[data-testid=print-missing]')) window.__gap++; }; new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true }); }""")
    g.click("[data-testid=load-retry]"); g.wait_for_function("() => !document.querySelector('[data-testid=print-missing]')"); check("The sheet is never incomplete without saying so, also while trying again", g.evaluate("window.__gap") == 0, g.evaluate("window.__gap")); check("The sheet: Try again completes it", "Dolo 650" in T(g, "[data-testid=pharmacist-sheet]"))
    Net(c, "/shards/vd.json", "fail", "fail"); g.goto(BASE + "/list"); g.wait_for_selector("[data-testid=list-failed]")
    g.click("[data-testid=load-retry]"); g.wait_for_selector("[data-testid=list-item] h2:has-text('Dolo 650')"); g.wait_for_timeout(300); check("My list: Try again fixes it", not has(g, "[data-testid=list-failed]"))

def search(new):
    c, g = new(); g.goto(BASE + "/search?q=dol"); g.wait_for_selector("[data-testid=starts-results]")
    first = [re.sub(r"\s+", " ", x) for x in g.locator("[data-testid=starts-list] h3").all_inner_texts()]
    check("'dol' + Enter lists Dolo 650 without 'Show all'", any(x.startswith("Dolo 650") for x in first), first)
    check("It says these are only some of the names", "Some other names" in T(g, "[data-testid=starts-results] h2") and has(g, "[data-testid=starts-more]"))
    if SHOTS: g.screenshot(path=f"{SHOTS}/7b-dol.png", full_page=True)
    blank = lambda: g.evaluate("[...document.querySelectorAll('[data-testid=brand-composition]')].filter(e => !e.innerText.trim()).length")
    g.evaluate("document.querySelector('[data-testid=starts-show-all]').click()")  # since batch 9A the page starts with 12 cards, not 19
    g.wait_for_timeout(5000); n = g.locator("[data-testid=brand-composition]").count(); check("Every composition fills in without scrolling", n >= 15 and blank() == 0 and g.evaluate("scrollY") == 0, f"{blank()} of {n} blank")
    for q in ("floace ophthalmic suspension", "floace opthalmic suspension"):
        g.goto(f"{BASE}/search?q={quote(q)}"); g.wait_for_selector("[data-testid=brand-list]"); check(f"'{q}' finds it", "Floace Opthalmic Suspension" in T(g, "[data-testid=brand-list]") and not has(g, "[data-testid=close-results]"))
    c, g = new(); c.add_init_script("Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g' } })")
    g.goto(BASE + "/search?q=dol"); g.wait_for_selector("[data-testid=starts-results]"); g.wait_for_timeout(4000); check("With data saving on, only what is on screen is loaded", blank() > 0, blank())
    c, g = new(); g.goto(BASE + "/"); g.wait_for_selector(".hero .search")
    box, note = (g.locator(s).bounding_box() for s in (".hero .search", ".hero [data-testid=advice-note]"))
    check("Home: 'not medical advice' stands right under the search box, on the first screen", 0 <= note["y"] - box["y"] - box["height"] < 40 and note["y"] + note["height"] < 780 and "not medical advice" in T(g, ".hero [data-testid=advice-note]"), round(note["y"]))
    if SHOTS: g.wait_for_timeout(1200); g.screenshot(path=f"{SHOTS}/7b-home.png")

def worker(new):
    # the service worker is on: a saved copy answers when the connection is up but silent; the banned list works offline
    c, g = new("allow"); g.goto(BASE + "/", wait_until="networkidle"); g.evaluate("() => navigator.serviceWorker.ready"); g.reload(wait_until="networkidle")
    c.set_offline(True); g.goto(BASE + BANNED); g.wait_for_selector("[data-testid=banned-warning]"); check("Offline after one visit to the home page: a ban is still shown", True); c.set_offline(False)
    g.goto(BASE + DOLO); g.wait_for_selector(READY); g.wait_for_timeout(1000)
    Net(c, "/shards/vd.json", *["hang"] * 6); t = time.time(); g.goto(BASE + DOLO); g.wait_for_selector(READY); s = time.time() - t
    check("A silent connection: the saved copy is used", s < 8, f"{s:.1f} s")

with ThreadPoolExecutor(4) as pool: list(pool.map(session, [page_code, banned, hang_twice, search, worker, lists, hang_once]))
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) and rows else 1)
