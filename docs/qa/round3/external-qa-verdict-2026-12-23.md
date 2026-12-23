# External QA verdict after round 3 (23 Dec 2026)

Copy of the verdict the QA sent after the three round-3 batches went live. Kept as received.

StripWise rigorous verdict: infrastructure fixed, core discovery/safety not yet.

*Fixed:* CSP/HSTS, real 404, robots/sitemap, /check did-you-mean, photo duplicate, operator names removed, savings date-labelled, outlier excluded from headline, show-all 511, PIN invalid error, filters work. Automated 8/14 (was 3/14).

*High still:*
1. *Salt search Jan-only:* paracetamol 650 = 2 Jan results, brands only counted "512 brands". Same atorvastatin/pantoprazole.
2. *Release conflation:* Glycomet 500 SR lists XL/XR/ER/PR as exact despite "only same release" claim.
3. *Combination-only salt results silent:* diclofenac potassium 50 / amlodipine besilate 5 return only combos, search cards omit composition entirely.
4. *Form/paediatric ranking:* Calpol syrup → adult tablets first, suspension concentration denominator missing; injection/DSR tokens ignored.
5. *Disclaimer footer-only* after "Save 79% same medicine" + CTAs.
6. *Privacy contradiction:* PIN/search in URL (?pin=, ?q=) vs "stays on your device".

*Medium:* Dolo autocomplete 650 third, Alice outlier sorts first but Anglopar labelled lowest + saved list drops warning, Saridon banned/restricted status unflagged, token-order search fails, Hindi Stores/Check English, Kendra no distance/phone (honestly explained now), duplicates unmerged, sticky header bleed, og:image icon crop.

Data layer unchanged: brand prices Nov-2022, >20× spreads 13/74, duplicates 26/74.

Priority: hard equivalence key salt+strength+form+release+ratio+concentration, composition on every card, disclaimer above savings, salt search brands.
