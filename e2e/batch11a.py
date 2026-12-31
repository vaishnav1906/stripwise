"""QA batch 11A: insulins kept apart by strength per ml, inhalers in search and Check, wrong "tablet" labels, a more
cautious schedule headline, and the price month beside the saving. Usage: python e2e/batch11a.py <url> [screenshot folder]"""
import json, re, sys
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

U = sys.argv[1].rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'}  {name}{'' if ok else '  :: ' + str(detail)[:400]}", flush=True)


def text(g, s):
    return re.sub(r"\s+", " ", g.locator(s).first.inner_text())


def shot(g, name):
    if SHOTS:
        g.screenshot(path=f"{SHOTS}/{name}.png", full_page=True)


def lang(g, code):
    g.evaluate("l => localStorage.setItem('stripwise.lang', l)", code)
    g.reload()


def insulin(g):
    # the links and lists people already have: the products moved to other data files
    g.goto(f"{U}/p/8o/br-1fz8838")
    g.wait_for_selector("[data-testid=tiers]")
    t = text(g, "[data-testid=product-page]")
    check("Recosulin M 30 opens from its old address", "Recosulin M 30" in t, t)
    check("its composition states 100 IU per ml", "30 % of 100 iu/ml" in t, t)
    check("no 40 IU/ml insulin is listed with it", not re.search(r"40\s*IU", t, re.I), t)
    check("insulin keeps its caution", g.locator("[data-testid=caution-banner]").count() == 1)
    shot(g, "recosulin")
    g.goto(f"{U}/p/8o/br-13s3pr9")
    g.wait_for_selector("[data-testid=no-strength]")
    for code in ("en", "hi", "mr"):
        lang(g, code)
        g.wait_for_selector("[data-testid=no-strength]")
        gone = [x for x in ("tier2", "tier3", "tier-item", "no-alternatives", "best-deal", "store-link", "saving-method") if g.locator(f"[data-testid={x}]").count()]
        check(f"{code}: an insulin with no stated strength says so and is compared with nothing", not gone, gone)
        if code != "en":
            left = re.findall(r"[A-Za-z]{3,}", text(g, "[data-testid=no-strength]"))
            check(f"{code}: no English left in it", not left, left)
        shot(g, f"no-strength-{code}")
    lang(g, "en")
    g.goto(f"{U}/m/ja-1643")
    g.wait_for_selector("[data-testid=per-unit]")
    t = text(g, "main")
    check("the official glargine pen is an injection, priced per ml, with insulin's caution", "insulin glargine 100 iu/ml" in t.lower() and "per ml" in t and "injection" in t.lower() and "doctor" in t.lower(), t)


def inhalers(g):
    for q, want in (("asthalin inhaler", "Asthalin 100mcg Inhaler"), ("budecort inhaler", "Budecort 200 Inhaler"), ("budecort respules", "Budecort 0.5mg Respules")):
        g.goto(f"{U}/search?q={q}")
        g.wait_for_selector(f"text={want}")
        t = text(g, "main")
        check(f"'{q}' finds {want}", "isn't in our list" not in t, t)
        if q.startswith("asthalin"):
            shot(g, "asthalin")
    g.goto(f"{U}/search?q=salbutamol inhaler")
    g.wait_for_selector("[data-testid=medicine-card]")
    names = g.locator("[data-testid=medicine-card] h3").all_inner_texts()
    check("'salbutamol inhaler' lists the official one", "Salbutamol Inhalation IP 100mcg" in names, names)
    g.goto(f"{U}/check")
    g.select_option("#f", "inhaler")
    g.fill("#c", "Salbutamol 100 mcg")
    check("Check asks how many puffs", "Puffs" in text(g, "form.card"), text(g, "form.card"))
    g.fill("#n", "200")
    g.fill("#p", "160")
    g.click("form.card button[type=submit]")
    g.wait_for_selector("[data-testid=check-match]")
    t = text(g, "[data-testid=check-results]")
    check("Check finds the official inhaler and the brands", "Salbutamol Inhalation IP 100mcg" in t and "Asthalin 100mcg Inhaler" in t, t)
    check("the saving is per dose, with the official price's date", "per dose" in t and "Compared with the official price of" in t, t)
    shot(g, "check-inhaler")
    for code in ("hi", "mr"):
        lang(g, code)
        g.wait_for_selector("[data-testid=check-match]")
        left = re.findall(r"[A-Za-z]{3,}", text(g, "label[for=n]") + g.locator("#f option[value=inhaler]").inner_text())
        check(f"{code}: the inhaler choice has no English left", not left, left)


def labels(g):
    for path, name, form in (("/p/aa/br-1x4mfsl", "Byetta", "injection"), ("/m/ja-1186", "Cyclosporin", "capsule"), ("/m/ja-6050", "Knee Cap", "other"), ("/m/ja-5017", "Needle 26G", "other")):
        old = json.loads(g.request.get(f"{U}/data/moved.json").text())["moved"]
        g.goto(U + path.replace("/aa/", f"/{old.get('br-1x4mfsl', 'aa')}/"))
        g.wait_for_selector("h1")
        g.wait_for_function("n => document.querySelector('h1')?.innerText.includes(n)", arg=name)
        t = text(g, "main")
        check(f"{name} is not called a tablet but {form}", form in t.lower() and not re.search(r"\btablets?\b", t.lower()), t)
        if path.startswith("/m/ja-5") or path.startswith("/m/ja-6"):
            check(f"{name} has no prescription note and no 'ingredients'", g.locator("[data-testid=schedule-note]").count() == 0 and "26000" not in t and "Composition" not in t, t)
            shot(g, name.replace(" ", "-"))


def headline(g):
    g.goto(f"{U}/p/vd/br-4oid1e")
    g.wait_for_selector("[data-testid=best-deal]")
    t = text(g, "[data-testid=best-deal]")
    check("the price month stands beside the saving", "at Nov 2022 prices, not today's" in t, t)
    n = text(g, "[data-testid=schedule-note]")
    check("the headline doesn't read as permission", "Check the label: this may need a prescription" in n and "Not on the prescription schedules" not in n, n)
    shot(g, "dolo-en")
    for code in ("hi", "mr"):
        lang(g, code)
        g.wait_for_selector("[data-testid=best-deal]")
        left = re.findall(r"[A-Za-z]{3,}", text(g, "[data-testid=saving-date]") + text(g, "[data-testid=schedule-note] .sched-head"))
        check(f"{code}: neither has English left", not left, left)
        shot(g, f"dolo-{code}")
    wide = g.evaluate("() => document.documentElement.scrollWidth - innerWidth")
    check("nothing runs off a phone's screen", wide <= 0, wide)


def run(part):
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome")
        g = b.new_context(viewport={"width": 390, "height": 844}).new_page()
        g.set_default_timeout(20000)
        try:
            part(g)
        except Exception as e:
            check(f"{part.__name__} ran to the end", False, e)
        b.close()


with ThreadPoolExecutor(4) as ex:
    list(ex.map(run, (insulin, inhalers, labels, headline)))
print(f"{sum(results)}/{len(results)} passed")
sys.exit(0 if results and all(results) else 1)
