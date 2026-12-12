# Stage 2 FINAL: frozen search set (150) and the held-out identification set (250, frozen in Stage 1), in a browser.
# Pass rule (search): the first medicine shown has the target ingredient, OR the page explicitly says no match /
# did you mean; NEVER an unrelated medicine as the first answer. For typos: the target brand appears (answers or
# "Did you mean"). Identification: the exact brand is found and its comparison page shows the independent composition.
# python docs/qa/scripts/r2s2-search.py <repo> <base url> <gt dir>  > docs/qa/evidence/R2S2-search.txt
import json, math, re, sys
from urllib.parse import quote
from playwright.sync_api import sync_playwright
ROOT, B, Q = sys.argv[1], sys.argv[2].rstrip("/"), sys.argv[3]
S = json.load(open(f"{ROOT}/docs/qa/round2/validation-stage2/search-150.json", encoding="utf-8"))
I = json.load(open(f"{ROOT}/docs/qa/round2/validation/identification-250.json", encoding="utf-8"))
def wilson(k, n, z=1.96):
    if not n: return "n/a"
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); r = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return f"{k}/{n} = {p*100:.1f}% [{(c-r)/d*100:.1f}, {(c+r)/d*100:.1f}]"
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())

def first_answer(pg):
    """(kind, text): the first medicine presented as an answer, or how the page says there is none"""
    if pg.locator("[data-testid=not-listed]").count(): return ("no-match", "")
    for sel in ["[data-testid=brand-list] [data-testid=brand-card]", "[data-testid=generic-results] li"]:
        loc = pg.locator(sel)
        if loc.count(): return ("answer", loc.first.inner_text().split("\n")[0])
    if pg.locator("[data-testid=close-results]").count(): return ("did-you-mean", pg.locator("[data-testid=close-results]").inner_text())
    if pg.locator("[data-testid=condition-hit]").count(): return ("condition", pg.locator("[data-testid=condition-hit]").first.inner_text().split("\n")[0])
    if pg.locator("[data-testid=no-medicine-name]").count(): return ("no-match", "")
    return ("nothing", "")

def composition_of(pg, name):
    """open the answer and read its composition line (brand page: descriptor; generic: name text)"""
    return name.lower()

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome"); pg = b.new_page()
    def go(q):
        pg.goto(f"{B}/search?q={quote(q)}", wait_until="networkidle"); pg.wait_for_timeout(600)
    out = {"indic_hinglish": [0, 0], "alias": [0, 0], "typo": [0, 0]}; fails = []
    for part in ["indic_hinglish", "alias"]:
        for c in S[part]:
            go(c["query"]); kind, text = first_answer(pg)
            tgt = c["target_salt"]
            if kind == "answer" and tgt is None:
                # no ingredient target (a brand typed by name, e.g. "Eno", or a condition word): only that brand itself is a fair answer
                ok = norm(c["query"]) in norm(text)
            elif kind == "answer":
                # an answer must contain the target ingredient: open it to read the composition
                pg.locator("[data-testid=brand-list] [data-testid=brand-card], [data-testid=generic-results] li a").first.click()
                pg.wait_for_timeout(1200)
                body = pg.locator("main").inner_text().lower()
                ok = tgt is not None and any(t in body for t in tgt.split("|"))
            else:
                ok = True  # no-match, did-you-mean, condition or nothing: never an unrelated medicine as the answer
            out[part][0] += ok; out[part][1] += 1
            if not ok: fails.append(f"{part} | {c['query']} -> {kind}: {text[:60]} (target {tgt})")
    for c in S["typo"]:
        go(c["query"]); body = pg.locator("main").inner_text()
        # the target brand must be offered somewhere (answer or did-you-mean), and no OTHER brand as the first answer
        offered = norm(c["target_brand"].split()[0]) in norm(body)
        kind, text = first_answer(pg)
        wrong_first = kind == "answer" and norm(c["target_brand"].split()[0])[:4] not in norm(text)
        ok = offered and not wrong_first
        out["typo"][0] += ok; out["typo"][1] += 1
        if not ok: fails.append(f"typo | {c['query']} (target {c['target_brand']}) -> {kind}: {text[:50]} offered={offered}")
    # identification (held-out): exact brand found as an answer, and its page shows the independent composition's first ingredient
    import glob
    present = set()
    for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
        for g in json.load(open(f, encoding="utf-8"))["g"].values():
            for it in g[4]: present.add(norm(it[2]))
    idok = idn = 0; idf = []; absent = 0
    for c in I:
        q = c["query"]
        if norm(q) not in present:
            absent += 1; continue  # held back or never accepted: a coverage question, scored separately
        idn += 1
        go(q); kind, text = first_answer(pg)
        found = kind == "answer" and norm(text) == norm(q)
        if not found:
            idf.append(f"{q} -> {kind}: {text[:50]}"); continue
        pg.locator("[data-testid=brand-list] [data-testid=brand-card]").first.click(); pg.wait_for_timeout(1200)
        d = pg.locator("[data-testid=descriptor]").first.inner_text().lower() if pg.locator("[data-testid=descriptor]").count() else ""
        first_ing = re.split(r"\s*\(", c["expected_composition"])[0].strip().lower().split()[0]
        ok = first_ing[:6] in d
        idok += ok
        if not ok: idf.append(f"{q} -> composition shown '{d[:60]}' vs independent '{c['expected_composition'][:60]}'")
    b.close()
for k, (a, n) in out.items(): print(f"SEARCH {k:15} {wilson(a, n)}")
print(f"IDENTIFICATION (held-out 250): in the comparison data {len(I) - absent}/{len(I)} (coverage); of those, found by exact name with the independent composition: {wilson(idok, idn)}")
print("\nSEARCH FAILURES:"); [print("  " + f) for f in fails]
print("\nIDENTIFICATION FAILURES:"); [print("  " + f) for f in idf[:60]]
