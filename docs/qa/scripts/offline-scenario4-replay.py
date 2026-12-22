"""Diagnostic for offline scenario 4 ("network back"): replays scenarios 2, 5, 8 then 4 exactly as e2e/offline.py,
logging every request/response/failure and console message from the moment the network comes back.
python diag_offline.py BASE RUNS VIEWPORT(mobile|desktop)"""
import sys, time, json
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/"); RUNS = int(sys.argv[2]); VP = sys.argv[3]
sys.argv = [sys.argv[0], BASE]
SETTLED_JS = """(q) => {
  const params = new URLSearchParams(location.search);
  if (q && params.get('q') !== q) return null;
  const nl = document.querySelector('[data-testid=not-listed]'); if (nl) return 'message: ' + nl.innerText.slice(0, 60);
  const off = document.querySelector('[data-testid=search-offline]'); if (off) return 'message: ' + off.innerText.slice(0, 60);
  const rc = document.querySelector('[data-testid=result-count]');
  if (rc && !rc.innerText.includes('Searching') && (!q || rc.innerText.includes(q))) return 'result: ' + rc.innerText.slice(0, 60);
  return null; }"""
def settle(page, limit=10.0, q=None):
    t0 = time.time()
    while time.time() - t0 < limit:
        try: r = page.evaluate(SETTLED_JS, q)
        except Exception: r = None
        if r: return r, time.time() - t0
        page.wait_for_timeout(100)
    return None, time.time() - t0
def search(page, q):
    if page.locator("#q").count() == 0:
        page.goto(BASE + "/"); page.wait_for_selector("#q", timeout=5000)
    page.fill("#q", q); page.keyboard.press("Enter"); return settle(page, q=q)

vp = {"width": 390, "height": 844} if VP == "mobile" else {"width": 1280, "height": 800}
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for run in range(RUNS):
        ctx = b.new_context(viewport=vp); page = ctx.new_page()
        log = []; rec = {"on": False}
        t00 = time.time()
        def L(kind, s):
            if rec["on"]: log.append(f"{time.time()-t00:7.2f} {kind} {s}")
        page.on("request", lambda r: L("REQ ", f"{r.method} {r.url.replace(BASE,'')} nav={r.is_navigation_request()}"))
        page.on("response", lambda r: L("RESP", f"{r.status} {r.url.replace(BASE,'')} sw={r.from_service_worker}"))
        page.on("requestfailed", lambda r: L("FAIL", f"{r.url.replace(BASE,'')} {r.failure}"))
        page.on("console", lambda m: L("CONS", f"{m.type}: {m.text[:150]}"))
        page.on("framenavigated", lambda f: L("NAV ", f.url.replace(BASE,'')) if f == page.main_frame else None)
        # warm
        page.goto(BASE + "/", wait_until="networkidle")
        page.evaluate("() => navigator.serviceWorker && navigator.serviceWorker.ready")
        page.reload(wait_until="networkidle")
        for q in ["paracetamol", "Dolo 650", "telma 40"]:
            page.goto(BASE + "/search?q=" + q.replace(" ", "%20"), wait_until="networkidle"); settle(page)
        ctx.set_offline(True)
        page.goto(BASE + "/search?q=paracetamol"); settle(page)
        search(page, "xqzv kkkk")
        s8 = []
        for q in ["paracetamol", "Dolo 650", "pantoprazole", "telma 40", "zzzq"]:
            o, s = search(page, q); s8.append((q, o, round(s, 1)))
        rec["on"] = True; t00 = time.time()
        L("MARK", "set_offline(False); last url " + page.url.replace(BASE, '') + " has#q=" + str(page.locator('#q').count()))
        ctx.set_offline(False)
        out, s = search(page, "metformin 500")
        L("MARK", f"outcome {out} in {s:.1f}s; url {page.url.replace(BASE,'')}")
        state = page.evaluate("() => ({online: navigator.onLine, ctrl: !!navigator.serviceWorker.controller, main: (document.querySelector('main')||document.body).innerText.slice(0,200)})")
        ok = bool(out) and out.startswith("result")
        print(f"run {run+1}: {'PASS' if ok else 'FAIL'} {out} {s:.1f}s | scen8 {s8}")
        if not ok:
            print("  state:", json.dumps(state, ensure_ascii=False))
            for line in log: print("  ", line)
        ctx.close()
    b.close()
