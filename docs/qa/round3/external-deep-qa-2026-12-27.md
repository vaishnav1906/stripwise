# StripWise Deep QA 27 Dec 2026 (for Claude)

## STRIPWISE — verdict: DO NOT SHIP AS-IS, arithmetic solid, safety/trust defects
Coverage: 18 route templates interactively, ~16 searches, 3 calculator surfaces, EN/Hindi/Marathi condition page, PIN valid/invalid, pharmacist card, keyboard autocomplete. Price math 5/5 exact. Automated regression 8/14 same 6 data fails.
Not tested: mobile/touch/zoom, real OCR, geolocation, print/share, HTTP headers/status/meta, screen reader, API fuzz, dataset-wide clinical audit, Hindi/Marathi all templates.

### Critical
D1 Banned Saridon buyable: /p/ar/br-yf9mjb no banned warning, chemist will usually sell it, Ask chemist nearby, only unexplained glyph. Fix banned registry, banner above H1, suppress store CTA. Reuse Schedule H/H1 component (tramadol/nimesulide excellent).
D2 Desktop savings banner broken 1920px: huge empty green block, disclaimer crushed ~90px word-per-line. Fix flex/grid, visual regression 1920/1366/390.
D3 Lethal dose calculator: /list 3000/mo Dolo, tramadol 100/day save 27,525/mo, levothyroxine 100/day, no warning. Fix max-dose table + generic >10/day interstitial.

### High
D4 Thyroxine labelled Anti-Thyroid (opposite class).
D5 Health query/PIN URLs indexable, robots Allow:/ Disallow:/api/ only, privacy admits logs.
D6 Unit normaliser inconsistent: search levothyroxine 0.05mg fails, /check succeeds. Shared parser + property tests.
D7 Nearby Kendras PIN-prefix sorted by PIN, no distance/phone/map, Open24 filter header 31 vs body No stores match.
D8 Cross-date savings headlined (JA Dec2026 vs brand Nov2022), outlier policy inconsistent /p vs /m (Genlide 0.025 unflagged), duplicates counted, heading counts disagree lists (tramadol 2/3 vs ~49/1).

### Medium
Hero first paint truncated, stats count through false values. Loading shell generic title all routes, SSR/prerender. Calculator validation silent/destructive negative. Autocomplete dol ranks tramadol combos before Dolo. JA ordering not price sorted, list dropdown omits JA, pharmacist card default not cheapest. Form labels tablets for syrup/cream, singular/plural, data typos Hydrchloride/Glimipride. Coverage taxonomy duplicate groups inflate 68. Pharmacist card image-only generic alt, no qty. Suspect Lupisulide Cold exact equivalent, Augmentin outlier threshold unexplained.

### Low
Heading skips, tablet glyph reads prohibited, footer English in Hindi/Marathi, 30-day month undisclosed, photo claim unverifiable, sitemap omits /strip.
Passed: XSS escaped, Schedule H/H1, release/form separation, Augmentin ratio, condition red flags, privacy honesty, invalid PIN/ID graceful, arithmetic exact.
Fix order: D1 D3 D2 D4 D5 D6 D8 D7.
