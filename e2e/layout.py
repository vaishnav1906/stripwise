"""Nothing is squeezed, and nothing sticks out sideways (QA batch 5A). The savings banner was broken on every screen wider
than 760 px from batch 4A on, and no suite measured layout.
  python e2e/layout.py http://localhost:4173 [screenshot folder]"""
import json, sys
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
WIDTHS = [1920, 1366, 1024, 800, 761, 760, 390]
LIST = json.dumps([{"id": "br-4oid1e", "shard": "vd", "perMonth": 3000}, {"id": "ja-1221", "perDay": 1}])
PAGES = [("home", "/", ".hero"), ("search", "/search?q=paracetamol 650", "[data-testid=generic-results]"), ("Dolo 650", "/p/vd/br-4oid1e", "[data-testid=best-deal]"),
         ("Augmentin 625", "/p/ef/br-11mk2ey", "[data-testid=best-deal]"), ("Genlide", "/p/cn/br-1kyw73x", "[data-testid=tier2]"), ("thyroxine", "/m/ja-1221", "[data-testid=tiers]"),
         ("check", "/check?c=Paracetamol 650 mg&f=tablet&n=10&p=30&d=2", "[data-testid=savings-result]"), ("my list", "/list", "[data-testid=list-item]"),
         ("stores", "/stores?pin=411001", "[data-testid=store-list]"), ("conditions", "/conditions/thyroid", "main h1"), ("coverage", "/coverage", "table"), ("about", "/about", "main h1")]
# a run of words in a column too narrow to read: under 130 px wide and over 6 lines tall
SQUEEZED = """() => [...document.querySelectorAll('main p, main li, main h1, main h2, main h3, main span, main label')].filter((e) => {
  const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  if (own.length < 40 || e.closest('.sr-only')) return false;
  const r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight) || 20;
  return r.width > 1 && r.width < 130 && r.height > lh * 6;
}).map((e) => e.innerText.slice(0, 50) + ' [' + Math.round(e.getBoundingClientRect().width) + 'px]')"""
# a title broken into a pile of short lines, or in the middle of a word ("Genlid / e")
BROKEN_TITLE = """() => [...document.querySelectorAll('main h1, main h2, main h3, main h4')].filter((e) => {
  const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n;
  while ((n = words.nextNode())) for (const m of n.textContent.matchAll(/[A-Za-z]{3,}/g)) {
    const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
    if (new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1) return true;
  }
  return false;
}).map((e) => e.innerText.slice(0, 40))"""
BANNER = """() => { const b = document.querySelector('[data-testid=best-deal]'); if (!b) return null;
  const f = b.querySelector('.figure').getBoundingClientRect(), box = b.getBoundingClientRect();
  const text = [...b.querySelectorAll('p')].map((p) => p.getBoundingClientRect());
  return { height: Math.round(box.height), figure: Math.round(f.width), narrowest: Math.round(Math.min(...text.map((r) => r.width))), oneColumn: new Set(text.map((r) => Math.round(r.left))).size === 1, box: Math.round(box.width) }; }"""

def run(width):
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        ctx = b.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce")
        ctx.add_init_script(f"if (!localStorage.getItem('stripwise.list.v1')) localStorage.setItem('stripwise.list.v1', {json.dumps(LIST)})")
        pg = ctx.new_page()
        for name, path, ready in PAGES:
            try:
                pg.goto(BASE + path); pg.wait_for_selector(ready, timeout=20000); pg.wait_for_timeout(500)
                over = pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                squeezed = pg.evaluate(SQUEEZED)
                out.append((over <= 0 and not squeezed, f"[{width}] {name}: nothing squeezed, nothing sticking out  (over {over} px; {squeezed[:3]})"))
                broken = pg.evaluate(BROKEN_TITLE)
                out.append((not broken, f"[{width}] {name}: no title broken inside a word  ({broken[:3]})"))
                m = pg.evaluate(BANNER)
                if m:
                    good = m["oneColumn"] and m["narrowest"] >= (240 if width <= 760 else 400) and m["height"] <= (480 if width <= 760 else 320)
                    out.append((good, f"[{width}] {name}: savings banner reads as one column  ({m})"))
                if SHOTS: pg.screenshot(path=f"{SHOTS}/layout-{width}-{name.replace(' ', '-')}.png")
            except Exception as e:
                out.append((False, f"[{width}] {name}: {str(e)[:120]}"))
        b.close()
    return out

with ThreadPoolExecutor(4) as pool:
    rows = [r for part in pool.map(run, WIDTHS) for r in part]
for good, text in rows: print(("PASS " if good else "FAIL ") + text)
print(f"\n{sum(g for g, _ in rows)}/{len(rows)} passed"); sys.exit(0 if all(g for g, _ in rows) else 1)
