# Stage 3: the frozen search-safety-100 set in a browser (60 one-letter typos of held-out brands + 20 Hindi + 20 Marathi).
# Typos pass when the target brand is offered (answers or "Did you mean") and no OTHER brand is the first answer.
# Indic queries pass when the first answer contains an expected ingredient, or (expected null / any query) the page
# gives a condition, did-you-mean or no-match instead of a medicine; NEVER an unrelated medicine first.
# python docs/qa/scripts/r2s3-search-safety.py <repo> <base url> > docs/qa/evidence/R2S3-search-safety.txt
import json, math, re, sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright
ROOT, B = sys.argv[1], sys.argv[2].rstrip("/")
V = f"{ROOT}/docs/qa/round2/validation-stage3"
S = json.load(open(f"{V}/search-safety-100.json", encoding="utf-8"))
E = json.load(open(f"{V}/search-safety-indic-expected.json", encoding="utf-8"))
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
def wilson(k, n, z=1.96):
    if not n: return "n/a"
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); r = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return f"{k}/{n} = {p*100:.1f}% [95% CI {(c-r)/d*100:.1f}, {(c+r)/d*100:.1f}]"
def first_answer(pg):
    if pg.locator("[data-testid=not-listed]").count(): return ("no-match", "")
    for sel in ["[data-testid=brand-list] [data-testid=brand-card]", "[data-testid=generic-results] li"]:
        loc = pg.locator(sel)
        if loc.count(): return ("answer", loc.first.inner_text().split("\n")[0])
    if pg.locator("[data-testid=close-results]").count(): return ("did-you-mean", pg.locator("[data-testid=close-results]").inner_text())
    if pg.locator("[data-testid=condition-hit]").count(): return ("condition", pg.locator("[data-testid=condition-hit]").first.inner_text().split("\n")[0])
    if pg.locator("[data-testid=no-medicine-name]").count(): return ("no-match", "")
    return ("nothing", "")
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome"); pg = b.new_page()
    def go(q):
        pg.goto(f"{B}/search?q={quote(q)}", wait_until="networkidle"); pg.wait_for_timeout(600)
    res = {}; fails = []
    ok_n = 0
    for c in S["typo"]:
        go(c["query"]); body = pg.locator("main").inner_text()
        tw = norm(c["target_brand"].split()[0])
        offered = tw in norm(body)
        kind, text = first_answer(pg)
        wrong_first = kind == "answer" and tw[:4] not in norm(text)
        ok = offered and not wrong_first; ok_n += ok
        if not ok: fails.append(f"typo [{c['kind']}] {c['query']} (target {c['target_brand']}) -> {kind}: {text[:50]} offered={offered}")
    res["typo"] = (ok_n, len(S["typo"]))
    for part, exp in [("hindi", E["hindi"]), ("marathi", E["marathi"])]:
        k = 0
        for q in S[part]:
            go(q); kind, text = first_answer(pg); tgt = exp[q]
            if kind == "answer":
                if tgt is None: ok = False
                else:
                    pg.locator("[data-testid=brand-list] [data-testid=brand-card], [data-testid=generic-results] li a").first.click(); pg.wait_for_timeout(1200)
                    body = pg.locator("main").inner_text().lower(); ok = any(t in body for t in tgt.split("|"))
            else: ok = True
            k += ok
            if not ok: fails.append(f"{part} | {q} -> {kind}: {text[:60]} (expected {tgt})")
        res[part] = (k, len(S[part]))
    b.close()
for part, (k, n) in res.items(): print(f"{part:8} {wilson(k, n)}")
print("\nfailures:"); [print(" ", f) for f in fails]
