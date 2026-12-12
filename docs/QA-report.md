# StripWise: Post-Development Quality Assurance Report

| Item | Detail |
|---|---|
| Application | StripWise, https://stripwise-info.vercel.app |
| Code tested | `main` at commit `e3b7751` (the deployed bundle `index-Ddzgvq40.js` is identical to a local build of this commit) |
| Data tested | 175,004 accepted products in `public/data/shards`; 81,243 held-back rows in `build-reports/quarantined-rows.json` |
| Test period | 12 December 2026 |
| Scope | Testing only. No source code, data or database was changed. All scripts and raw results are in `docs/qa/`. |
| Reviewer status | This audit was done by the developer's AI assistant. **No qualified pharmacist or regulatory professional has reviewed these results.** Nothing here is a professional pharmaceutical validation. |

---

## 1. Executive summary

StripWise does most everyday things well:

- Exact brand search finds the right product.
- Price arithmetic is correct.
- The photo reader never confirmed a wrong brand.
- Nothing personal leaves the device.

The audit also found **five critical (P0) safety problems** in live data that a real user can reach today:

1. **Products for different parts of the body are shown as the same medicine.** The equivalence key has no route, so ear-only drops appear as alternatives to eye drops (chloramphenicol, ciprofloxacin, ofloxacin, levofloxacin, moxifloxacin, fluconazole), and nasal drops appear beside eye drops (oxymetazoline, saline). There are 23 groups (826 products) with mixed routes. 8 are confirmed dangerous; about 9 more mix vaginal, skin and mouth products.
2. **Some three-ingredient medicines are stored as two-ingredient ones.** Rosutor Gold 10/75 and Unistar Gold 10/75 (aspirin + rosuvastatin + clopidogrel) are compared with plain rosuvastatin + clopidogrel. In the independent sample, 0.74% of accepted two-ingredient products (95% CI 0.32–1.72%) are really three-ingredient products.
3. **Banned combinations are on sale with alternatives.**
   - 52 live products match four specific Government bans: aceclofenac + paracetamol oral liquid, ofloxacin + ornidazole infusion, ofloxacin + ornidazole syrup, and escitalopram + L-methylfolate.
   - At least 23 more fall under category bans the app does not implement: haloperidol + trihexyphenidyl, nalidixic acid + metronidazole, loperamide + furazolidone, and others. The status of a further 85 flupentixol + melitracen products still needs confirming.
   - The Check page caught only 9 of 19 official banned compositions.
4. **Steroid and antibiotic eye drops are labelled "Usually yes: no prescription".** This covers loteprednol (52 products) and amikacin eye drops (8). Under Note 2 of Schedule H, eye, ear and nose preparations with antibiotics or steroids are *not* exempt.
5. **The banned-combination check misses common variations.** It fails on syrup vs suspension, infusion vs injection, strengths written per ml, and the "Chlorphenamine" spelling.

There are also high-severity (P1) problems:

- Missing prescription classification for metoprolol succinate (1,136 products), isosorbide mononitrate, montelukast, mycophenolate sodium and fluorouracil.
- Hydroquinone cream shown as "not listed".
- 114 delayed-release products grouped as immediate-release.
- Implausible prices that can win the "best saving" badge (3.3% of groups).
- Hindi and Marathi script searches that return unrelated medicines.

**Recommendation: A. NOT READY FOR RELEASE.** The site is already publicly reachable. Until the P0 items are fixed and re-tested, it should not be promoted to the public, and a pharmacist should review the results.

---

## 2. Baseline results (Phase A)

| Check | Result | Evidence |
|---|---|---|
| Git state | `main` at `e3b7751`, clean working tree | `evidence/A1-baseline-state.txt` |
| Deployed = local | The live bundle hash matches a local build | A1 |
| Unit tests | 264/264 pass | `A2-unit-tests.txt` |
| Type check | Clean | `A2-typecheck.txt` |
| Data guard | OK: 175,004 accepted, 81,243 held back | `A2-data-guard.txt` |
| Existing live E2E suite | 486/486 pass | `A2-e2e-live.txt` |

The existing suites all pass. The failures below were found by tests the existing suites do not contain.

---

## 3. Features tested

- Medicine equivalence:
  - an adversarial set of 74 cases;
  - an audit of every group's name against its composition;
  - independent cross-checks of pairs and recall.
- Banned combinations: the Check page path, live data against every specific and category ban, and spelling variants.
- Prescription classification (schedules): a blind comparison with the official schedule text, and external-use exemptions.
- Medicine identification and search: 500 brands from independent lists, typos, Hindi, Marathi, Hinglish and abbreviations.
- OCR (photo reading): 32 images live in the browser, scored per field.
- Price calculations:
  - every pack size;
  - 500 random comparisons (20,747 alternatives);
  - 500 calculator inputs;
  - outliers.
- Database integrity: duplicates, invalid prices, junk ingredients, held-back rows, whether held-back rows reappear.
- Condition pages: all 34 conditions in all 3 languages (102 pages), plus a content listing for pharmacist review.
- Security: HTTP headers, read-only API probes, CORS, dependency audit.
- Privacy: every network request in live journeys, cookies, storage, whether photos are uploaded, location precision.
- Performance: slow 3G, fast 3G and 4G with 4× CPU slowdown.
- Offline (PWA) behaviour, and layout at 320, 360, 768 and 1280 px.
- Multilingual: translation files, live pages in Hindi and Marathi.
- 100 end-to-end journeys.

## 4. Features not tested, or only partly tested

| Area | Why | Effect on conclusions |
|---|---|---|
| OCR on 500 real photographs | Only **one** real photograph was available (Storvas 10, tested in 14 conditions). The rest were 13 printed mock-ups and 5 junk inputs. No pictures were invented to look real. | OCR figures do **not** represent real-world accuracy. |
| Hindi or Marathi packaging | The OCR reads English only. | Not supported. |
| Firefox and Safari (WebKit) | The engines are not installed on the test machine. | Chrome only. |
| Real phones, screen readers, slow real networks | Not available. | Emulated only. |
| Spoken summaries ("Listen") | Output depends on the device's voices. Only the builder text was reviewed. | Audio quality not verified. |
| Live price lookup (`/api/lookup`) | Switched off in production (returns "disabled"). | Not exercised. |
| Destructive security testing | Excluded by the brief. | Only read-only probes were run. |
| Pharmacist review of condition content | No qualified reviewer available. | Content is listed for review, not validated. |

## 5. Test-case counts

| Category | Brief minimum | Executed |
|---|---:|---:|
| Medicine identification | 500 | 500 independent brand samples, plus 565 typo variants and 20 Indic or abbreviation queries |
| Medicine equivalence | 1,000 | 50,244 independent product pairs, 9,496 products, 74 adversarial cases, all 23 mixed-route groups |
| Price calculations | 500 | 143,781 pack sizes, 20,747 comparisons (from 500 random selections), 500 calculator inputs |
| OCR photographs | 500 | **32** (1 real photo × 14 conditions, 13 mock-ups, 5 junk). **Shortfall: 468.** |
| Prescription classification | All, with independent sampling | All schedule records, 41 blind official cases, 10 external-use cases, live counts |
| Banned combinations | Every entry | Every specific and category ban against live data, 19 on the Check path, 258 spelling variants |
| Condition information | All 34 | 34 × 3 languages = 102 pages |
| Database integrity | Risk-based | Full scans of the live data and of 4,282 held-back rows checkable against independent data |
| Multilingual | Every major feature × 3 | 271 keys × 3 languages; 10 live page × language journeys |
| End-to-end | 100 | 100 (1 inconclusive because of a test-design error) |

---

## 6. Feature-wise accuracy

These are separate figures for each feature, and they are not combined into one overall number. Brackets show 95% Wilson confidence intervals. "Independent" means the expected answer came from a source outside StripWise's own pipeline.

| Feature | Measure | Result | Suggested target | Met? |
|---|---|---|---|---|
| Search: exact brand name | found | 308/308 = 100% [98.8, 100] | ≥95% | Yes (in this sample) |
| Search: exact brand name | ranked first | 308/308 = 100% [98.8, 100] | | |
| Search: brand word only | found | 304/308 = 98.7% [96.7, 99.5] | ≥95% | Yes |
| Search: catalogue coverage | independent brands present | 308/500 = 61.6% [57.3, 65.8] | n/a | Limitation |
| Search: one-letter typo | found | 0/565 = 0% [0, 0.7] | n/a | **No** |
| Search: typo | first result is a different medicine | 12 cases | 0 | **No** |
| Identification: product composition vs independent data | agree | 9,467/9,496 = 99.69% [99.6, 99.8] | ≥98% | Yes |
| Equivalence: pairwise precision | independent pairs | 99.910% [99.880, 99.933] after manual review (raw automated: 99.865% [99.829, 99.893]) | ≥99.5% | Yes, but see the P0s it cannot see (route) |
| Equivalence: recall | independent | 99.42% (splits were mostly correct caution) | n/a | |
| Equivalence: adversarial set | precision / recall | 13/18 = 72.2% [49.1, 87.5] / 13/14 = 92.9% [68.5, 98.7] | ≥99.5% | **No** (5 false equivalences, all route) |
| OCR: composition | correct | 23/27 = 85.2% [67.5, 94.1] | ≥90% complete identification | **No** (small, mostly synthetic sample) |
| OCR: wrong brand confirmed | false positives | 0/27 = 0% [0, 12.5] | 0 | Yes |
| Price: calculator | exact | 500/500 = 100% [99.2, 100] | 100% | Yes |
| Price: pack sizes | match an independent parse | 143,781/143,781 | 100% | Yes |
| Price: comparison saving % | within 1 percentage point | 20,633/20,649 = 99.92% | 100% | **No** (rounding, P3) |
| Banned: Check page | official banned compositions detected | 9/19 = 47.4% [27.3, 68.3] | 100% | **No** |
| Banned: live data | products matching a ban still listed | ≥75 confirmed (52 specific + ≥23 category) | 0 | **No** |
| Schedules: oral forms | agree with the blind official reading | 38/41 = 92.7% [80.6, 97.5] | 100% | **No** |
| Schedules: external-use forms | agree | 5/10 = 50% [23.7, 76.3] | 100% | **No** |
| Conditions | structure (disclaimer, doctor advice, restricted pages list nothing) | 102/102 pages | 100% | Yes (content not validated) |
| End-to-end | journeys passed | 86/99 = 86.9% [78.8, 92.2] | n/a | |

A 100% result on these samples is not a 100% real-world accuracy figure.

---

## 7. Medicine-equivalence precision

- **Independent cross-check.** Two third-party pharmacy datasets were used: `dmedhi/indian-medicines` (11,825 rows) and `MohamedAshraf701/medicine-dataset` (6,043 rows). They are independent of StripWise's pipeline but not official.
  - They cover 9,496 StripWise products (5.5% of the catalogue) and 50,244 pairs that StripWise presents as the same medicine.
  - Confirmed false pairs: 45, all Augpen LB with an extra probiotic ingredient missing.
  - Disputed or probable: Cipladine 5% vs 10%, and Amide 25.
- **Blind spot: route.** The canonical key is `ingredients | form | release` and has **no route**, so the cross-check cannot see the most dangerous errors. A dedicated scan found 23 mixed-route groups (826 products). Examples:
  - Denicol 0.5% **ear** drop alongside Opticol, Bentocin and Andrecin **eye** drops;
  - Moxiking **ear** drop with Moxi eye drops;
  - Otolev **ear** drop with levofloxacin eye drops;
  - Optolin **eye** drop with oxymetazoline 0.025% **nasal** drops;
  - Nosigard **eye** drop with 0.65% saline **nasal** drops;
  - Synpirox **vaginal** cream with ciclopirox skin creams;
  - Diflam **dental** gel with Tantum gel.
- **Truncated combinations.**
  - Rosutor Gold 10/75 and Unistar Gold 10/75 are stored as rosuvastatin + clopidogrel. The import check was fooled because aspirin and clopidogrel are both 75 mg.
  - Telmispa H sits in the plain telmisartan group. The "H" suffix usually means hydrochlorothiazide; this needs confirming.
- **Release type.**
  - 114 products with "DR" in the name are grouped as immediate-release, for example sulfasalazine DR, divalproex DR and dimethyl fumarate DR.
  - A PMBI spelling "sustained-relase" put SR metformin + myo-inositol with IR products.
- **Units.**
  - 17 inhalation capsules (Rotacaps, Easecaps, Nexcaps) are filed as oral capsules or tablets.
  - Unipuff SF shows salmeterol 50 mg instead of 50 mcg.
  - The adversarial set shows `1% w/w` vs `10 mg/g` is not recognised as the same strength. This is a safe miss, not a false match.

## 8. OCR accuracy

There were 32 images, read live in Chrome. The detail is in `evidence/B5-ocr-scored.txt`.

| Field | Result [95% CI] |
|---|---|
| Composition | 23/27 = 85.2% [67.5, 94.1] |
| Pack size | 22/27 = 81.5% [63.3, 91.8] |
| Price | 20/27 = 74.1% [55.3, 86.8] |
| Brand confirmed correctly (where the brand is in the data) | 9/20 = 45.0% [25.8, 65.8] |
| **Wrong brand confirmed** | **0/27** [0, 12.5] |
| Led to the right medicine end to end | 23/27 = 85.2% [67.5, 94.1] |
| Junk inputs with no invented medicine | 5/5 |
| Uploads during reading | 0 |

- All 5 adversarial two-drug mock-ups were read with both ingredients, including the ones with a deliberately faint second line, and none was confirmed as the single-drug brand.
- The real Storvas photo read correctly in 10 of 14 conditions. Strong blur, dim light and glare caused the misses.
- **These figures are not real-world OCR accuracy:** 13 of the images are synthetic and only one product was photographed.

## 9. Price calculation accuracy

- **Calculator:** 500/500 random inputs match an independent recomputation, including the "no saving" case.
- **Pack sizes:** 143,781/143,781 products whose pack text could be parsed independently agree.
- **Comparisons:** 20,747 alternatives were recomputed from raw MRP and pack count.
  - The app rounds the per-unit saving to paise before computing the percentage and the monthly figure, so 73.6% match a strict unrounded recomputation.
  - In practice, 16 of 20,649 percentages are off by more than 1 point (never more than 5), and no monthly figure is off by ₹1 or more.
  - 11 alternatives show ₹0.00 saving while a sub-paisa difference exists.
  - The "best saving" badge always went to the largest per-unit saving, and never appeared on narrow-therapeutic-index or modified-release groups.
- **Data plausibility (P1):**
  - In 132 of 4,024 groups (3.3% [2.8, 3.9]), the cheapest product costs less than 10% of the group median. This is usually a source error, such as Cefjoy 200 mg at ₹1.25 for 10, or Octride at ₹1.25 per vial. That product then gets the "best saving" badge.
  - "Merocare 250mg ₹850/vial of 250 injections" is a pack misread.
  - "DOCETERE 120MG SOLVENT FOR INJECTION" (₹31.47), a solvent-only vial, sits in the docetaxel 120 mg group and is shown as a 628× cheaper alternative to Taxedol.
- **Sources and dates:** each price on a comparison shows its source and date, checked live on the Dolo 650 page (54 items).
  - Jan Aushadhi prices show "PMBI official list" with a date.
  - Brand prices show "Listed MRP (as of Nov 2022)", or "hand-checked" with a month.
  - **Most brand MRPs are from November 2022, about four years old**, so the savings shown may not match today's shelf prices (P2, F-25).
  - 285 products have no price and show none.

## 10. Regulatory verification (prescription schedules)

The official text used is the CDSCO consolidated Drugs Rules, 1945, Schedule H Notes 2 and 4. It was read independently of the app's own data.

- **Oral forms:** 38 of 41 agree. The app finds no schedule for:
  - **metoprolol succinate** (1,136 products; tartrate is classified);
  - **isosorbide mononitrate** (133);
  - **montelukast** (the source spells it "Monteiukast").

  Mycophenolate sodium (59) and fluorouracil (24) are also missing. All of these show "Not on the prescription schedules by name: check the label".
- **External use:** 5 of 10 agree.
  - **P0:** Loteprednol steroid eye drops (52) and amikacin eye drops (8) show "Usually yes, in this form: External use: no prescription". Note 2 says eye, ear and nose preparations containing antibiotics or steroids are covered. The text "creams, gels and drops for external use are exempt" is inaccurate for these, in all three languages.
  - **P1:** Hydroquinone cream shows "not listed", but Note 4 covers hydroquinone for topical use.
  - **P2 (over-warning, the safe direction):** Mupirocin and fusidic acid skin preparations are shown as Schedule H, but topical non-eye/ear/nose antibiotics are exempt under Note 2.
  - **P2 wording:** Timolol and other non-antibiotic, non-steroid eye drops are correctly exempt, but "usually yes" for 461 eye, ear and nose products is strong advice for drops that go in the eye.
- **Injections:** shown as "Needs a doctor". The 10 end-to-end schedule journeys agree, apart from montelukast and metoprolol succinate.

## 11. Banned-combination results

- **Check page:** 9 of 19 official banned compositions are detected. The misses are:
  - ofloxacin + ornidazole **syrup** (the rule says suspension);
  - ofloxacin + ornidazole **infusion** (the rule says injection);
  - aceclofenac + paracetamol oral liquid with strengths per 5 ml;
  - escitalopram + L-methylfolate;
  - the spelling "Chlorphenamine";
  - all category bans.

  In the end-to-end journeys, the Check page offered **17 alternatives** for ofloxacin + ornidazole syrup, **2** for aceclofenac + paracetamol suspension, and **5** for haloperidol + trihexyphenidyl.
- **Live data, specific bans (P0):** 4 groups, 52 products, adjudicated by hand.

  | Ban | Notification | Products |
  |---|---|---:|
  | Aceclofenac 50 mg + paracetamol 125 mg oral liquid | S.O. 3408(E) | 6 |
  | Ofloxacin + ornidazole infusion | S.O. 4703(E) | 26 |
  | Ofloxacin + ornidazole syrup | S.O. 4684(E) | 17 |
  | Escitalopram + L-methylfolate | S.O. 4456(E) | 3 |

- **Live data, category bans (P0):** not implemented at all.

  | Combination | Products |
  |---|---:|
  | Haloperidol + trihexyphenidyl | 13 |
  | Nalidixic acid + metronidazole | 6 |
  | Loperamide + furazolidone | 2 |
  | Salbutamol + chlorpheniramine tablet | 1 |
  | Doxycycline + vitamin C injection | 1 |

  Needs confirmation: flupentixol + melitracen (85), and vitamin B1 + B6 + B12 injection on the PMBI list. Ambiguous: cinnarizine + dimenhydrinate (26).
- **Spelling variants:** 157 of 258 (60.9%) synonym spellings are detected.

## 12. Database quality results

| Check | Result | Severity |
|---|---|---|
| Duplicate rows (same name, pack and price in one group) | 83 | P3 |
| Products with no price | 285 (shown as no price) | P3 |
| Strengths over 10,000 mg (needles, cotton wool and scalp-vein sets filed as "tablet"; aceclofenac "100 gm") | 65 descriptors | P2 |
| Ingredient names containing route words ("timolol ophthalmic", "ORS sachet"), which split groups and miss schedules | 20 names, 23 products | P2 |
| Inhalation capsules filed as oral | 17 | P2 |
| Held-back rows checkable against independent data | 4,282 | |
| ...really incomplete or wrong (held back correctly) | 1,143 | Good |
| ...actually complete and correct (lost coverage) | 3,139 (73.3%) | P2 |
| Held-back ids reappearing in live data or the search index | 0 / 0 | Good |

## 13. Security and privacy results

- **Headers:**
  - Present: HSTS (preload), X-Frame-Options DENY, nosniff, a Referrer-Policy, and a Permissions-Policy (camera self, no microphone).
  - **No Content-Security-Policy** (P3).
  - No CORS allowance on the API.
- **API probes (read-only):** `/api/lookup` returns a fixed "disabled" message for every input, including script tags and 3,000-character strings. `/.env` and path-traversal attempts return the app shell, not files.
- **Dependencies:** `npm audit` reports 5 high and 4 moderate issues, all in the `@vercel/node` chain (`undici`, `@fastify/busboy`, `path-to-regexp`, `tar`, `glob`, `minimatch`, `ajv`). These affect the serverless lookup function, which is currently switched off (P2). The browser bundle is a single first-party script.
- **Privacy:** observed on live journeys covering search, comparison, photo and store finder.
  - Only two hosts were contacted: the app itself and `overpass-api.de` (one POST when the user asks for nearby stores).
  - The position sent was rounded to 2 decimal places (about 1 km). The precise test position was never sent.
  - **The photo flow made 0 uploads**, with no request carrying image data.
  - There were 0 cookies and no analytics or third-party scripts. In that run, localStorage was empty and sessionStorage held only a rounded store-finder cache key. By design, the code stores only `stripwise.lang` and `stripwise.list.v1` on the device.
- **Edge input:** script-tag input is shown as text, and a 500-character query and an SQL-like query cause no errors.

No critical privacy breach was found.

## 14. Performance results

These were measured live with an emulated phone, 4× CPU slowdown and an empty cache, 3 runs each. Times are in seconds.

| Network | Home usable | Search results | Comparison page | Transferred |
|---|---:|---:|---:|---:|
| Slow 3G | 10.1 | 2.4 | 0.8 | ~260 KB |
| Fast 3G | 3.3 | 0.9 | 1.3–1.7 | ~480 KB |
| 4G | 1.6 | 0.2 | 1.2–1.3 | ~480 KB |

- **Offline:**
  - The service worker is active.
  - The home page, earlier searches and the condition pages work offline.
  - **A new search offline shows "Searching…" forever, with no offline message** (P2).
- **Layout:** no horizontal overflow on 9 key pages at 320, 360, 768 or 1280 px.

## 15. End-to-end results

There were 100 journeys on the live site. Each expected outcome was fixed before running and taken from independent data, an official text, or the brief. The detail is in `evidence/D-journeys.log`.

| Area | Passed |
|---|---|
| Brand search → comparison, composition vs independent data | 40/40 |
| Banned combination on the Check page | 5/11 (+1 inconclusive) |
| Schedule shown for a generic | 8/10 |
| Condition pages (restricted vs everyday) | 10/10 |
| Language switch and persistence | 6/10 |
| My medicines list | 5/5 |
| Photo → confirm → compare | 7/8 |
| Edge inputs | 5/5 |
| **Total** | **86/99** |

- **Inconclusive, D2-03:** I entered nimesulide + paracetamol as a plain tablet, but the ban is on the *dispersible* form. This is a test-design error, so it is not counted.
- **Not an app error:** the first run scored 66/100. The difference came from my own test script (an unencoded "+" in URLs, "% w/w" strengths not parsed, and `hi-IN` vs `hi`). Each was checked by hand before the rerun.

## 16. Critical and high failures

Each entry gives the ID, the feature, the input, the expected and actual output, the evidence, reproduction steps, the probable root cause and the recommended correction.

### P0: critical

**F-01: Different routes shown as the same medicine**

- Feature: equivalence.
- Input: open Denicol 0.5% Ear Drop, or any eye drop in the chloramphenicol 0.5% group.
- Expected: ear-only drops are never offered for eyes.
- Actual: they are listed as the same medicine. This affects 23 groups (826 products): 8 dangerous eye/ear/nose mixes, plus vaginal, skin and mouth mixes.
- Evidence: `B1-route-mix.txt`, `B1-adversarial.tsv` (EQ-R-01 to EQ-R-06).
- Reproduce: search "Denicol" → open it → look at the alternatives.
- Root cause: the canonical descriptor has no route field, and the form "drops", "gel" or "tablet" is shared across routes.
- Correction:
  1. Add a route (eye, ear, nose, eye/ear, mouth, vaginal, skin, oral) to the parse and the key, taken from the name and pack text.
  2. Treat "eye/ear" products as compatible only with eye/ear.
  3. When the route is unknown, show no alternatives.
  4. Add regression cases EQ-R-01 to EQ-R-06.

**F-02: Truncated combinations**

- Feature: equivalence and import.
- Input: Rosutor Gold 10/75 and Unistar Gold 10/75.
- Expected: aspirin + rosuvastatin + clopidogrel.
- Actual: stored as rosuvastatin + clopidogrel and compared with two-ingredient products. The independent truncation rate is 0.74% [0.32, 1.72] of checkable two-ingredient products. Augpen LB also has a missing extra ingredient.
- Evidence: `E1-crosscheck.json` (INGREDIENT-COUNT), `B1-group-audit.json`.
- Root cause: the import check compares strengths in the name, and shared numbers (75/75) satisfy it. Brand suffixes (Gold, H, LB, Plus) are not treated as a warning sign.
- Correction:
  1. Require the number of strengths in the product name to equal the number of ingredients.
  2. Hold back known combination suffixes unless the ingredients are corroborated.
  3. Re-run the import gate.

**F-03: Specific bans in live data**

- Feature: banned-combination exclusion.
- Input: the four bans in section 11 (52 products).
- Expected: excluded, with no alternatives.
- Actual: listed with alternatives, for example ofloxacin + ornidazole infusion (26 products).
- Evidence: `B2-live-violations.json`, `B2-specific-bans.json`; journeys D2-06 and D2-07.
- Root cause: the matcher compares the exact form (syrup vs suspension, infusion vs injection), uses mg per unit (so per-ml strengths are missed), and doesn't apply bans written without a strength to every strength.
- Correction:
  1. Normalise the form into families (oral liquid; injection or infusion).
  2. Compare per-ml strengths.
  3. Treat a ban written without a strength as covering every strength.
  4. Re-scan the live data.

**F-04: Category bans not implemented**

- Feature: banned-combination exclusion.
- Input: haloperidol + trihexyphenidyl (13 products) and the others in section 11.
- Expected: excluded.
- Actual: listed; the Check page offers 5 alternatives.
- Evidence: `B2-class-ban-probe.json`, journey D2-10.
- Root cause: `banned.ts` skips class-level entries such as the G.S.R. 170(E) categories.
- Correction: encode the category bans as ingredient-pair rules, confirm the flupentixol + melitracen status with a pharmacist, then re-scan.

**F-05: Antibiotic and steroid eye drops marked "no prescription"**

- Feature: schedules.
- Input: any loteprednol 0.5% eye drop (52 products) or amikacin eye/ear drop (8).
- Expected: Schedule H, prescription only (Note 2).
- Actual: "Usually yes, in this form" and the chip "External use: no prescription".
- Evidence: `B3-blind-official.txt`, `B3-exempt-eye.txt`.
- Root cause: the external-use exemption is applied to every non-oral form. The steroid and antibiotic class patterns miss loteprednol and amikacin.
- Correction:
  1. Implement Note 2's exception for eye, ear and nose forms.
  2. Add loteprednol, amikacin and other aminoglycosides to the class patterns.
  3. Correct the "drops are exempt" text in all three languages.

### P1: high

| ID | Feature | Finding | Evidence | Recommended correction |
|---|---|---|---|---|
| F-06 | Schedules | Hydroquinone topical shows "not listed" (Note 4 covers it) | B3 | Add the Note 4 rule |
| F-07 | Schedules | No schedule for metoprolol succinate (1,136), isosorbide mononitrate (133), montelukast (source typo "Monteiukast"), mycophenolate sodium (59), fluorouracil (24) | B3, D3-08, D3-09 | Match salt forms and common source typos to their schedule entries; add each as a regression case |
| F-08 | Equivalence | Telmispa H in the plain telmisartan group | B1 group audit | Confirm the composition; flag names with a combination suffix (H, AM, CT, Plus, Gold, LS) |
| F-09 | Equivalence | 114 "DR"-named products grouped as immediate-release; "relase" typo | B1 | Parse DR, delayed-release and misspellings as release types; never group them with IR |
| F-10 | Prices | 132 groups with an implausibly cheap "best saving"; a pack misread (Merocare); a solvent-only vial in the docetaxel group | B6-outliers, B6-prices | Exclude prices below 10% of the group median from badges until checked; drop solvent or diluent rows; fix the pack parser |
| F-11 | Search | Devanagari queries ("पैन 40", "मेटफॉर्मिन 500") return random 40 mg / 500 mg generics, including cancer drugs and sutures | B4-indic-abbrev | When the text is stripped down to numbers only, show "not found" rather than strength-only matches; add transliterated names |
| F-12 | Search | "ORS" ranks Orsacot (deflazacort, a steroid) first; "sugar ki dawa" shows sugar-free granules | B4 | Add an alias list (ORS → oral rehydration salts); stop prefix matches on very short queries from outranking aliases |

### P2: moderate

| ID | Finding | Evidence |
|---|---|---|
| F-13 | 0/565 one-letter typos find the brand; 12 typos return a different medicine first | B4-search |
| F-14 | The Check and My medicines pages are mostly English when Hindi or Marathi is chosen | D5-03/04/08/09, C5 |
| F-15 | A new search offline shows "Searching…" forever | C3 |
| F-16 | 3,139 correct combination products held back (lost coverage) | B7 |
| F-17 | Junk descriptors (needles and cotton wool as tablets, route words in ingredient names, inhalers as oral capsules, salmeterol mg vs mcg) | B7, B1 |
| F-18 | Mupirocin and fusidic skin preparations shown as H though exempt; "usually yes" wording for eye drops | B3 |
| F-19 | Dependency vulnerabilities (5 high) in the server function's dependency chain | C1 |
| F-20 | Condition notes that read as instructions ("take after food", "use for a few days only", "not in pregnancy", weekly or monthly vitamin D); 15 of 46 listed ingredients are prescription-only | B8-content-review |
| F-21 | Photo: Dolo 650 mock-up read correctly but the brand was not offered for confirmation (brand confirmation 9/20) | B5, D7-02 |
| F-25 | Most brand prices are listed MRPs as of November 2022; savings may not match today's prices | Live Dolo 650 page |

### P3: low

| ID | Finding |
|---|---|
| F-22 | The saving percentage is computed from the per-unit saving after rounding (16 of 20,649 off by more than 1 point; 11 show ₹0.00) |
| F-23 | No Content-Security-Policy header |
| F-24 | 83 duplicate rows; 285 products with no price |

## 17. Remaining limitations

- OCR has been tested on one real photograph. Real-world OCR accuracy is **unknown**.
- The independent ground truth is two third-party pharmacy scrapes, not an official register. They cover 5.5% of products, and coverage is weighted toward common brands.
- Regulatory checks used the CDSCO consolidated text as read by the assistant. **No pharmacist or regulatory professional has reviewed them.**
- Category-ban status for flupentixol + melitracen, B-vitamin injections and cinnarizine + dimenhydrinate needs a qualified opinion.
- Only Chrome was tested, and only on emulated phones.
- No statement here means "100% accurate in real use".

## 18. Recommended corrections, in order

1. **F-03, F-04:** banned combinations. Close the matcher gaps, add the category rules, re-scan the live data, and add regression cases.
2. **F-05:** eye, ear and nose exemption rule and wording.
3. **F-01:** add a route to the equivalence key. Until then, hide alternatives for all drop, gel, cream and pessary groups whose route is uncertain.
4. **F-02, F-08, F-09:** import gate for ingredient count, combination suffixes and release types.
5. **F-06, F-07:** missing schedules.
6. **F-10 to F-12:** price outliers and Indic or alias search.
7. P2 and P3 items.
8. Ask a pharmacist to review sections 10 and 11 and the condition content (F-20).

## 19. Regression results

**Not run yet, because no fixes have been made.** The brief requires authorisation before any change. Once fixes are authorised, each one will be checked in the same way:

- reproduce the original failing case (the IDs above);
- add a regression test;
- re-run all 264 unit tests, the 486-check live E2E suite and the 100 journeys in `docs/qa/scripts/d-journeys.py`;
- re-measure the metrics in section 6.

## 20. Final release recommendation

**A. NOT READY FOR RELEASE.**

Unresolved P0 safety issues remain:

- banned combinations listed with alternatives;
- products for different routes shown as the same medicine;
- truncated combinations;
- steroid and antibiotic eye drops labelled as not needing a prescription.

High accuracy elsewhere does not offset these. After the P0 and P1 corrections and a pharmacist's review, a re-test could support **B (controlled testing with documented limitations)**. **C** would also need validated real-photo OCR performance.

---

*Evidence: `docs/qa/evidence/`. Scripts: `docs/qa/scripts/`. To fetch the independent datasets, run `docs/qa/scripts/fetch_gt.py`.*
