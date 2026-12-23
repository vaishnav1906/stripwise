# StripWise QA Report — 23 Dec 2026
Site: https://stripwise-info.vercel.app/
Method: live browser hostile testing (desktop) + technical/data audit (bundle, data shards, headers, API probes). No account, no personal data, camera/location not granted.

Verdict: core exact-match engine is strong (no wrong equivalent found, no XSS, price math correct, OCR truly on-device). Material defects are in search relevance, stale-price presentation, and Kendra PIN UX. No Critical.

## HIGH
H1. Salt/condition search returns Jan-only, no brands. /search?q=paracetamol 650 -> 2 Jan results only. Same atorvastatin 10, metformin, amox+clav. /conditions/acidity promises every brand, Pantoprazole link -> Jan-only, injection ranked 1st, Lansoprazole (different salt) in results.
H2. Search relevance pollution. q=dolo says 8 results but lists ~40 uncounted Did-you-mean brands, no composition on cards. q=atorvastatin 10 ranks combos above plain, includes Atorvastatin 20+Ezetimibe 10. q=paracetmol: 40 results, no did-you-mean label, combo suspension first. Autocomplete dolo: Infusion/100/120 before Dolo 650.
H3. Headline savings from stale unverified prices + completeness contradiction. Dolo 650 hero "86% less" driven by Alice 650 MRP Nov 2022 unverified vs Jan price 9 Dec 2026. Brand data Kaggle Nov-2022, PMBI Dec-2026. Paracetamol 650 group spans Rs0.33-Rs23.80/tab, no outlier filter. "Every option listed" then "Showing 50 cheapest of 511", no show-all/sort; 461 unreachable. Established toggle silently cuts to 25.
H4. Kendra PIN deep links fail silently. ?pin=000000 and ?pin=40001 render empty page, no error. ?pin=400001 ~60 kendras, no distance/count/phone despite "Call first"; all 154 pin-400 kendras have null lat/lng, empty phone in data. Open-24h filter: both All and Open show aria-pressed. Dirty address data, operator personal names shipped in public JSON.
H5. No CSP header despite 13 dangerouslySetInnerHTML uses and third-party dataset names rendered in DOM. Other headers good (HSTS, frame DENY, nosniff, permissions).

## MEDIUM
M1. Long query overflows layout horizontally (/lookup?q=paracetamol x20).
M2. Count-up animation hides search box, shows wrong stats transiently (0/0/470, "-1%"), reduced-motion risk.
M3. /check misspelling error misleading: paracetmol 650 -> "couldn't find a strength" though 650 present; no fuzzy suggestion.
M4. /check deep-link invalid params (n=0,p=-50,d=-2) no visible error, savings silently omitted.
M5. Duplicate indistinguishable options (XTPara/Pyricool/Pacimol repeated, pack size only after expand); search cards omit composition/manufacturer.
M6. Price formatting inconsistent (Rs0.908, Rs1.7, Rs37.5); rounding mismatch displayed; "Price is still being processed" unclear; suspension strengths omit per-5ml basis.
M7. Sticky translucent header overlaps scrolled text.
M8. /photo: "fit inside the box" but no box before camera starts; duplicate hidden file input tab stop.
M9. No search filters/sorting; counts exclude Did-you-mean.
M10. Report a problem -> GitHub issue form, no warning, requires GitHub account.
M11. Soft-404 + no robots/sitemap: /bogus, /robots.txt, /sitemap.xml all 200 HTML shell.
M12. Bundle 947KB raw/277KB gzip, no route splitting except OCR; heavy for budget Android.
M13. SW manually versioned cache, /data cached unbounded.
M14. Hindi/Marathi unreviewed translations flagged in bundle incl banned-drug warnings, savings text.
M15. Live /api/lookup disabled (fails gracefully, but gibberish flow promises lookup then disabled).

## LOW
"1 results" grammar; section numbers look like counts; 511 vs 512 brands unexplained; bogus condition 404 says medicine; Hindi leaks English; float artifact 34.27000045776367 in price field; focus not moved on empty submit; capitalisation; search flash before redirect; og:image relative, no canonical/og:url, per-route meta absent; PWA no screenshots/lang.

## PASSED
All routes load, friendly 404s in-app, deep-link refresh, back/forward. XSS inert. Exact equivalence spot checks all correct (strength/form/release, SR vs plain, caffeine combo, mcg, besylate salt, 0.65g=650mg). Price math correct. OCR genuinely local Tesseract, no upload, no trackers, localStorage only lang/list/prices. Banned-FDC handling with CDSCO refs, alternatives suppressed. Disclaimer prominent. Accessibility basics: skip link, labels, aria-pressed, keyboard autocomplete. Save to list, language persistence.

## NOT TESTED
OCR accuracy with real strip, mobile viewport, console errors, external links beyond href, location flow, Marathi quality.

## TOP FIXES
1. Label brand price date at headline, outlier filter, cap savings claims until data refreshed; show-all/sort equivalents.
2. Search: brands in salt search, exact/plain first, composition on cards, counted capped suggestions.
3. PIN: validate deep links, distance/phone or hide call UI, strip operator names from JSON.
4. CSP, robots.txt, sitemap, real 404.
