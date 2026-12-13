# StripWise accuracy scorecard (permanent; updated at every stage)

**Updated 13 Dec 2026 for branch `round2-stage3` at `6dc4b4c` (data `b4a0f70a`), NOT yet in production** (production: `2e9399c`, data `540e8fec`; its figures are the Stage 2 ones in R2S2 evidence). Each feature is measured separately. **There
is no overall accuracy figure**, and none will be reported until the method for one is agreed and every included
feature has enough evidence. A result on a limited test set is not a real-world accuracy figure.

Columns: n = cases tested; ✓ correct; ✗ incorrect; ? uncertain or invalid; FP / FN = false positives / negatives.
Intervals are 95% Wilson confidence intervals. "Indep." says whether the expected answers came from outside
StripWise's own pipeline.

| Feature | Measurement | n | ✓ | ✗ | ? | FP | FN | Result [95% CI] | Indep. | Evidence | Notes |
|---|---|---:|---:|---:|---:|---:|---:|---|---|---|---|
| Medicine identification | exact brand found, independent composition shown | 162 | 162 | 0 | 0 | 0 | 0 | 100% [97.7, 100] | yes (held-out third-party data) | R2S2-search.txt | 4 adjudicated spelling variants; coverage 162/250 = 64.8% |
| Composition matching | pair precision | 50,063 pairs | 50,040 | 23 | 8 disputed | 8 (worst case) | n/a | 99.984% worst case after review (raw 99.954% [99.931, 99.969]) | yes | R2S2-E1-crosscheck.json | 15 of the 23 are errors in the independent data |
| Composition matching | recall (pairs split that should be together) | | | | | | | 99.42% (Round 1) | yes | E2-recall | not re-measured since Round 1 |
| Strength matching | exact strength agrees with independent data | 9,477 | 9,453 | 3 | 21 name variants | | | 99.97% of comparable | yes | R2S2-E1 | |
| Dosage form | classification | | | | | | | **not yet measured** | | | Stage 3 |
| Prescription status | vs official text (oral, blind) | 41 | 41 | 0 | 0 | 0 | 0 | 100% [91.4, 100] | yes (official text) | R2S2-b3-blind.txt | |
| Prescription status | vs official text (frozen set) | 124 valid | 123 | 1 | 3 invalid | 0 | 1 | 99.2% [95.6, 99.9] | yes | R2S2-validate.txt | |
| Prescription status | external use | 10 | 8 | 2 | 0 | 2 | 0 | 80% | yes | R2S2-b3-blind.txt | the 2 await pharmacist review (F-18) |
| Release type | label-stated release, products compared | 182 | 181 | 0 | 1 disputed | | | 99.5% [97.0, 99.9] | labels (partly independent) | R2S2-validate.txt | 112 held back (coverage) |
| Banned combinations | detection (valid frozen cases) | 172 | 172 | 0 | 4 invalid | 0 | 0 | 100% [97.8, 100] | official text; **not fully blind** | R2S2-validate-p0.txt | 70/70 controls (no false ban) |
| Price accuracy | vs independent current sources | 0 | | | | | | **not measured: no independent current source yet** | | | NPPA lists approved, not yet used |
| Price status | each price labelled official / checked / historical / unavailable | 200 | 200 | 0 | 0 | | | 100% [98.1, 100] | yes (rule vs source) | R2S3-prices-200.txt | |
| Price transcription | price shown = source row or dated hand check | 154 | 154 | 0 | 0 | | | 100% [97.6, 100] | yes (raw rows) | R2S3-prices-200.txt | transcription only, not currency |
| Savings | calculation | 500 + 20,649 | all | 0 | | | | 100% arithmetic (500 calculator inputs) | arithmetic | B6, R2S2 tests | correctness of the prices themselves not verified |
| English search | relevant result (exact names) | 308 | 308 | 0 | 0 | | | 100% [98.8, 100] | yes | B4-search.json (Round 1) | |
| Hindi search | no unrelated medicine; right medicine or explicit no-match | 30 + 20 | 50 | 0 | 0 | 0 | | 100% [92.9, 100] | **no** (developer-written) | R2S2-search, R2S3-search-safety-local | 20 new frozen queries, expected answers recorded before the run |
| Marathi search | same | 10 + 20 | 30 | 0 | 0 | 0 | | 100% [88.6, 100] | **no** | R2S2-search, R2S3-search-safety-local | |
| Typo search | target in the data, offered (Stage 2 set) | 35 | 35 | 0 | 0 | 0 | 0 | 100% [90.1, 100] | yes; **not blind** | R2S3-regress-search150.txt | 15 targets not in the data: 0 unrelated answers |
| Typo search | one-letter typos of held-out brands (new frozen set) | 60 | 56 | 4 | 0 | 0 | 4 | 93.3% [84.1, 97.4] | yes; **blind** (first run) | R2S3-search-safety-local.txt | 3 first-letter slips (not covered); 1 right ingredient, not the brand |
| OCR brand | brand found when in the data, photo page end to end (development images) | 21 | 16 | 0 | 5 none | 0 | 5 | 76.2% [54.9, 89.4] | synthetic + 1 real; **not blind** | R2S3-photo-ui-dev.txt | was 9/20; **no real-world measurement** |
| OCR brand | real photos, independently labelled | 0 | | | | | | **not measured: no photo set** | | | needs ≥ 100 photos |
| OCR composition | exact composition | 27 | 23 | 4 | | | | 85.2% [67.5, 94.1] | synthetic | R2S2-photo-scored.txt | not real-world |
| OCR strength | exact strength | | | | | | | **not separately measured** | | | Stage 3 |
| OCR false identification | wrong brand offered (in-data + 11 other images) | 32 | 32 | 0 | | 0 | | 0% wrong [0, 10.7] | synthetic; not blind | R2S3-photo-ui-dev.txt | 2 wrong offers found during Stage 3 (Etformin, Etorvas CV) and fixed; price never used |
| Offline | 9 scenarios × desktop, mobile end in a result or clear message ≤ 10 s | 18 | 18 | 0 | | | | 100% [82.4, 100] | local production build | R2S3-offline-local.txt | first offline visit = browser's own page |
| Search performance | cold p95, emulated mobile link, frozen 30/30/20 | 80 | | | | | | before: common 7.37 / typo 7.29 / invalid 6.55 s; **after: 1.26 / 1.48 / 1.16 s** | local builds, same method | R2S3-latency.txt | not measured on Vercel (preview protected) |
| Search performance | cold p50 / p95 on production (Stage 2 code) | 5 per type | | | | | | common 0.67 / 1.05 s; typo 1.74 / 7.45 s; invalid 1.16 / 7.06 s | production | R2S3-search-latency-baseline.txt | baseline |
| Search performance | warm p50 / p95 | 5 per type | | | | | | common 0.65 / 0.95 s; typo 0.95 / 1.40 s; invalid 0.89 / 1.09 s | production | same | |

| Same-name conflicts | 69 names in 2+ composition groups adjudicated | 69 | 67 homonyms (different makers, kept, marked) | 2 same-maker contradictions (held) | | | | all 69 resolved by rule | maker field | R2S3-same-name-adjudication.txt | no label check yet for the 2 held |
| Banned single drugs | products containing a drug prohibited outright (or conditionally, as worded) held back | 591 rule matches | 584 banned | | 7 review | | | applied as worded; **not reviewed** | official text (developer-applied) | R2S3-single-bans-impact.txt | requires regulatory review |
| End-to-end journeys | 100 fixed journeys | 100 | 99 | 1 | | | | 99% [94.6, 99.8] | yes (independent expected outcomes) | R2S3-final-journeys.txt | D2-03: regulatory question |
| Preview (Vercel) checks | search, typos, Indic, matching, schedule, bans, prices, photo, layout, console, failure states | see evidence | | | | | | all as expected; offline not testable in pane | actual preview | R2S3-preview-tests.txt | |
