# Stage 2: frozen language set (15 pages x hi/mr). Pass = <html lang> matches, Devanagari text present, no English
# sentence (two or more English function words on one line) in <main>, no raw translation key.
# python docs/qa/scripts/r2s2-language.py <repo> <base url>  > docs/qa/evidence/R2S2-language.txt
import json, re, sys
from playwright.sync_api import sync_playwright
ROOT, B = sys.argv[1], sys.argv[2].rstrip("/")
cases = json.load(open(f"{ROOT}/docs/qa/round2/validation-stage2/language-30.json", encoding="utf-8"))["cases"]
FUNC = re.compile(r"\b(the|your|you|and|we|this|here|with|of|to|on|is|it|for|our|can|isn't|don't|not)\b", re.I)
ok = 0
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for c in cases:
        ctx = b.new_context(viewport={"width": 390, "height": 844}); ctx.add_init_script(f"localStorage.setItem('stripwise.lang', '{c['lang']}')")
        pg = ctx.new_page(); pg.goto(B + c["path"], wait_until="networkidle"); pg.wait_for_timeout(800)
        hl = pg.evaluate("() => document.documentElement.lang"); body = pg.locator("main").inner_text()
        eng = [l.strip() for l in body.split("\n") if len(FUNC.findall(l)) >= 2]
        raw = re.findall(r"\b[a-z]+\.[a-zA-Z]+\.[a-zA-Z.]+\b", body); dev = len(re.findall(r"[ऀ-ॿ]", body))
        good = hl.startswith(c["lang"]) and dev > 20 and not eng and not raw
        ok += good
        print(f"{'PASS' if good else 'FAIL'} {c['lang']} {c['path']:42} devanagari={dev} english_lines={len(eng)} {eng[:2]}")
        ctx.close()
    b.close()
print(f"\nTOTAL {ok}/{len(cases)}")
