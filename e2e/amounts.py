"""Unusual amounts, wrong numbers, price warnings, thyroxine's label, and mg/mcg in search, in the real app (QA batch 5A).
  python e2e/amounts.py http://localhost:4173 [screenshot folder]"""
import json, re, sys
from playwright.sync_api import sync_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
rows = []
def check(name, ok, detail=""):
    rows.append(bool(ok)); print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail != "" else ""), flush=True)

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
    pg = ctx.new_page(); pg.set_default_timeout(15000)
    errors = []; pg.on("pageerror", lambda e: errors.append(str(e)))
    T = lambda s: re.sub(r"\s+", " ", pg.locator(s).first.inner_text())
    has = lambda s: pg.locator(s).count() > 0
    shot = lambda n: SHOTS and pg.screenshot(path=f"{SHOTS}/5a-{n}.png")
    stored = lambda: json.loads(pg.evaluate("localStorage.getItem('stripwise.list.v1')"))[0]
    def my_list(item):
        pg.goto(BASE + "/about"); pg.evaluate("l => localStorage.setItem('stripwise.list.v1', JSON.stringify(l))", [item])
        pg.goto(BASE + "/list"); pg.wait_for_selector("[data-testid=list-item] [data-testid=choice] option:nth-child(2):not([disabled])", state="attached")

    # ---- My list: 100 tablets a day
    dolo = {"id": "br-4oid1e", "shard": "vd"}
    my_list({**dolo, "perMonth": 3000})
    check("My list: 3000 a month is asked about as 100 a day", "100 a day" in T("[data-testid=amount-check]"), T("[data-testid=amount-check]")[:70])
    check("My list: no rupee total or saving before the answer", "₹" not in T("[data-testid=list-totals]") and "₹" not in T("[data-testid=item-monthly]"), T("[data-testid=list-totals]")[:80])
    shot("list-ask")
    pg.click("[data-testid=amount-yes]")
    # changed on purpose in batch 6A: the cost appears after confirming, a saving never does above 10 a day
    check("My list: after confirming, the cost appears", "₹" in T("[data-testid=list-totals]") and not has("[data-testid=amount-check]"))
    pg.select_option("[data-testid=choice]", "generic")
    words = (T("[data-testid=list-totals]") + " " + T("[data-testid=item-monthly]")).lower()
    check("My list: but no saving, even with the cheaper option chosen", not any(w in words for w in ("less", "save", "saving")) and "₹" in words, words[:160])
    check("My list: and it says the app can't judge the amount", "can't tell whether that is safe" in T("[data-testid=amount-confirmed]"))
    pg.reload(); pg.wait_for_selector("[data-testid=amount-confirmed]")
    check("My list: the answer is remembered", not has("[data-testid=amount-check]"))
    pg.fill("[data-testid=per-month]", "3300"); pg.wait_for_selector("[data-testid=amount-check]")
    check("My list: a different high amount is asked about again", "110 a day" in T("[data-testid=amount-check]"))
    pg.fill("[data-testid=per-month]", "60")
    check("My list: an ordinary amount is not asked about", not has("[data-testid=amount-check]") and not has("[data-testid=amount-confirmed]") and "₹" in T("[data-testid=item-monthly]"))

    # ---- My list: "Custom amount" starts empty (batch 6A; it used to fill in 30)
    my_list(dolo)
    pg.select_option("[data-testid=frequency]", "custom")
    check("My list: a custom amount starts empty", pg.input_value("[data-testid=per-month]") == "" and "perMonth" not in stored() and "₹" not in T("[data-testid=item-monthly]"), T("[data-testid=item-monthly]"))
    pg.locator("[data-testid=per-month]").press_sequentially("60")
    check("My list: and is used once typed", stored().get("perMonth") == 60 and "₹" in T("[data-testid=item-monthly]"))

    # ---- My list: wrong numbers never erase what was saved
    pg.fill("[data-testid=per-month]", "-5")
    check("My list: a negative amount is explained", "more than 0" in T("[data-testid=number-error]") and "60" in T("[data-testid=number-error]"), T("[data-testid=number-error]"))
    check("My list: and the saved amount stays", stored().get("perMonth") == 60 and has("[data-testid=per-month]"), stored())
    pg.fill("[data-testid=per-month]", "")
    check("My list: emptying the box to retype keeps the box and the amount", has("[data-testid=per-month]") and stored().get("perMonth") == 60)
    pg.locator("[data-testid=per-month]").press_sequentially("90")
    check("My list: the new amount is then saved", stored().get("perMonth") == 90)
    pg.fill("[data-testid=your-price]", "30"); pg.fill("[data-testid=your-price]", "-3")
    check("My list: a negative price is explained and not saved", has("[data-testid=number-error]") and stored().get("yourPrice") == 30, stored())
    pg.fill("[data-testid=your-price]", "")
    check("My list: the optional price can still be cleared", "yourPrice" not in stored() and not has("[data-testid=number-error]"))
    pg.fill("[data-testid=your-qty]", "1.5"); pg.locator("[data-testid=your-qty]").blur()
    check("My list: half a tablet in a pack is explained", "whole number" in T("[data-testid=number-error]") and "yourQty" not in stored())

    # ---- the calculator on a medicine's page
    pg.goto(BASE + "/m/ja-28"); pg.wait_for_selector("[data-testid=tier-item]")
    box = pg.locator("[data-testid=calculator] input")
    box.nth(0).fill("100"); box.nth(1).fill("10"); box.nth(2).fill("100")
    check("Calculator: 100 tramadol a day is asked about", "100 a day" in T("[data-testid=amount-check]"))
    check("Calculator: the per-tablet difference shows, no monthly or yearly saving", "less per" in T("[data-testid=savings-result]") and "a month" not in T("[data-testid=savings-result]"))
    check("Calculator: nor in the list of brands below", not any("a month" in x for x in pg.locator("[data-testid=saving]").all_inner_texts()))
    shot("calculator-ask")
    pg.click("[data-testid=amount-yes]")
    check("Calculator: after confirming, the monthly cost and no monthly saving", "₹30,000" in T("[data-testid=amount-confirmed]") and "a month" not in T("[data-testid=savings-result]"), T("[data-testid=amount-confirmed]"))
    check("Calculator: nor in the list of brands", not any("a month" in x for x in pg.locator("[data-testid=saving]").all_inner_texts()))
    box.nth(2).fill("2")
    check("Calculator: 2 a day is not asked about", not has("[data-testid=amount-check]") and "a month" in T("[data-testid=savings-result]"))
    for i, bad, word in ((0, "-5", "more than 0"), (1, "1.5", "whole number"), (2, "-2", "more than 0")):
        old = box.nth(i).input_value(); box.nth(i).fill(bad); box.nth(i).blur()
        check(f"Calculator: {bad} in box {i + 1} is explained", has("[data-testid=number-error]") and word in T("[data-testid=number-error]") and box.nth(i).get_attribute("aria-invalid") == "true")
        box.nth(i).fill(old)
    box.nth(2).fill(""); box.nth(2).press_sequentially("0")
    check("Calculator: typing 0 on the way to 0.5 isn't called a mistake", not has("[data-testid=number-error]"))

    # ---- Check, by link
    pg.goto(BASE + "/check?c=Paracetamol 650 mg&f=tablet&n=10&p=30&d=100"); pg.wait_for_selector("[data-testid=check-match]")
    check("Check: 100 a day in a link is asked about", "100 a day" in T("[data-testid=amount-check]") and "a month" not in T("[data-testid=savings-result]"))
    pg.click("[data-testid=amount-yes]")
    check("Check: after confirming, the monthly cost and no monthly saving", "₹9,000" in T("[data-testid=amount-confirmed]") and not any("a month" in x for x in pg.locator("[data-testid=savings-result]").all_inner_texts() + pg.locator("[data-testid=saving]").all_inner_texts()), T("[data-testid=amount-confirmed]"))
    pg.goto(BASE + "/check?c=Paracetamol 125 mg/5 ml&f=syrup&n=60&p=60&d=15"); pg.wait_for_selector("[data-testid=check-results]")
    check("Check: 15 ml of a syrup a day is not asked about", not has("[data-testid=amount-check]"))

    # ---- price warnings
    pg.goto(BASE + "/p/cn/br-1kyw73x"); pg.wait_for_selector("[data-testid=tier-item]")
    check("Genlide: its own suspicious price carries a warning", has("[data-testid=own-price-warning]"))
    def flagged(): return {r.get_attribute("data-id") for r in pg.locator("[data-testid=tier-item]").all() if r.locator("[data-testid=unusual-price]").count()}
    here = flagged(); check("Genlide: the other suspicious prices carry one too, though they are dearer", len(here) >= 10, len(here))
    check("Genlide: the page says what 'unusually low' means", "quarter" in T("[data-testid=unusual-rule]"))
    shot("genlide")
    pg.goto(BASE + "/m/ja-20"); pg.wait_for_selector("[data-testid=tier-item]")
    there = flagged(); check("Nimesulide's page warns about the same products", there - {"br-1kyw73x"} == here, f"{len(there)} there, {len(here)} here")
    pg.goto(BASE + "/check?c=Nimesulide 100 mg&f=tablet"); pg.wait_for_selector("[data-testid=tier-item]")
    check("Check warns about them as well", flagged() == there, len(flagged()))
    pg.goto(BASE + "/p/vd/br-4oid1e"); pg.wait_for_selector("[data-testid=best-deal]")
    check("Dolo 650: an ordinary price has no warning", not has("[data-testid=own-price-warning]"))

    # ---- thyroxine's label, and strengths in the other unit
    for q, want in (("levothyroxine 0.05mg", "Thyroxine Sodium Tablets IP 50mcg"), ("thyroxine 0.05 mg", "Thyroxine Sodium Tablets IP 50mcg"), ("digoxin 250mcg", "Digoxin Tablets IP 0.25 mg"), ("folic acid 5000 mcg", "Folic Acid Tablets IP 5 mg")):
        pg.goto(BASE + f"/search?q={q}"); pg.wait_for_selector("[data-testid=medicine-card]")
        check(f"Search: {q} finds {want}", want in T("[data-testid=medicine-card]"))
        if "thyrox" in q: check(f"Search: {q}: labelled a thyroid hormone, not anti-thyroid", "Thyroid hormone" in T("[data-testid=medicine-card]") and "Anti-Thyroid" not in T("main"))
    pg.goto(BASE + "/search?q=thyronorm 0.05mg"); pg.wait_for_selector("[data-testid=brand-results] [data-testid=brand-card]")
    names = [x.split("\n")[0] for x in pg.locator("[data-testid=brand-results] [data-testid=brand-card]").all_inner_texts()]
    check("Search: thyronorm 0.05mg finds Thyronorm 50mcg and no other strength", names and all("50mcg" in n and "150" not in n and "250" not in n for n in names), names)

    # ---- the new wording in Hindi and Marathi
    for lang, code in (("hi", "क्या यह सही है"), ("mr", "हे बरोबर आहे का")):
        pg.evaluate("l => localStorage.setItem('stripwise.lang', l)", lang); my_list({**dolo, "perMonth": 3000})
        check(f"My list asks in {lang}", code in T("[data-testid=amount-check]"))
    check("no page errors", not errors, errors[:2])
    b.close()
print(f"\n{sum(rows)}/{len(rows)} passed"); sys.exit(0 if all(rows) else 1)
