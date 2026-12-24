"""Draws public/og-image.png, the picture shown when a link to StripWise is shared (1200 x 630, the size WhatsApp,
Facebook, LinkedIn and X expect). Same fonts, colours and logo as the site. Everything that matters sits in the middle
630 x 630, because some apps cut previews to a square. No prices or savings: a shared picture can't carry their dates.
  python scripts/og-image.py"""
import base64
from playwright.sync_api import sync_playwright

font = lambda n: base64.b64encode(open(f"node_modules/@fontsource-variable/{n}/files/{n}-latin-wght-normal.woff2", "rb").read()).decode()
HTML = f"""<style>
@font-face {{ font-family: F; src: url(data:font/woff2;base64,{font('fraunces')}) format('woff2'); font-weight: 100 900; }}
@font-face {{ font-family: H; src: url(data:font/woff2;base64,{font('hanken-grotesk')}) format('woff2'); font-weight: 100 900; }}
* {{ margin: 0; box-sizing: border-box; }}
body {{ width: 1200px; height: 630px; background: #f6f2ea; color: #1b1a16; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; font-family: H; border-bottom: 16px solid #1e5b45; }}
.logo {{ display: flex; align-items: center; gap: 18px; font: 600 54px F; letter-spacing: -0.02em; }} .logo b {{ font-weight: 600; color: #1e5b45; }}
h1 {{ font: 500 74px/1.08 F; letter-spacing: -0.025em; margin: 44px 0 30px; }}
p {{ font-size: 31px; line-height: 1.4; color: #69645a; width: 600px; }} .note {{ font-size: 25px; margin-top: 26px; color: #1b1a16; }}
</style>
<div class="logo"><svg width="68" height="68" viewBox="0 0 30 30"><g transform="rotate(-40 15 15)"><rect x="4" y="10" width="22" height="10" rx="5" fill="none" stroke="#1b1a16" stroke-width="1.8"/><path d="M15 10h6a5 5 0 0 1 0 10h-6z" fill="#1e5b45"/></g></svg><span>Strip<b>Wise</b></span></div>
<h1>The same<br>medicine, for less.</h1>
<p>Compare Indian medicines with exactly the same composition</p>
<p class="note">Information only, not medical advice</p>"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.set_content(HTML)
    pg.evaluate("() => document.fonts.ready")
    pg.screenshot(path="public/og-image.png")
    wide = pg.evaluate("() => Math.max(...[...document.querySelectorAll('.logo,h1,p')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; }))")
    b.close()
print(f"public/og-image.png: widest line {wide:.0f} px")
assert wide <= 630, "text would be cut in a square preview"
