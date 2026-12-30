"""QA batch 10A: injections priced per ml, no other medicine's products while loading, everyday search wording, and the
pharmacist's cards. Usage: python e2e/batch10a.py <url>"""
import json, re, sys, time
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import unquote
from playwright.sync_api import sync_playwright

U = sys.argv[1].rstrip("/")
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'}  {name}{'' if ok else '  :: ' + str(detail)[:400]}", flush=True)


def page(b, **k):
    g = b.new_context(viewport={"width": 390, "height": 844}, **k).new_page()
    g.set_default_timeout(20000)
    return g


def text(g, s):
    return re.sub(r"\s+", " ", g.locator(s).first.inner_text())


def injections(b):
    g = page(b)
    g.goto(f"{U}/check?c=Ondansetron+2+mg%2Fml&f=injection&n=1&p=13&d=1")
    g.wait_for_selector("[data-testid=other-unit]")
    card = "[data-testid=check-match]"
    check("a price per vial is not compared with one per ml", g.locator(f"{card} [data-testid=savings-result]").count() == 0, text(g, card))
    check("the amount is asked for in ml", "millilitre" in text(g, "[data-testid=other-unit]"), text(g, "[data-testid=other-unit]"))
    g.fill("[data-testid=other-unit] input", "2")
    t = text(g, f"{card} [data-testid=savings-result]")
    check("with 2 ml typed, 65% less per ml", "65%" in t and "6.50" in t, t)
    check("vials a day make no monthly figure per ml", "month" not in t.lower(), t)
    g.locator(f"{card} button").last.click()
    saved = json.loads(g.evaluate("localStorage.getItem('stripwise.list.v1')"))[0]
    check("My medicines gets the ml, and no daily amount in vials", saved.get("yourQty") == 2 and saved.get("yourPrice") == 13 and "perDay" not in saved, saved)
    g.goto(f"{U}/check?c=Paracetamol+650+mg&f=tablet&n=15&p=30&d=2")
    g.wait_for_selector(f"{card} [data-testid=savings-result]")
    check("tablets are compared as before", g.locator("[data-testid=other-unit]").count() == 0 and "month" in text(g, f"{card} [data-testid=savings-result]").lower())
    for lang in ("hi", "mr"):
        g.evaluate("l => localStorage.setItem('stripwise.lang', l)", lang)
        g.goto(f"{U}/check?c=Ondansetron+2+mg%2Fml&f=injection&n=1&p=13")
        g.wait_for_selector("[data-testid=other-unit]")
        t = text(g, "[data-testid=other-unit]")
        check(f"{lang}: the question has no English left", not re.search(r"[A-Za-z{}]", t), t)


def stale(b):
    g = page(b, service_workers="block")
    g.goto(f"{U}/check?c=Paracetamol+650+mg&f=tablet")
    g.wait_for_selector("[data-testid=check-tiers] [data-testid=tier-item]")
    g.route("**/data/shards/*", lambda r: (time.sleep(3), r.continue_()))
    g.fill("#c", "Pantoprazole 40 mg")
    g.click("form.card button[type=submit]")
    wrong, right, end = 0, False, time.time() + 8
    while time.time() < end and not right:
        read, shown = g.evaluate("()=>[document.querySelector('[data-testid=check-results] strong')?.innerText ?? '', document.querySelector('[data-testid=check-tiers] [data-testid=descriptor]')?.innerText ?? '']")
        if "Panto" in read:
            wrong += "Paracetamol" in shown
            right = "Panto" in shown
        time.sleep(0.05)
    check("no paracetamol products under pantoprazole while its data loads", wrong == 0, wrong)
    check("pantoprazole's own products follow", right)


QUERIES = [("dolo 650 price", "Dolo 650 Tablet"), ("dolo 650 mg", "Dolo 650 Tablet"), ("Tab. Dolo 650", "Dolo 650 Tablet"), ("T. Dolo 650", "Dolo 650 Tablet"),
           ("dolo 650 mg tablet 15 tablets", "Dolo 650 Tablet"), ("syp calpol", "Calpol"), ("cap. omez 20", "Omez 20mg Capsule"),
           ("amoxicillin 500mg + clavulanic acid 125mg", "Amoxycillin 500mg and Potassium Clavulanate 125mg Tablets IP"), ("paracetamol 1,000 mg", "Paracetamol Tablets IP 1000 Mg")]


def wording(b):
    for q, want in QUERIES:
        g = page(b)
        g.goto(f"{U}/search?q={q.replace('+', '%2B').replace(' ', '+')}")
        try:
            g.wait_for_function("()=>{const r=document.querySelector('[data-testid=result-count]');return r&&!/^Searching/.test(r.innerText)&&document.querySelector('main h3')}", timeout=15000)
        except Exception:
            pass
        names = g.locator("main h3").all_inner_texts()
        check(f"“{q}” leads with {want}", bool(names) and names[0].startswith(want), (g.url, names[:3]))
        g.context.close()


def cards(b):
    g = page(b)
    g.add_init_script("navigator.canShare=undefined;window.open=u=>{window.__u=u;return null}")
    g.goto(f"{U}/p/vd/br-4oid1e")
    g.click("[data-testid=card-open]")
    g.click("[data-testid=card-share]")
    g.wait_for_function("()=>window.__u")
    t = unquote(g.evaluate("()=>window.__u"))
    check("the WhatsApp text names the form and release", "undefined" not in t and "Form and release: tablet, ordinary" in t, t)
    ids = g.evaluate("async()=>Object.values((await (await fetch('/data/shards/vd.json')).json()).g).flatMap(v=>v[4]).filter(i=>i[1]==1).slice(0,11).map(i=>({id:i[0],shard:'vd',n:i[2]}))")
    g.evaluate("l=>localStorage.setItem('stripwise.list.v1',JSON.stringify(l))", ids)
    g.goto(U + "/list")
    g.wait_for_function("()=>document.querySelectorAll('[data-testid=list-item]').length==11")
    g.click("[data-testid=list-card-open]")
    g.wait_for_function("()=>document.querySelectorAll('[data-testid=card-preview]').length==2")
    g.evaluate("()=>document.querySelectorAll('[data-testid=card-text]').forEach(d=>{d.open=true})")
    t = " ".join(g.locator("[data-testid=card-text]").all_inner_texts())
    check("11 saved medicines are on two cards, none left out", all(i["n"] in t for i in ids) and "card 2 of 2" in t, [i["n"] for i in ids if i["n"] not in t])
    names = g.locator("[data-testid=card-download]").evaluate_all("l=>l.map(a=>a.download)")
    check("each card saves under its own name", len(set(names)) == 2, names)
    g.locator("[data-testid=card-share]").nth(1).click()
    g.wait_for_function("()=>window.__u")
    t = unquote(g.evaluate("()=>window.__u"))
    check("the second card's text has its own three medicines", t.count("•") == 3 and "undefined" not in t, t)
    if len(sys.argv) > 2:
        g.locator("[data-testid=card-panel]").nth(1).screenshot(path=sys.argv[2])


def run(f):
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        try:
            f(b)
        except Exception as e:
            check(f"{f.__name__} ran to the end", False, e)
        b.close()


with ThreadPoolExecutor(4) as pool:
    list(pool.map(run, [injections, stale, wording, cards]))
print(f"{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
