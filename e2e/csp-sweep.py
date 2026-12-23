"""Security-policy sweep (QA round 3, batch 3): every page, the photo reader and a language switch, under the site's
Content-Security-Policy. Passes when the policy header is present and nothing was blocked.
Locally the preview server sends vercel.json's headers: python e2e/csp-sweep.py http://localhost:4173"""
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
PAGES = ["/", "/search?q=Dolo%20650", "/search?q=paracetamol%20650", "/m/ja-1", "/check?c=paracetamol%20650%20mg&f=tablet&n=10&p=30",
         "/check?c=paracetmol%20650&f=tablet&p=abc", "/lookup?q=zzzqx", "/list", "/list/print", "/coverage", "/strip", "/stores?pin=400001",
         "/conditions", "/conditions/acidity", "/about", "/privacy", "/bogus", "/photo"]
blocked, rows = [], []

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport={"width": 1280, "height": 800})
    ctx.add_init_script("""document.addEventListener('securitypolicyviolation', (e) => {
      (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + (e.blockedURI || '').slice(0, 80)); });""")
    page = ctx.new_page()
    page.on("console", lambda m: blocked.append(f"console: {m.text[:160]}") if "Content Security Policy" in m.text else None)
    first = page.goto(BASE + "/", wait_until="networkidle")
    csp = first.headers.get("content-security-policy", "")
    rows.append(("policy header sent", bool(csp), csp[:60]))
    for path in PAGES:
        page.goto(BASE + path, wait_until="networkidle")
        page.wait_for_timeout(400)
        seen = page.evaluate("() => window.__csp || []")
        blocked.extend(f"{path}: {v}" for v in seen)
        rows.append((f"page {path}", not seen, "; ".join(seen)[:120]))
    # the photo reader: WebAssembly, a worker and the language file, all from this site
    page.set_input_files("[data-testid=photo-input]", "e2e/strip-sample.png")
    page.wait_for_selector("[data-testid=photo-result]", timeout=120000)
    page.wait_for_selector("[data-testid=confirm-brand], #pc", timeout=20000)
    offered = page.locator("[data-testid=confirm-name]").inner_text() if page.locator("[data-testid=confirm-brand]").count() else ""
    seen = page.evaluate("() => window.__csp || []")
    blocked.extend(f"photo: {v}" for v in seen)
    rows.append(("photo reader reads the sample strip", not seen and offered.lower().startswith("pantocid"), offered))
    # Hindi: the Devanagari fonts load
    page.goto(BASE + "/", wait_until="networkidle")
    page.get_by_role("button", name="हिन्दी").click()
    page.wait_for_timeout(800)
    seen = page.evaluate("() => window.__csp || []")
    blocked.extend(f"hindi: {v}" for v in seen)
    rows.append(("Hindi page and fonts", not seen, ""))
    page.get_by_role("button", name="English").click()
    b.close()

for name, ok, note in rows:
    print(("PASS " if ok else "FAIL ") + name + (f"  ({note})" if note and not ok else ""))
for x in sorted(set(blocked)):
    print("BLOCKED " + x)
fails = [r for r in rows if not r[1]] + blocked
print(f"\n{len(rows) - len([r for r in rows if not r[1]])}/{len(rows)} passed, {len(set(blocked))} blocked")
sys.exit(1 if fails else 0)
