"""Release A: the live lookup never compares a banned or under-review composition (pharmacy listings are a fixture;
no third party is called). python e2e/live-lookup-bans.py http://localhost:4173"""
import json, sys
from playwright.sync_api import sync_playwright
B = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173").rstrip("/")
MATCHES = [
    {"brand": "Rofica 25 Tablet", "composition": "Rofecoxib (25mg)", "pack": "10 Tablet Strip", "listedPrice": 40, "listedPerUnit": 4, "url": "https://example.invalid/1", "source": "TestPharmacy"},
    {"brand": "Ladex 200mg Tablet DT", "composition": "Nimesulide (200mg) dispersible", "pack": "10 Tablet Strip", "listedPrice": 30, "listedPerUnit": 3, "url": "https://example.invalid/2", "source": "TestPharmacy"},
    {"brand": "Nise Plus Tablet", "composition": "Nimesulide (100mg) + Paracetamol (325mg) dispersible", "pack": "10 Tablet Strip", "listedPrice": 30, "listedPerUnit": 3, "url": "https://example.invalid/4", "source": "TestPharmacy"},
    {"brand": "Calpol 650 Tablet", "composition": "Paracetamol (650mg)", "pack": "15 Tablet Strip", "listedPrice": 33, "listedPerUnit": 2.2, "url": "https://example.invalid/3", "source": "TestPharmacy"},
]
def answer(route):
    url = route.request.url
    if "status=1" in url: body = json.dumps({"type": "status", "enabled": True}) + "\n"
    else: body = json.dumps({"type": "result", "status": "ok", "source": "TestPharmacy", "at": "2026-12-17T10:00:00Z", "matches": MATCHES}) + "\n"
    route.fulfill(status=200, content_type="application/x-ndjson", body=body)
fails = []
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome"); ctx = b.new_context(); ctx.route("**/api/lookup**", answer); pg = ctx.new_page()
    pg.goto(B + "/lookup?q=zzqtest", wait_until="networkidle")
    pg.click("[data-testid=live-start]")
    pg.wait_for_selector("[data-testid=live-match]", timeout=15000); pg.wait_for_timeout(1500)
    for c in pg.locator("[data-testid=live-match]").all():
        brand = c.locator("h3").inner_text(); txt = c.inner_text()
        banned = c.locator("[data-testid=banned-warning]").count() > 0; review = c.locator("[data-testid=review-warning]").count() > 0
        compared = "Official generic with the same composition" in txt
        want = {"Rofica 25 Tablet": "banned", "Ladex 200mg Tablet DT": "review", "Nise Plus Tablet": "banned", "Calpol 650 Tablet": "compared"}[brand]
        got = "banned" if banned else "review" if review else "compared" if compared else "nothing"
        ok = got == want and not (want != "compared" and compared)
        print(("PASS " if ok else "FAIL ") + f"{brand}: expected {want}, got {got}")
        if not ok: fails.append(brand)
    b.close()
print(f"{4 - len(fails)}/4 passed")
