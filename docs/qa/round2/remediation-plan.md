# StripWise Round 2: remediation execution plan

Status: **awaiting authorisation**. No source code, data or deployment has been changed.

The starting point is the Round 1 report (`docs/QA-report.md`) and the issue tracker (`issue-tracker.md`). All 25 failures were reproduced again on 12 Dec 2026 on the unchanged deployment.

---

## Step 0: checkpoint (before any change)

1. Commit the Round 1 QA documents (report, scripts, evidence, this plan) on `main`. These are documentation only and change no runtime behaviour.
2. Tag that commit `qa-round1-baseline`, so the untouched application can always be restored.
3. Do all remediation on a branch, `round2-remediation`. Nothing reaches production until a stage has passed regression **and you approve the merge**. Merging to `main` deploys automatically through Vercel.

## Step 1: freeze the validation sets before fixing anything

This keeps the final test cases separate from the cases used while debugging.

- **Independent product data** (`dmedhi/indian-medicines`, `MohamedAshraf701/medicine-dataset`): split it deterministically by a hash of the product name into a **development half**, used while fixing, and a **held-out half**, used only for the final certification run. Brands already in Round 1's 500-brand search sample are excluded from the new identification set.
- **Banned combinations:** the test inputs come from the notification texts in `data/curated/banned-fdcs.json`, each with its S.O. or G.S.R. number. The variations (form words, strength formats, official synonyms such as chlorphenamine/chlorpheniramine and flupenthixol/flupentixol) are derived mechanically from that text, not invented.
- **Schedules:** the cases come from the CDSCO consolidated Drugs Rules text (Schedule H, H1 and X lists, and Notes 2 and 4). Each case cites its line.
- **Route:** the cases come from real catalogue products whose own label states the route ("Ear Drop", "Vaginal Cream", "Dental Gel"). The label is the ground truth.
- **Multilingual search:** there is no independent dataset that maps Devanagari medicine names to products. Without one, the pass rule is objective: *the right medicine, or an explicit "not found / did you mean", and never an unrelated medicine.* Any transliteration I write is marked "unverified" until a native speaker checks it.

The sets are written to `docs/qa/round2/validation/` and committed **before** the fixes begin.

## Step 2: P0 fixes, in this order

| Order | ID | Change | Done when |
|---|---|---|---|
| 1 | F-03 | **Banned matcher (`src/lib/banned.ts`, `scripts/ingest/banned.ts`).** Compare dosage forms as families: oral liquid = syrup, suspension, solution, oral drops, liquid, emulsion; parenteral = injection, infusion; solid = the stated tablet or capsule. Compare strengths as concentrations (mg/5 ml = mg/ml). Recognise official spelling synonyms. Treat a ban that names no strength as covering every strength. The same matcher serves the import gate, the comparison pages and the Check page. | 100% of the frozen banned set is detected; a live-data rescan finds 0 matching products offered; the 19 Round 1 Check-path cases pass |
| 2 | F-04 | **Category bans.** Encode as ingredient-class rules only the categories whose membership is unambiguous in the notification (e.g. haloperidol + named anticholinergics; loperamide + furazolidone; nalidixic acid + metronidazole). Categories that need a judgement ("any anti-amoebic", "any other drug", corticosteroid combinations for internal use) become **"under review"**: no alternatives and no saving claims, with a neutral notice, until a pharmacist or regulatory reviewer decides. I will not declare any of these banned myself. | 0 known category-banned products offered; the review list goes into the pharmacist package |
| 3 | F-05 | **Schedule H Note 2.** The external-use exemption will no longer apply to eye, ear or nose preparations containing an antibiotic or a steroid. Extend the class lists (aminoglycosides including amikacin; loteprednol, fluorometholone, difluprednate and other ophthalmic steroids) and correct the "drops are exempt" wording in en, hi and mr. | 0 eye, ear or nose antibiotic/steroid products labelled "no prescription"; the external-use cases pass |
| 4 | F-01 | **Route.** Add a `route` (eye, ear, eye/ear, nose, mouth/dental, vaginal, rectal; skin and oral are the defaults) to `Parsed`. Detect it from the name, the composition and the pack label, and append it to the canonical descriptor for route-sensitive forms. Drops with **no stated route** (61 products today) are held back as `AMBIGUOUS_ROUTE`, so they can never generate alternatives. The Check page gets a route choice only when the form is drops, spray or gel (otherwise drops could never match). Review all 23 mixed-route groups by hand after the rebuild. | EQ-R-01 to EQ-R-06 pass; 100+ new route cases pass; a rescan finds 0 groups with mixed stated routes |
| 5 | F-02, F-08 | **Truncated combinations.** In the import gate, combination-marker words (Gold, Trio, Triple, Tri, LB and others) on a 2-ingredient row make it *unverified* unless the name lists 3 or more strengths. A single-ingredient row whose name carries a combination suffix (H, AM, AT, CT, D, LS, Plus...) is held back unless independent data confirms it. **The suffix list is calibrated on the development half**: a suffix is used only where independent data shows it usually means a combination (not, for example, "XL" or "DS"). | 0 known truncated combinations in the held-out check; the coverage change is documented |

After each P0 fix:

1. Rebuild the data (`npm run data`).
2. Run the data guard, the 264 unit tests (plus new regression tests), the type check and the 486-check E2E suite against a local preview.
3. Re-run that issue's Round 1 script and its bypass variations.

## Step 3: P1 fixes

| ID | Change |
|---|---|
| F-06, F-07 | Add the Note 4 rule (hydroquinone topical). Map salt forms to their schedule entries (metoprolol succinate → metoprolol; isosorbide mononitrate; mycophenolate sodium). Re-diagnose montelukast: the key works, so the miss is elsewhere. Every entry cites the official text; nothing is invented. |
| F-09 | Parse DR, "delayed release" and misspellings ("relase", "sustain release") as release types. Unclear release markers are held back as `AMBIGUOUS_RELEASE` instead of silently becoming immediate-release. |
| F-10 | Fix the "vial of N injections" pack misread. Exclude solvent, diluent and water-for-injection rows from drug groups. **Show no saving or badge** for a price below 10% or above 10× the group median until it is checked; the product is still listed. Correct the percentage at the same time (F-22). |
| F-11, F-12 | When a query reduces to numbers only (for example, Devanagari text stripped away), show "not found / did you mean" instead of strength-only matches. Add a small alias table (ORS, BP, sugar, B12, D3, PCM...) that points to the right ingredient or condition. Devanagari names for common medicines are added only with a native-speaker check. |

## Step 4: P2 and P3 fixes

| ID | Change | Note |
|---|---|---|
| F-13 | Typos give a labelled "Did you mean…?". A different composition is never ranked first as if it were the match. | |
| F-14 | Move the remaining English strings on the Check and My medicines pages into the locale files | The Hindi and Marathi text needs review |
| F-15 | Show an offline message after a short timeout instead of "Searching…" | |
| F-16 | Release held-back combinations **only** where the development half of the independent data confirms the full composition | Coverage up, with no relaxing of the gate's own rules |
| F-17 | Hold back non-medicines (needles, cotton, scalp-vein sets); strip route words from ingredient names; flag mg/mcg slips in inhalers | |
| F-18 | Note 2 exemption for topical (non-eye/ear/nose) antibiotics | Applied only after pharmacist sign-off |
| F-19 | Upgrade the `@vercel/node` chain, then re-run the type check and the API tests | |
| F-20 | Remove dosing and usage instructions from condition notes; keep neutral descriptions | Final wording after pharmacist review |
| F-21 | Diagnose why the Dolo 650 brand wasn't offered and fix the matching rule. A wrong brand must still never be confirmed. | |
| F-22 | Compute the percentage from unrounded values | |
| F-23 | Add a Content-Security-Policy that allows the OCR worker and WASM; test the whole app under it | |
| F-24 | Remove exact duplicate rows; keep no-price rows, clearly marked | |
| F-25 | **Your decision:** (a) keep the 2022 MRPs with a clearer "prices from Nov 2022" label on every saving, or (b) supply or approve a newer licensed price source | No price data will be invented or scraped against terms |

## Step 5: regression (after each stage and at the end)

1. Reproduce each original failure, confirm the fix, and keep a permanent test.
2. Run the unit tests (264 plus the new ones), the type check, the data guard and the 486-check E2E suite.
3. Run the 100 Round 1 journeys, the 74 adversarial equivalence cases, the independent pair check (precision and recall), all banned scans, the schedule checks, and the full integrity, price and outlier scans.
4. Try bypasses for every fix: spellings, forms, strength formats, and brand vs generic entry.

## Step 6: new independent testing (final run on the held-out sets only)

| Set | Minimum | Source of the expected answer |
|---|---:|---|
| Equivalence, adversarial | 250 | Held-out independent data, plus route stated on real labels |
| Identification | 250 | Held-out independent brands |
| Price comparisons | 250 | Recomputed from the raw MRP and pack. This checks the arithmetic only; true shelf prices cannot be verified independently. |
| Banned variations | 100 | Notification texts |
| Prescription classification | 100 | Official schedule text |
| Multilingual search | 100 | Objective rule (right medicine or explicit no-match) |
| Feature journeys | 100 | New journeys, expectations fixed before running |

## Step 7: real-photo OCR. **Needs you.**

I cannot take photographs. Please supply **at least 100 genuine photos of different medicine strips**, covering different brands, manufacturers, lighting, glare, blur, folds, small text and multi-ingredient strips. For each strip, also take one clear, flat reference shot.

- **Ground truth:** transcribed from the reference shot and cross-checked against the independent data where the product is in it.
- **Measures:** field accuracy and complete-identification accuracy, separately, plus the wrong-brand confirmation rate (target 0).
- **Privacy:** no prescriptions, names or faces in the photos.

Without these photos, the report will state that OCR validation is **incomplete**.

## Step 8: professional review package

I will prepare the package in `docs/qa/round2/pharmacist-review/`:

- all P0 findings and their fixes;
- every schedule rule with its citation;
- disputed equivalences;
- the "under review" banned categories;
- the condition-page content;
- the Hindi and Marathi medical wording.

**A qualified pharmacist and a regulatory reviewer must review it.** Approval will not be claimed until they have.

## Step 9: report and release decision

The report will compare Round 1 with Round 2 for every metric in the brief, with 95% confidence intervals, and give no combined accuracy figure. **C can't be awarded without the real-photo validation and a pharmacist review.** Without them, the best possible result is **B**.

---

## Decisions needed from you

1. **Authorise source changes** under this plan (Steps 0–6 and 8).
2. **Route-unknown drops:** hold back the 61 drops with no stated route, and add a route choice to the Check page for drops, sprays and gels?
3. **Uncertain category bans:** show these products with **no alternatives** and an "under review" note until a reviewer decides?
4. **Deployments:** merge each completed P0 stage to production as soon as it passes regression (the live site is affected now), or wait and merge everything at the end?
5. **F-25 prices:** option (a) or (b).
6. **Photos and pharmacist:** whether and when you can provide them.
