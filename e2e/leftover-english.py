"""Hindi and Marathi pages have no leftover English of ours, and "dol" shows Dolo early (QA batch 9A).
Medicine, ingredient and company names (headings, links, bold), the question for an AI assistant, release labels (SR) and rare packs stay in English on purpose.
  python e2e/leftover-english.py http://localhost:4173"""
import re, sys
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
rows = []
def check(name, ok, detail=""):
    rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if not ok else ""), flush=True)
# our own words, as the English pages show them
OURS = re.compile(r"Listed MRP|as of|official list|per (?:tablet|capsule|ml|g|vial|unit)\b|(?:strip|bottle|tube|vial) of \d+ ?(?:ml|gm|tablets?|capsules?)\b|for \d+'s|^\d+'s$|^(?:tablet|capsule|syrup|suspension|cream|injection|drops|gel)$|sustained|delayed|before switching|being processed|^(?:Analgesic|Antibiotics|Anti-Diabetic|Cardiovascular)|\b(?:Nov|November|December) 20\d\d")
TEXTS = """()=>{const o=[];const w=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT);while(w.nextNode()){const e=w.currentNode.parentElement,s=w.currentNode.textContent.replace(/\\s+/g,' ').trim();if(s&&!e.closest('[lang=en],script,style,h1,h2,h3,h4,a,strong,[data-testid=prompt-text]')&&e.getClientRects().length)o.push(s)}return o}"""
PAGES = [("/search?q=dolo", "[data-testid=brand-card]"), ("/search?q=metformin", "[data-testid=medicine-card]"), ("/p/vd/br-4oid1e", "[data-testid=tier-item]"), ("/m/ja-1617", "[data-testid=tier-item]"),
         ("/check?c=Paracetamol+650+mg&f=tablet&n=15&p=30", "[data-testid=check-match]"), ("/about", "h1"), ("/coverage", "h1"), ("/list", "h1"), ("/photo", "h1")]
def language(b, lang):
    c = b.new_context(viewport={"width": 390, "height": 844}); g = c.new_page(); g.set_default_timeout(30000)
    g.goto(BASE + "/"); g.evaluate("l => localStorage.setItem('stripwise.lang', l)", lang)
    for path, ready in PAGES:
        g.goto(BASE + path); g.wait_for_selector(ready); g.wait_for_timeout(1500)
        left = sorted({s[:70] for s in g.evaluate(TEXTS) if OURS.search(s)})
        check(f"{lang} {path}: no leftover English", not left, left[:6])
        wide = g.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check(f"{lang} {path}: nothing sticks out sideways", wide <= 0, wide)
    c.close()
def english(b):
    c = b.new_context(viewport={"width": 390, "height": 844}); g = c.new_page(); g.set_default_timeout(30000)
    g.goto(BASE + "/p/vd/br-4oid1e"); g.wait_for_selector("[data-testid=tier-item]"); t = g.inner_text("main")
    check("English: the price's date and the pack read as before", "Listed MRP (as of Nov 2022)" in t and "strip of 15 tablets" in t, t[:200])
    g.goto(BASE + "/search?q=dol"); g.wait_for_selector("[data-testid=starts-list]"); g.wait_for_timeout(1000)
    names = lambda: g.locator("main [data-testid=brand-card] h3").all_inner_texts()
    n = names(); check("'dol' + Enter: two Dol products, then Dolo", [x.split()[0] for x in n[:4]] == ["Dol", "Dol", "Dolo", "Dolo"], n[:6])
    dol = [x for x in n if x.startswith("Dol ")]; count = int(re.search(r"\d+", g.inner_text("[data-testid=result-count]")).group()); check("'dol': every Dol product is still listed", len(dol) == count, (len(dol), count))
    g.click("[data-testid=starts-show-all]"); check("'dol': Show all still opens the other names", len(names()) > len(n) + 5)
    g.goto(BASE + "/search?q=pan"); g.wait_for_selector("[data-testid=brand-list]"); g.wait_for_timeout(1000)
    check("'pan' isn't interrupted: its products stay together", g.locator("[data-testid=more-exact]").count() == 0 and all(x.lower().startswith("pan ") for x in names()[:4]), names()[:4])
    c.close()
def run(f):
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        try: f(b)
        except Exception as e: check("ran to the end", False, str(e)[:250])
        b.close()
with ThreadPoolExecutor(3) as pool: list(pool.map(run, [lambda b: language(b, "hi"), lambda b: language(b, "mr"), english]))
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if rows and all(rows) else 1)
