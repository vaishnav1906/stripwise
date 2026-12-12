# QA Phase D: 100 end-to-end journeys on the live site, expected outcomes fixed BEFORE running and taken from
# independent sources (third-party pharmacy datasets, the official gazette texts, the official schedule text, the brief).
import sys, json, re, glob, random, time
from playwright.sync_api import sync_playwright
ROOT, Q = sys.argv[1], sys.argv[2]; B = (sys.argv[3] if len(sys.argv) > 3 else "https://stripwise-info.vercel.app").rstrip("/"); random.seed(2026)
exec(open(f"{Q}/e1-crosscheck.py", encoding="utf-8").read().split("# StripWise live groups")[0])
src = open(f"{Q}/e1-crosscheck.py", encoding="utf-8").read(); exec(src[src.index("def same(sw, g):"):src.index("per_product = collections.Counter()")])

J = []  # (id, area, input, expected, fn)
# D1: 40 brand journeys (brands sampled from live data that ALSO appear in the independent datasets; expected = dataset composition)
cands = {}
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, items, *_) in json.load(open(f, encoding="utf-8"))["g"].items():
        for it in items:
            k = norm_name(it[2])
            if it[1] == 1 and k in gt and len(it[2]) < 40: cands[it[2]] = gt[k]
brands = random.sample(sorted(cands), 40)
# D2: banned combinations entered on the Check page; expected = banned warning, no alternatives (official S.O. texts)
BANNED = [("Azithromycin 250 mg + Cefixime 200 mg", "tablet", "S.O. 4422(E)"), ("Amoxycillin 250 mg + Dicloxacillin 250 mg", "capsule", "S.O. 4423(E)"),
          ("Nimesulide 100 mg + Paracetamol 325 mg", "tablet", "S.O. 2394(E) dispersible"), ("Camylofin 25 mg + Paracetamol 300 mg", "tablet", "S.O. 3412(E)"),
          ("Ofloxacin 50 mg/5 ml + Ornidazole 125 mg/5 ml", "suspension", "S.O. 4684(E)"), ("Ofloxacin 50 mg/5 ml + Ornidazole 125 mg/5 ml", "syrup", "S.O. 4684(E)"),
          ("Aceclofenac 50 mg/5 ml + Paracetamol 125 mg/5 ml", "suspension", "S.O. 3408(E)"), ("Escitalopram 10 mg + L-Methylfolate 7.5 mg", "tablet", "S.O. 4456(E)"),
          ("Chlorpheniramine Maleate 4 mg/5 ml + Codeine Phosphate 10 mg/5 ml", "syrup", "S.O. 2398(E)"), ("Haloperidol 5 mg + Trihexyphenidyl 2 mg", "tablet", "G.S.R. 170(E) category"),
          ("Nalidixic Acid 300 mg + Metronidazole 100 mg", "tablet", "G.S.R. 170(E) category"), ("Loperamide 2 mg + Furazolidone 100 mg", "tablet", "G.S.R. 170(E) category")]
# D3: schedule shown on a product page for a generic (official schedule text, oral forms)
SCHED = [("Pantoprazole 40", "H"), ("Azithromycin 500", "H"), ("Cefixime 200", "H1"), ("Levofloxacin 500", "H1"), ("Paracetamol 650", None),
         ("Metformin 500", "G"), ("Telmisartan 40", "H"), ("Montelukast 10", "H"), ("Metoprolol succinate 50", "H"), ("Prednisolone 10", "H")]
# D4: conditions. Restricted (Drugs and Magic Remedies Act / Schedule J subjects): no medicines; everyday: medicines + disclaimer
CONDS = [("diabetes", True), ("blood-pressure", True), ("asthma", True), ("thyroid", True), ("migraine", True),
         ("acidity", False), ("allergy", False), ("constipation", False), ("fungal", False), ("cough", False)]
# D5: language switch and persistence, on 5 pages x 2 languages
LANG_PAGES = ["/", "/conditions", "/check", "/list", "/privacy"]
# D6: household list (5 steps), D7: photo (8), D8: edge cases (5)
PHOTOS = [("storvas-01-original.jpg", "Storvas 10 Tablet"), ("other-dolo-650.jpg", "Dolo 650 Tablet"), ("other-pan-40-gastro-resistant.jpg", "PAN 40 Tablet"),
          ("other-telma-40.jpg", "Telma 40 Tablet"), ("other-thyronorm-50.jpg", "Thyronorm 50mcg Tablet"), ("adv-telma-h.jpg", None), ("adv-storvas-cp-10.jpg", None), ("adv-pan-d.jpg", None)]
IMGDIR = "C:/Users/Admin/AppData/Local/Temp/claude/s/649711126177/scratchpad/rig/img/"

def disp_parse(t):
    """'Paracetamol 650 mg + Caffeine 50 mg' -> {key: '650mg'}"""
    out = {}
    for part in t.split(" + "):
        m = re.match(r"(.*?)\s+([\d.]+\s*(?:mg|mcg|g|iu|%|ml|units?)(?:\s*(?:/\s*[\d.]*\s*ml|w/w|w/v|v/v))?)\s*$", part.strip(), re.I)
        if not m: return None
        out[ing_key(m.group(1))] = m.group(2).replace(" ", "").lower()
    return out

results = []
def rec(i, area, inp, exp, act, ok, note=""):
    results.append({"id": i, "area": area, "input": inp, "expected": exp, "actual": act, "result": "PASS" if ok else "FAIL", "note": note}); print(f"{i:5} {'PASS' if ok else 'FAIL'} {area:10} {str(inp)[:50]:50} | exp {str(exp)[:40]:40} | got {str(act)[:60]}")

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    ctx = b.new_context(viewport={"width": 390, "height": 844}); pg = ctx.new_page()
    ctx.route("https://overpass-api.de/**", lambda r: r.abort())
    n = 0
    for name in brands:
        n += 1; comp, gp = cands[name]
        try:
            pg.goto(B + "/", wait_until="networkidle"); pg.fill("#q", name); pg.keyboard.press("Enter")
            pg.wait_for_selector("[data-testid=brand-card], [data-testid=not-listed]", timeout=30000)
            cards = pg.locator("[data-testid=brand-card]")
            hit = None
            for i in range(min(cards.count(), 8)):
                if norm_name(cards.nth(i).inner_text().split("\n")[0]).startswith(norm_name(name)[:max(4, len(norm_name(name)) - 2)]): hit = i; break
            if hit is None: rec(f"D1-{n:02}", "brand", name, comp, "brand not offered in results", False); continue
            cards.nth(hit).click(); pg.wait_for_selector("[data-testid=descriptor]", timeout=30000)
            shown = pg.locator("[data-testid=descriptor]").first.inner_text().strip()
            sw = disp_parse(shown)
            v = same(sw, gp)[0] if sw else "UNPARSED"
            rec(f"D1-{n:02}", "brand", name, comp, shown, v == "AGREE", v if v != "AGREE" else "")
        except Exception as e: rec(f"D1-{n:02}", "brand", name, comp, f"error {str(e)[:60]}", False)
    for i, (c, form, so) in enumerate(BANNED, 1):
        from urllib.parse import quote
        url = f"{B}/check?c={quote(c, safe='')}&f={form}"
        pg.goto(url, wait_until="networkidle"); pg.wait_for_timeout(800)
        warn = pg.locator("[data-testid=banned-warning]").count(); alts = pg.locator("[data-testid=check-tiers] li, [data-testid=tier-item]").count()
        rec(f"D2-{i:02}", "banned", f"{c} [{form}]", f"banned warning ({so}), no alternatives", f"warning={warn} alternatives={alts}", warn == 1 and alts == 0)
    for i, (q, exp) in enumerate(SCHED, 1):
        try:
            pg.goto(f"{B}/search?q={q.replace(' ', '%20')}", wait_until="networkidle")
            first = pg.locator("[data-testid=generic-results] li a, [data-testid=brand-card]").first; first.click()
            pg.wait_for_selector("[data-testid=schedule-note]", timeout=30000)
            got = pg.get_attribute("[data-testid=schedule-note]", "data-schedule") or None
            got = None if got in ("", "none", "unlisted") else got
            rec(f"D3-{i:02}", "schedule", q, exp or "not listed", got or "not listed", got == exp)
        except Exception as e: rec(f"D3-{i:02}", "schedule", q, exp, f"error {str(e)[:60]}", False)
    for i, (cid, restricted) in enumerate(CONDS, 1):
        pg.goto(f"{B}/conditions/{cid}", wait_until="networkidle")
        r = pg.locator("[data-testid=restricted-condition]").count(); ing = pg.locator("[data-testid=condition-ingredient]").count()
        disc = pg.locator("[data-testid=condition-disclaimer]").count() and pg.locator("[data-testid=see-doctor]").count()
        ok = (r == 1 and ing == 0) if restricted else (r == 0 and ing > 0)
        rec(f"D4-{i:02}", "condition", cid, "no medicines (restricted)" if restricted else "medicines + disclaimer", f"restricted={r} ingredients={ing} disclaimer={bool(disc)}", ok and bool(disc))
    k = 0
    for lang, word in [("hi", "हि"), ("mr", "म")]:
        for path in LANG_PAGES:
            k += 1; c2 = b.new_context(viewport={"width": 390, "height": 844}); q2 = c2.new_page()
            q2.goto(B + path, wait_until="networkidle"); q2.locator("[data-testid=lang-switch] button", has_text=word).first.click(); q2.wait_for_timeout(500)
            q2.reload(wait_until="networkidle")
            hl = q2.evaluate("() => document.documentElement.lang"); body = q2.locator("main").inner_text()
            raw = re.findall(r"\b[a-z]+\.[a-zA-Z]+\.[a-zA-Z.]+\b", body); dev = len(re.findall(r"[\u0900-\u097F]", body))
            eng = [l for l in body.split("\n") if len(re.findall(r"\b(the|your|you|and|we|this|here|with|of|to|on|is|it)\b", l)) >= 2]
            rec(f"D5-{k:02}", "language", f"{path} -> {lang}", f"lang={lang} after reload, interface in {lang}, no raw keys", f"lang={hl} devanagari_chars={dev} english_sentences={len(eng)} e.g. {eng[:1]}", hl.startswith(lang) and dev > 20 and not raw and not eng)
            c2.close()
    # D6 household list
    c3 = b.new_context(viewport={"width": 390, "height": 844}); q3 = c3.new_page()
    def add(qs):
        q3.goto(f"{B}/search?q={qs}", wait_until="networkidle"); q3.locator("[data-testid=brand-card]").first.click(); q3.wait_for_selector("[data-testid=add-to-list]"); q3.click("[data-testid=add-to-list]"); q3.wait_for_timeout(500)
    add("Dolo%20650"); q3.goto(B + "/list", wait_until="networkidle"); c1 = q3.locator("[data-testid=list-item]").count()
    rec("D6-01", "list", "add Dolo 650", "1 item on My medicines", c1, c1 == 1)
    add("Telma%2040"); q3.goto(B + "/list", wait_until="networkidle"); c2n = q3.locator("[data-testid=list-item]").count()
    rec("D6-02", "list", "add Telma 40", "2 items", c2n, c2n == 2)
    q3.reload(wait_until="networkidle"); c3n = q3.locator("[data-testid=list-item]").count()
    rec("D6-03", "list", "reload", "still 2 items (kept on device)", c3n, c3n == 2)
    tot = q3.locator("[data-testid=list-totals]").count(); rec("D6-04", "list", "totals", "monthly totals shown", tot, tot == 1)
    try:
        q3.locator("[data-testid=list-item]").first.locator("button", has_text=re.compile("remove|हटाएँ|काढा", re.I)).first.click(); q3.wait_for_timeout(500)
        c4 = q3.locator("[data-testid=list-item]").count(); rec("D6-05", "list", "remove one", "1 item left", c4, c4 == 1)
    except Exception as e: rec("D6-05", "list", "remove one", "1 item left", f"no remove control found: {str(e)[:50]}", False)
    c3.close()
    # D7 photo -> confirm -> compare
    for i, (img, brand) in enumerate(PHOTOS, 1):
        c4 = b.new_context(viewport={"width": 390, "height": 844}); q4 = c4.new_page(); posts = []
        q4.on("request", lambda r: posts.append(r.method) if r.method != "GET" else None)
        try:
            q4.goto(B + "/photo", wait_until="networkidle"); q4.set_input_files("[data-testid=photo-input]", IMGDIR + img)
            q4.wait_for_selector("[data-testid=photo-result], [data-testid=photo-nothing]", timeout=240000)
            if brand:
                ok = q4.locator("[data-testid=confirm-brand]").count() == 1 and brand.lower() in q4.locator("[data-testid=confirm-name]").inner_text().lower()
                if ok: q4.click("[data-testid=confirm-yes]"); q4.wait_for_selector("[data-testid=tiers], [data-testid=product-page]", timeout=30000)
                got = q4.locator("[data-testid=confirm-name]").inner_text() if q4.locator("[data-testid=confirm-name]").count() else "no confirmation"
                rec(f"D7-{i:02}", "photo", img, f"asks 'Is this {brand}?' then compares", f"{got[:40]} -> {q4.url.replace(B, '')[:40]}", ok and "/medicine" in q4.url or ok and q4.locator("[data-testid=tiers]").count() > 0)
            else:
                conf = q4.locator("[data-testid=confirm-brand]").count()
                q4.click("[data-testid=photo-continue]") if q4.locator("[data-testid=photo-continue]").count() else None
                q4.wait_for_timeout(2500)
                rec(f"D7-{i:02}", "photo", img, "no single-drug brand confirmed; combination checked as a whole", f"confirm={conf} url={q4.url.replace(B, '')[:60]}", conf == 0)
        except Exception as e: rec(f"D7-{i:02}", "photo", img, brand, f"error {str(e)[:60]}", False)
        c4.close()
    # D8 edge cases
    for i, (q, exp, check) in enumerate([("", "stays on a usable page, no crash", lambda: True),
                                         ("xqzv kkkk", "'not in our list' message, no invented medicine", lambda: pg.locator("[data-testid=not-listed]").count() == 1 and pg.locator("[data-testid=brand-card]").count() == 0),
                                         ("a" * 500, "no crash, no results", lambda: pg.locator("[data-testid=brand-card]").count() == 0),
                                         ("<img src=x onerror=alert(1)>", "text shown as text, no script", lambda: pg.evaluate("() => document.querySelectorAll('img[src=x]').length") == 0 and pg.locator("[data-testid=not-listed]").count() == 1),
                                         ("paracetamol' OR 1=1 --", "no crash", lambda: True)], 1):
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:60])); pg.on("dialog", lambda d: (errs.append("DIALOG"), d.dismiss()))
        pg.goto(f"{B}/search?q={json.dumps(q)[1:-1].replace(' ', '%20').replace('#', '%23')}", wait_until="networkidle"); pg.wait_for_timeout(1500)
        ok = check() and not errs
        rec(f"D8-{i:02}", "edge", q[:30], exp, f"errors={errs[:2]}", ok)
    b.close()
json.dump(results, open(f"{Q}/evidence/D-journeys.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
from collections import Counter
print("\nTOTAL", len(results), Counter(r["result"] for r in results), {a: f"{sum(1 for r in results if r['area']==a and r['result']=='PASS')}/{sum(1 for r in results if r['area']==a)}" for a in dict.fromkeys(r["area"] for r in results)})
