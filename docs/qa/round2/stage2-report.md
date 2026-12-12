# Round 2, Stage 2: P1 accuracy fixes, report for approval

**Status: NOT MERGED, NOT DEPLOYED.** Branch `round2-stage2`. Production is still Stage 1 (`f35ea46`, data
`e3f93f8a`), and its backups and rollback path are unchanged. **No pharmacist, regulatory or native-language reviewer
has reviewed Stage 2**; the open questions are in `pharmacist-review/02-stage2-decisions.md`.

This report covers the Stage 2 P1 fixes only. It is not a certification of overall accuracy, medical reliability or
regulatory compliance. Each feature is scored on its own; the figures are not combined into one overall number.

## 1. What changed, and why

| ID | Change | Evidence it needed |
|---|---|---|
| F-07 | The official list's own misprints are read as the substance: "Clopidogre!", "Monteiukast", "Danazole", "Digoxine". "X Y/Z" entries are split ("Isosorbide Dinitrate/Mononitrate", "Diclofenac Sodium/Potassium/Acid"), and "5-" and "D-" prefixes are dropped. A different salt of a listed substance (metoprolol succinate, mycophenolate sodium, valproic acid, alendronic acid) shows as prescription-only **marked "under review"** for a regulatory reviewer. | Read in the CDSCO Drugs Rules, 1945 PDF (downloaded with permission), entry by entry |
| F-09 | "DR" or "EC" next to the dosage form is delayed release; at the start of a brand ("DR Cvdol") it is not. Release misspellings are read ("relase", "sustain release"). Duloxetine and dimethyl fumarate default to delayed release. **Divalproex and mesalazine listings that don't state which modified-release form are no longer compared** (151 products). | Diagnosis on live data; pharmacological facts sent to pharmacist review |
| F-10, F-22 | Solvent- or diluent-only rows are no longer listed as the medicine. A pack count equal to the strength ("250mg … vial of 250 injections") is treated as a misread. A price under a tenth of the group median is still shown, but can't win "best saving" and carries a note. Percentages use the exact difference. | An outlier check against a second dataset showed most outliers are real prices, so prices are labelled, not hidden |
| F-24 | Exact duplicate rows are merged (83). No-price products never get a saving, badge or monthly figure (tested). | |
| F-11, F-12, F-13 | A query that loses all its letters (Devanagari), or is only a number or a strength, never matches medicines. Hinglish condition questions open the condition. Abbreviations (ORS, HCQ …) search their ingredient. Only whole-word name matches are answers; look-alikes and one-letter slips go under "Did you mean…?", ranked by the other words typed. Form, unit or route words ("capsule", "ophthalmic") can't decide a generic search result. | Round 1 failures; the first Stage 2 run found the form-word bug |
| F-15 | A name lookup that fails or takes more than 10 s shows "you may be offline" with a retry, instead of "Searching…" for ever. | |
| F-14 | The Check, My medicines, Search, not-in-list, official-medicine, savings, flags and pharmacist-card text is translated into Hindi and Marathi (about 160 strings). **The Hindi and Marathi wording is unreviewed.** | |
| F-21 | Root cause: the photo reader never read the stylised "Dolo-650" heading, so there was no brand word. New fallback: if the composition, pack size **and** printed price read from the strip match exactly one product, the app asks "Is this X?". The person must confirm. | Raw photo-reader text captured |

## 2. Validation

The sets were frozen at `f22c167` before any Stage 2 fix, apart from the P0 sets frozen at `f76be5a`. Intervals are
95% Wilson confidence intervals. "Not blind" means a set was re-run after fixes that its first run prompted.

### Feature results

| Feature | Before Stage 2 | After Stage 2 | ≥90%? |
|---|---|---|---|
| Prescription status vs official text, frozen set (valid cases) | not measured | **123/124** = 99.2% (3 invalid "\*\*\*\*" entries; 1 real miss: a misprinted tissue adhesive not in the catalogue) | yes |
| Prescription status, Round 1 blind oral set | 38/41 | **41/41** | yes |
| Prescription status, external use | 8/10 | 8/10 (the 2 are skin antibiotics, held for the pharmacist) | no |
| Release type correct, products still compared | not measured | **181/182** = 99.5% [97.0, 99.9] (1 disputed rabeprazole control); 112 of 294 held back from comparison, mostly for unrelated reasons | yes |
| Search: Devanagari and Hinglish (never an unrelated medicine) | unrelated medicines shown | **60/60** [94.0, 100] (queries written by the developer: not independent) | yes |
| Search: abbreviations | "ORS" → Orsacot | **40/40** [91.2, 100] | yes |
| Search: one-letter typos, target in the data | 0% (Round 1) | **35/35** (third run: not blind; first run 22/50 overall) | yes, not blind |
| Search: one-letter typos, target not in the data | n/a | 15/15 with no unrelated answer | |
| Identification: held-out brands in the data, found by exact name with the independent composition | not measured | **162/162** (raw 158/162; 4 adjudicated as spelling variants: amoxycillin, ciclosporin, S-metoprolol) | yes |
| Identification: coverage of held-out brands | 61.6% (Round 1 sample) | **162/250 = 64.8%** | no (coverage) |
| Interface fully in Hindi and Marathi (frozen 15 pages × 2) | 18/30 | **30/30** | yes (wording unreviewed) |
| Photo: wrong brand confirmed (32 images, 27 scored; synthetic except 1 real photo) | 0/27 | **0/27** [0, 12.5]; 0 uploads; 5/5 junk images with nothing invented | yes |
| Photo: brand confirmed when the brand is in the data | 9/20 | **9/20** (unchanged: the fallback needs the strip's printed price to match our 2022 MRP exactly) | no |
| Photo: composition read correctly | 23/27 | 23/27 = 85.2% [67.5, 94.1] | no (synthetic set) |

### Regression

| Check | Result |
|---|---|
| Unit tests | **315/315**: 264 original + 27 P0 + 24 Stage 2 |
| Type check, data guard | clean / OK (174,029 products, digest `540e8fec`) |
| Existing browser suite (486), production build with the app's own `/api` server | **486/486** |
| 100 Round 1 journeys | **98/100**: 1 invalid (D2-03), 1 Dolo photo (mock price ₹33.60 vs our 2022 MRP ₹34.27, so the exact-price fallback rightly offers nothing) |
| P0 frozen sets (banned, Note 2, route) | unchanged from Stage 1: 172/172 valid banned, 70/70 controls, 56/56 Note 2, 271/271 route pairs |
| Mixed-route groups; banned products offered | **0; 0** |
| Independent pair precision (raw) | 99.954% [99.931, 99.969], the same 23 known pairs (15 errors in the independent data, 8 disputed) |

**Why the browser suite ran locally.** The Vercel preview of the branch sits behind deployment protection, and
getting past it would need a bypass token (a credential), so I didn't use one. Instead the 486 checks ran against a
production build served with the repository's own `/api` server (`scripts/dev-api.ts`). Live lookup is off there,
as in production.

## 3. Coverage

174,029 products are compared, against 174,267 in Stage 1 (−238). Every change has a recorded reason:

| Reason | Products |
|---|---:|
| Divalproex or mesalazine listings with no stated release form | 151 |
| Exact duplicates merged (same product listed twice) | 83 |
| Pack misread (count = strength): Merocare, His Til, Gonastim | 3 |
| Solvent-only vials | 2 |
| Joined (now readable) | +1 |

## 4. Limitations and open items

- **Not reviewed:** the salt-variant reading of Note 2, the release-type rules, the abbreviation table, the photo
  fallback, and all new Hindi and Marathi wording.
- **The photo fallback rarely helps today.** Our brand MRPs date from 2022, so a real strip's printed price seldom
  matches exactly (F-25).
- **Typo search** can't recover a slip that drops a product from the data, and the typo result is not blind.
- **No independent price source exists:** the second dataset shares an upstream source with ours.
- **OCR:** still validated on 1 real photograph only.
- **Stage 3 items:** F-16, F-17, F-18, F-19, F-20, F-23, F-25; also About, Coverage and other long prose pages in
  Hindi and Marathi.

## 5. Recommendation

The Stage 2 changes meet their acceptance criteria where the plan set them, with the caveats above. No P0 regression
was found. **Ready for your decision on merging to production**, following the same release-verification steps as
Stage 1: production checks, a backup tag and a tested rollback.
