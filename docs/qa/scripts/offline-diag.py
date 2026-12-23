"""Offline reliability (Round 2, Stage 3, S3-7, F-15): nine scenarios x desktop and mobile.
A scenario passes when it ends in results or a clear message within 10 s, never a page stuck on "Searching...".
Needs the production build (the service worker only runs there): python e2e/offline.py http://localhost:4173
"""
import sys, time
from urllib.parse import quote
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
LIMIT = 10.0
rows, fails = [], []

SETTLED_JS = """(q) => {
  // settled only on the page for THIS query: its results (which name it), its "not in our list" page, or the offline message
  const params = new URLSearchParams(location.search);
  if (q && params.get('q') !== q) return null;
  const nl = document.querySelector('[data-testid=not-listed]');
  if (nl) return 'message: ' + nl.innerText.slice(0, 60);
  const off = document.querySelector('[data-testid=search-offline]');
  if (off) return 'message: ' + off.innerText.slice(0, 60);
  const rc = document.querySelector('[data-testid=result-count]');
  if (rc && !rc.innerText.includes('Searching') && (!q || rc.innerText.includes(q))) return 'result: ' + rc.innerText.slice(0, 60);
  return null;
}"""


def settle(page, limit=LIMIT, q=None):
    t0 = time.time()
    while time.time() - t0 < limit:
        try:
            r = page.evaluate(SETTLED_JS, q)
        except Exception:
            r = None
        if r:
            return r, time.time() - t0
        page.wait_for_timeout(100)
    return None, time.time() - t0


def record(label, name, outcome, secs, ok, note=""):
    rows.append((label, name, outcome or "STUCK", round(secs, 2), ok, note))
    if not ok:
        fails.append(f"[{label}] {name}: {outcome or 'stuck'} ({secs:.1f}s) {note}")
    print(("PASS " if ok else "FAIL ") + f"[{label}] {name}: {outcome or 'STUCK'} in {secs:.1f}s {note}")


def warm(ctx, page):
    """Online visit so the service worker installs, takes control and saves the data a search uses."""
    page.goto(BASE + "/", wait_until="networkidle")
    page.evaluate("() => navigator.serviceWorker && navigator.serviceWorker.ready")
    page.reload(wait_until="networkidle")  # now controlled by the worker
    for q in ["paracetamol", "Dolo 650", "telma 40"]:
        page.goto(BASE + "/search?q=" + q.replace(" ", "%20"), wait_until="networkidle")
        settle(page)


def search(page, q):
    """A search as a person starts it from the box (a nonsense one ends on the "not in our list" page, which has none)"""
    if page.locator("#q").count() == 0:
        page.goto(BASE + "/")
        page.wait_for_selector("#q", timeout=5000)
    try:
        page.fill("#q", q, timeout=8000)
    except Exception:
        st = page.evaluate("""() => { const i = document.getElementById('q'); const r = i && i.getBoundingClientRect();
          return {url: location.href, value: i && i.value, disabled: i && i.disabled, readOnly: i && i.readOnly,
            rect: r && [r.x, r.y, r.width, r.height], display: i && getComputedStyle(i).display, vis: i && getComputedStyle(i).visibility,
            ancestorsHidden: (() => { let e = i, out = []; while (e) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.inert || e.hasAttribute('aria-hidden')) out.push(e.tagName + '.' + e.className + (e.inert ? '[inert]' : '')); e = e.parentElement; } return out; })(),
            dialogs: [...document.querySelectorAll('dialog[open], [role=dialog]')].map(d => d.outerHTML.slice(0, 120)),
            main: (document.querySelector('main')||document.body).innerText.slice(0,200)} }""")
        print("  DIAGFILL", q, st)
        raise
    page.keyboard.press("Enter")
    return settle(page, q=q)


with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for label, vp in [("desktop", {"width": 1280, "height": 800}), ("mobile", {"width": 390, "height": 844})]:
        # 1. first visit while offline: nothing has been saved, so only the browser's own offline page can show
        ctx = b.new_context(viewport=vp)
        page = ctx.new_page()
        ctx.set_offline(True)
        t0 = time.time()
        try:
            page.goto(BASE + "/", timeout=10000)
            outcome = "page served"
        except Exception as e:
            outcome = "browser offline page (" + str(e).split("\n")[0][:40] + ")"
        record(label, "1 first visit offline", outcome, time.time() - t0, True, "expected: nothing saved yet")
        ctx.close()

        ctx = b.new_context(viewport=vp)
        page = ctx.new_page()
        LOG = []; T0 = [time.time()]
        def L(k, s): LOG.append(f"{time.time()-T0[0]:7.2f} {k} {s}")
        page.on("request", lambda r: L("REQ ", f"{r.url.replace(BASE,'')} nav={r.is_navigation_request()}"))
        page.on("response", lambda r: L("RESP", f"{r.status} {r.url.replace(BASE,'')} sw={r.from_service_worker}"))
        page.on("requestfailed", lambda r: L("FAIL", f"{r.url.replace(BASE,'')} {r.failure}"))
        page.on("console", lambda m: L("CONS", f"{m.type}: {m.text[:160]}"))
        page.on("framenavigated", lambda f: L("NAV ", f.url.replace(BASE,'')) if f == page.main_frame else None)
        warm(ctx, page)

        # 2. saved data while offline: a search done before still answers, and the page says it is offline
        ctx.set_offline(True)
        page.goto(BASE + "/search?q=paracetamol")
        out, s = settle(page)
        note_shown = page.locator("[data-testid=offline-note]").count() == 1
        record(label, "2 saved data offline", out, s, bool(out) and out.startswith("result") and note_shown, "" if note_shown else "no offline note")

        # 5. empty results offline: a nonsense search ends in a message or 0 results, never a spinner
        out, s = search(page, "xqzv kkkk")
        record(label, "5 empty results offline", out, s, bool(out))

        # 8. repeated searches offline
        LOG.clear(); T0[0] = time.time()
        bad = 0
        worst = 0.0
        for q in ["paracetamol", "Dolo 650", "pantoprazole", "telma 40", "zzzq"]:
            out, s = search(page, q)
            worst = max(worst, s)
            bad += 0 if out else 1
        record(label, "8 repeated searches offline", f"{5 - bad}/5 settled", worst, bad == 0)
        if bad:
            print("  DIAG8 state", page.evaluate("() => ({online: navigator.onLine, url: location.href, main: (document.querySelector('main')||document.body).innerText.slice(0,300)})"))
            for line in LOG: print("  DIAG8", line)

        # 4. network back: a new search loads fresh data
        LOG.clear(); T0[0] = time.time(); L("MARK", "before online: url " + page.url.replace(BASE,'') + " has#q=" + str(page.locator('#q').count()))
        ctx.set_offline(False)
        out, s = search(page, "metformin 500")
        record(label, "4 network back", out, s, bool(out) and out.startswith("result"))
        if not (bool(out) and out.startswith("result")):
            st = page.evaluate("() => ({online: navigator.onLine, ctrl: !!(navigator.serviceWorker && navigator.serviceWorker.controller), url: location.href, main: (document.querySelector('main')||document.body).innerText.slice(0,300)})")
            print("  DIAG state", st)
            for line in LOG: print("  DIAG", line)

        # 3. network drops mid-search: data requests hang, then fail
        def drop(route):
            ctx.set_offline(True)
            route.abort("internetdisconnected")
        ctx.route("**/data/**", drop)
        out, s = search(page, "azithromycin 500")
        record(label, "3 network drops mid-search", out, s, bool(out))
        ctx.unroute("**/data/**")
        ctx.set_offline(False)

        # 9. switching online/offline repeatedly while searching
        LOG.clear(); T0[0] = time.time()
        ok = True
        worst = 0.0
        for i, q in enumerate(["cetirizine", "amlodipine 5", "ondansetron", "atorvastatin 10"]):
            ctx.set_offline(i % 2 == 0)
            out, s = search(page, q)
            worst = max(worst, s)
            ok = ok and bool(out)
        ctx.set_offline(False)
        record(label, "9 switching online/offline", "all settled" if ok else "one stuck", worst, ok)
        if not ok:
            print("  DIAG9 state", page.evaluate("() => ({url: location.href, main: (document.querySelector('main')||document.body).innerText.slice(0,300)})"))
            for line in LOG: print("  DIAG9", line)

        # 6. corrupted saved data: a saved data file is replaced with garbage, then offline
        corrupted = page.evaluate("""async () => {
          const names = await caches.keys(); let n = 0;
          for (const c of names) { const cache = await caches.open(c);
            for (const req of await cache.keys()) if (new URL(req.url).pathname.startsWith('/data/')) {
              await cache.put(req, new Response('{corrupt', { headers: { 'content-type': 'application/json' } })); n++; } }
          return n; }""")
        ctx.set_offline(True)
        page.goto(BASE + "/search?q=paracetamol")
        out, s = settle(page)
        record(label, "6 corrupted saved data", out, s, bool(out), f"{corrupted} saved files corrupted")
        ctx.set_offline(False)
        ctx.close()

        # 7. slow 3G, first visit (Chrome's "Slow 3G": 400 ms latency, ~50 KB/s)
        ctx = b.new_context(viewport=vp)
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.emulateNetworkConditions", {"offline": False, "latency": 400, "downloadThroughput": 50 * 1024, "uploadThroughput": 50 * 1024})
        t0 = time.time()  # timed from the moment the page is asked for, page load included
        page.goto(BASE + "/search?q=Dolo%20650", timeout=60000, wait_until="commit")
        out, _ = settle(page, 30, q="Dolo 650")
        s = time.time() - t0
        record(label, "7 slow 3G first search", out, s, bool(out) and s <= LIMIT, "" if s <= LIMIT else "over 10 s")
        ctx.close()
    b.close()

print(f"\n{len(rows) - len(fails)}/{len(rows)} scenario runs passed")
for f in fails:
    print("FAIL", f)
