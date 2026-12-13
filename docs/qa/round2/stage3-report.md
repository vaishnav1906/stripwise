# Round 2, Stage 3: report for approval

**Status: NOT MERGED, NOT DEPLOYED TO PRODUCTION.** Branch `round2-stage3`, pushed for a Vercel preview build only
(`dpl_3cswziL2E8F81i9Zo85Y6fAN4UKq`, built from `e2d1039`). The preview is behind Vercel deployment protection: the
CLI confirms it serves data digest `58981673` (174,025 products), but no browser test ran against it (no bypass token
is used). Production is unchanged: `2e9399c`, data `540e8fec`, rollback `dpl_8qFSNYYwqGZrsptXPKqxn2WfNerK` intact.

**No pharmacist, regulatory or native-language reviewer has reviewed Stage 3.** The Hindi and Marathi text is
developer-written. No real-photo set exists yet, so **there is no real-world photo-reading figure** in this report.
Each feature is scored on its own; there is no overall accuracy number.

## 1. What changed

| ID | Change | Products affected |
|---|---|---|
| S3-1 (F-24) | A brand name a single maker uses for two different compositions is held back (`NAME_COMPOSITION_CONFLICT`) until verified. A name that different makers use for different medicines stays (it is legal), and search now marks it: "Different medicines are sold under this name: check the composition on your strip", with each maker's name. | 4 rows held: Zextra 600mg (tolmetin / amtolmetin guacil), N Clomi 100mg (clomiphene / enclomiphene), both Dr Reddy's and Suremed rows; 67 shared names marked |
| S3-2 (F-13) | Typo search reads one small index per first letter (≤ 142 KB, 28 KB compressed) instead of up to 60 name files one after another; matching files are fetched together. It is skipped when a generic already answers, and has a 4 s budget. Swapped neighbouring letters count as one slip. | none |
| S3-3 (F-10) | Every price shows its kind: **Official price · current list (Dec 2026)**, **Price checked by hand · month**, **Historical, unverified price (Nov 2022) · not today's shop price**, or **No price available**. A saving between prices of different dates says so. The "best saving" badge only goes between prices of the same kind. The spoken summary still names the biggest saving and adds that the prices are from different dates. | display only |
| S3-4 (F-24) | The same name and pack listed more than once at different prices shows "Listed more than once in the source at different prices (₹a to ₹b): check the printed MRP", and can't win the badge. **No row was deleted or merged.** | display only |
| S3-5 (F-21) | The photo's brand is looked for among products with **exactly** the composition read, in every word read (not only capitalised ones), allowing one misread letter in names of 6+ letters. A word that is part of an ingredient's name is never taken as a brand, and a tie between two brands offers nothing. **The Stage 2 pack-and-price fallback is removed: a price never decides which medicine a strip is.** The reader keeps trying other turns and versions (within the existing 45 s budget) until the brand is found too. With no brand read and 3 or fewer brands of that composition, those are offered to choose from, with a warning. An unreadable photo shows retake tips. | none |
| S3-6 (F-14) | The rest of the English UI text (About, Coverage, product, print, live results, strip diagram, price report, live lookup, store rows) is translated: 147 new keys, 43 marked SAFETY in the review sheet. Text printed on strips stays English, as on real strips. | none |
| S3-7 (F-15) | Every page says when the phone is offline and that what it shows is saved data that may be out of date. | none |

## 2. Validation

Sets frozen at `1ea1e5d` before any Stage 3 fix. Expected answers for the 40 Hindi/Marathi queries were written
after the freeze but **before** any run (`b06c711`); they are developer-written. 95% Wilson intervals.

### Stage 3 targets

| Measure | Before | After | Target | Met? | Notes |
|---|---|---|---|---|---|
| Search p95, common (30, cold, emulated mobile link) | 7.37 s | **1.26 s** | < 1.5 s | yes (local) | same machine and method, before/after; **not measured on Vercel** |
| Search p95, typo (30) | 7.29 s | **1.48 s** | < 2 s | yes (local) | data files fetched: max 68 → 9 |
| Search p95, invalid (20) | 6.55 s | **1.16 s** | < 1.5 s | yes (local) | |
| Offline scenarios ending in results or a clear message within 10 s | 1 measured | **18/18** (9 × desktop, mobile) | 18/18 | yes (local) | first offline visit shows the browser's own offline page (nothing saved yet); slow 3G first search 7.1–7.2 s |
| Prices showing their kind (frozen 200) | none | **200/200** | 100% | yes | |
| Prices traceable to a source row or dated hand check | | **154/154** brand/chain | | yes | 7 apparent mismatches adjudicated: 5 hand-checked, 2 raw duplicates. **No price is verified as current** |
| Photo brand, 20 diagnosis images (recorded OCR text) | 9 confirmed | **12 correct, 0 wrong, 8 none** | | | **development measure, not blind**: these images found the faults. 5 wrong offers appeared in the first re-score and were fixed |
| Photo brand, tricky images (5 combination strips) | 0 wrong | **0 wrong** | 0 | yes | none of them offered a brand |
| Photo brand, real photos | not measured | **not measured** | ≥ 100 photos | **no** | needs the photo set |

### Frozen search-safety set (new, 100 queries)

| Part | Result [95% CI] | Notes |
|---|---|---|
| One-letter typos of held-out brands | **56/60** = 93.3% [84.1, 97.4] | 3 failures are slips in the **first** letter (lOmark, uLpibose, TIRAGEN), which the typo index does not cover; 1 (Supimocin) showed the right ingredient's generic but not the brand. **0 unrelated medicines shown first.** Not tuned against: a first-letter fix would be a Stage 4 change measured on a new set |
| Hindi | **20/20** [83.9, 100] | developer-written queries |
| Marathi | **20/20** [83.9, 100] | developer-written queries |

### Regression (nothing may get worse)

| Check | Result |
|---|---|
| Unit tests | **329/329** (14 new Stage 3 tests; 1 Stage 2 test of the removed price fallback retired; 1 badge expectation updated to the same-kind rule) |
| Browser checks (local production build) | **486/486** |
| P0 frozen sets (bans, route pairs, NOTE 2) | identical to the Stage 2 release |
| Stage 2 frozen sets (schedules, release) | identical to the Stage 2 release |
| Stage 2 search set and held-out identification | Hinglish/Devanagari 60/60, abbreviations 40/40 (unchanged); typos **42/50** raw (Stage 2 release 38/50): every target in the data offered (35/35), the 8 failures are targets not in the data, none answered with an unrelated medicine; identification 158/162 raw, the same 4 spelling variants as Stage 2 (amoxycillin, ciclosporin, S-metoprolol), 162/162 adjudicated |
| 100 journeys | **98/100**, the same 2 failures as the Stage 2 release: D2-03 (nimesulide + paracetamol 325 mg, a ban that depends on the dispersible form, open since Round 1) and D7-02 (the Dolo photo: the brand word is never read; the price fallback that could have matched it is now removed on purpose) |
| Coverage diff vs production | 174,029 → 174,025: exactly the 4 held rows left, 0 joined |
| Data guard | passes; digest `58981673` |

### Not done or not measurable in Stage 3

- **Real-photo accuracy**: no photos collected. The capture and labelling sheet is in the plan; needs you.
- **Current prices**: no independent current source. You approved downloading the NPPA ceiling-price lists; they were
  **not downloaded** in this stage because S3-3 needed only status labelling. They are the next step for F-25.
- **Duplicate-pair adjudication** (300 frozen pairs): needs a person who is not the developer; not scored.
- **Latency on Vercel**: blocked by deployment protection. Opening the preview yourself, or allowing a test on it,
  would measure it.
- **Reviewer packages**: unchanged from the plan, plus 147 new strings in `language-review.csv`.

## 3. Decisions needed

1. Approve merging `round2-stage3` into `main` (this deploys to production), or ask for changes.
2. Confirm the 4 held rows (Zextra 600mg, N Clomi 100mg) stay held until a label check.
3. The photo set: can you collect ≥ 100 real strip photos? Without it no real-world photo figure can be reported.
