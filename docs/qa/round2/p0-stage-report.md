# Round 2, stage 1: P0 safety fixes

**Scope and status**

- Branch `round2-remediation`; baseline tag `qa-round1-baseline` (`5dd6e4d`).
- Validation sets frozen at `f76be5a`, before any fix.
- Not merged or deployed. **No pharmacist has reviewed this stage yet**; the open questions are in
  `pharmacist-review/01-P0-decisions.md`.

## What changed, and why

| ID | Change | Files |
|---|---|---|
| F-03 | The banned matcher compares dosage-form families: oral liquids (syrup, suspension, oral solution, liquid, oral drops) and parenteral (injection, infusion). It compares liquid strengths per ml, per 5 ml and per 10 ml, and recognises official spelling synonyms (chlorphenamine, flupenthixol, benzhexol, the L-methylfolate variants and others). A ban that names no strength covers every strength. One matcher serves the data import, comparison pages and the Check page. | `src/lib/banned.ts`, `scripts/ingest/banned.ts` |
| F-04 | Category bans are now checked. Member substances are listed by WHO ATC class in `data/curated/banned-classes.json`; the notification and date always come from the official CDSCO entry. Categories that need a judgement are **"review"**: the product is listed but shows no alternatives, savings or online sellers, with a neutral note in en, hi and mr. | `data/curated/banned-classes.json`, `src/components/BannedWarning.tsx`, `src/components/TierView.tsx`, `src/lib/compare.ts`, shard format (optional 6th field) |
| F-05, F-06 | Schedule H Note 2: eye, ear and nose preparations containing an antibiotic or a steroid are never exempt. The class lists now include amikacin, framycetin, bacitracin, loteprednol, difluprednate, fluorometholone and others. Note 4 adds hydroquinone. The exemption wording is corrected in all three languages. | `src/lib/schedules.ts`, `src/locales/*.json` |
| F-01 | The route stated on the label (eye, ear, eye/ear, nose, mouth, vaginal, rectal, oral drops) is part of the equivalence key. Drops with no stated route get no key and are held back (`AMBIGUOUS_ROUTE`). Route words no longer leak into ingredient names. The Check page offers eye, ear, eye/ear, nasal and oral drops, and explains when "Other drops" can't be matched. | `src/lib/normalise.ts`, `src/lib/canonical.ts`, `src/lib/match.ts`, `scripts/ingest/gate.ts`, `src/pages/Check.tsx` |
| F-02 | A two-ingredient catalogue row named with **Gold, LB, Trio or Triple** is no longer "confirmed" by matching numbers. A wider word list was measured and dropped: on the independent development data it caught no real truncation and would have held back 3,938 correct products. Single-ingredient rows are not held back by suffix (0 of 72 were combinations), so Telmispa H goes to the review package instead. | `scripts/ingest/corroborate.ts` |

## Results

Measured on the rebuilt data (digest `e3f93f8a`). Intervals are 95% Wilson confidence intervals.

| Check | Round 1 | Round 2 |
|---|---|---|
| Mixed-route groups (labels read by an independent reader) | 23 groups, 826 products | **0** of 9,574 groups |
| Frozen route pairs: safety-critical (eye vs ear, nose vs eye ...) | not measured | **28/28** [87.9, 100] |
| Frozen route pairs: labelled vs unlabelled | not measured | **21/21** [84.5, 100] |
| Frozen route pairs: eye vs eye/ear (precaution) | not measured | 122/122 [96.9, 100] |
| Frozen route pairs: same route stays together | not measured | 100/100 [96.3, 100] |
| Round 1 adversarial set (74) | 5 false equivalences | **0** false equivalences; 1 safe miss (1% w/w vs 10 mg/g) |
| Banned products offered in the live data | 52 specific + ≥23 category | **0** |
| Check-page Round 1 cases | 9/19 | **19/19** |
| Frozen banned variations, valid cases | not measured | **172/172** [97.8, 100] (see the note below) |
| Frozen banned controls (no false ban) | not measured | 70/70 [94.8, 100] |
| Frozen Note 2 cases (prescription-only) | not measured | **56/56** [93.6, 100] |
| Official external-use cases (Round 1 set) | 5/10 | 8/10 (the 2 left are F-18, held until a pharmacist confirms) |
| Independent pairwise precision (raw, automated) | 99.865% [99.829, 99.893] | **99.954%** [99.931, 99.969] |
| Independent pairwise precision (after review; disputed pairs counted as errors) | 99.910% | **99.984%**: 8 disputed pairs (Amide 25, Cipladine ointment); 15 were errors in the independent data |
| Accepted products with a missing ingredient (independent) | 5 | **0** |
| Unit tests | 264/264 | **291/291** (27 new P0 regression tests) |
| Type check | clean | clean |
| Existing browser suite (486), local production build | 486/486 (live) | **484/486**. The 2 failures are the "no console errors" checks: the local preview has no `/api` function, so `/api/lookup?status=1` returns 502 there (200 in production). This comes from the test setup, not the code. |
| 100 Round 1 journeys, local production build | 86/99 valid | **92/99 valid**. Banned 11/11 valid; the 7 failures are open later-stage items: F-07 (2), F-14 (4), F-21 (1). D2-03 is an invalid test (plain vs dispersible nimesulide + paracetamol). |

**Note on the banned set.** It was frozen before the fixes, but it is not fully blind:

- The first run exposed two matcher bugs: numbers in vitamin names, and a leading "calcium" being dropped. They were
  fixed and the set was run again.
- 4 of its 176 positive cases are invalid, because the generator stripped the "(SR)" and "kit" qualifiers the bans
  depend on.
- Both points are recorded in `validation/KNOWN-ISSUES.md`. Counting the invalid cases, detection is 172/176
  (97.7%).

## Coverage

The comparison data holds 174,267 products, down from 175,004 (−737). Every removal has a reason
(`evidence/R2-coverage-diff.txt`):

| Reason | Products | Why it is right |
|---|---:|---|
| Banned combination (specific or category) | 187 | Prohibited under Section 26A |
| Drops with no route on the label | 84 | They could be eye, ear, nose or oral: never compared |
| Gold/LB/Trio two-ingredient listing, not confirmed | 466 | Possibly truncated; some may be true two-drug products (for example Bigfun Gold), a cost of the precaution |

18 more products (11 groups) are still listed but are not compared: they are "under review" for a category ban.

## Still open after this stage

- **Pharmacist and regulatory review** of every item in `pharmacist-review/01-P0-decisions.md`.
- The P1, P2 and P3 items (F-06 is done here; F-07 to F-25 remain).
- Real-photo OCR validation (needs photographs from the owner).
