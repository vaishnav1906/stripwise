# StripWise accuracy scorecard (permanent; updated at every stage)

**Current as of 13 Dec 2026, production `2e9399c`, data `540e8fec`.** Each feature is measured separately. **There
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
| Price accuracy | vs independent current sources | 0 | | | | | | **not measured: no independent current source yet** | | | brand MRPs from 2022; Stage 3 |
| Savings | calculation | 500 + 20,649 | all | 0 | | | | 100% arithmetic (500 calculator inputs) | arithmetic | B6, R2S2 tests | correctness of the prices themselves not verified |
| English search | relevant result (exact names) | 308 | 308 | 0 | 0 | | | 100% [98.8, 100] | yes | B4-search.json (Round 1) | |
| Hindi search | no unrelated medicine; right medicine or explicit no-match | 30 | 30 | 0 | 0 | 0 | | 100% [88.6, 100] | **no** (developer-written) | R2S2-search.txt | part of the 60 Indic queries |
| Marathi search | same | 10 | 10 | 0 | 0 | 0 | | 100% (small n) | **no** | R2S2-search.txt | |
| Typo search | target in the data, offered | 35 | 35 | 0 | 0 | 0 | 0 | 100% [90.1, 100] | yes; **not blind** (third run) | R2S3-search-latency-baseline / R2S2 | 15 targets not in the data: no unrelated answer |
| OCR brand | brand confirmed when in the data | 20 | 9 | 0 | 11 unconfirmed | 0 | 11 | 45% [25.8, 65.8] | synthetic images + 1 real photo | R2S2-photo-scored.txt | **no real-world measurement** |
| OCR composition | exact composition | 27 | 23 | 4 | | | | 85.2% [67.5, 94.1] | synthetic | R2S2-photo-scored.txt | not real-world |
| OCR strength | exact strength | | | | | | | **not separately measured** | | | Stage 3 |
| OCR false identification | wrong brand confirmed | 27 | 27 | 0 | | 0 | | 0% wrong [0, 12.5] | synthetic | R2S2-photo-scored.txt | |
| Offline search | completes with a message | 1 scenario | 1 | | | | | **9 scenarios not yet measured** | | | Stage 3 |
| Search performance | cold p50 / p95 | 5 per type | | | | | | common 0.67 / 1.05 s; typo 1.74 / **7.45 s**; invalid 1.16 / **7.06 s** | production | R2S3-search-latency-baseline.txt | p95 here = maximum of 5 runs |
| Search performance | warm p50 / p95 | 5 per type | | | | | | common 0.65 / 0.95 s; typo 0.95 / 1.40 s; invalid 0.89 / 1.09 s | production | same | |
