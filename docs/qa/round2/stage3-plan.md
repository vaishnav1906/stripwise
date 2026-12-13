# Round 2, Stage 3 plan: reliability, OCR, pricing and data quality (for approval)

**Status: PLAN ONLY. No source code has changed.** Branch `round2-stage3` (from `3b974a9`; its app and data are
identical to production).

## 0. Production baseline, verified on 13 Dec 2026

| Item | Expected | Found |
|---|---|---|
| Production commit | 2e9399c | **2e9399c** (Vercel API: `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx`, READY) |
| Data digest | 540e8fec | **540e8fec** (live manifest) |
| App bundle | | `index-BayvtK3C.js` (served live) |
| Unit tests | 315/315 | **315/315** (re-run at the production code) |
| Browser checks | 486/486 | **486/486** (re-run against production; `evidence/R2S3-baseline-e2e-live.txt`) |
| End-to-end journeys | 97/100 | not re-run (unchanged since yesterday's production run) |
| Stage 1 rollback deployment | dpl_8qFSNYYwqGZrsptXPKqxn2WfNerK | **READY**: serves data `e3f93f8a` |

Read-only diagnosis for this plan: `evidence/R2S3-*` and `scripts/r2s3-ocr-trace.ts`. The scorecard is in
`scorecard.md`.

---

## 1. Issues

Each issue is marked **Confirmed** (reproduced, with its cause found) or **Suspected** (seen, cause unproven).

### S3-1 (F-24 / safety): the same brand name filed under different medicines. **Suspected, high priority.**

- **Seen.** 97 exact product names appear in two or more equivalence groups. **69 of them have different first
  ingredients**: "Rin 150mg" (ranitidine and roxithromycin), "Edicef 100mg" (cefixime and cefotaxime; cefotaxime has
  no oral tablet), "Cefro 250mg" (ciprofloxacin and cefuroxime), "Gracef 250mg Injection" (ceftazidime and
  ceftriaxone). Searching such a name shows both, each with its own composition.
- **Possible causes.** (a) Genuinely different brands from different makers sharing a name, which is legal and
  happens in India. (b) A mis-filed source row with the wrong composition, which would be a data error.
- **Proposed change.** Adjudicate all 69 against each row's manufacturer and the independent data.
  - Same maker and contradictory compositions → hold both back (`NAME_COMPOSITION_CONFLICT`) until verified.
  - Different makers → keep both, put the maker on the result card, and add a note that "two different medicines
    share this name".
- **Files:** `scripts/ingest/gate.ts` or `pipeline.ts`; `src/pages/Search.tsx`; locales.
- **Validation:** all 69, adjudicated by hand with the evidence recorded. The independent data covers some of them.
- **Coverage:** at most the products under same-maker conflicts (estimate ≤ 100). Exact count after adjudication.
- **Done when:** 0 same-name conflicts left unexplained; every kept homonym shows its maker; regression tests for the
  examples above.

### S3-2 (F-13): slow typo and invalid searches. **Confirmed.**

- **Baseline, production, cold:** typo p50 1.74 s / p95 **7.45 s**; invalid p50 1.16 s / p95 **7.06 s**; common p95
  1.05 s. Warm searches all ≤ 1.4 s.
- **Root causes, read in the code:**
  1. `nearCandidates()` reads the name files **one after another** (up to about 26 sequential requests) to find out
     which ones are split.
  2. It reads **up to 60 files** of full name entries.
  3. It also runs when generic results already exist ("paracetamol" fetched 56 files).
  4. The 10 s timeout is the only limit.
- **Proposed change.**
  - Build a small **typo index** at data-build time: per first letter, the distinct first words of brand names
    (about 25–60 KB per letter) with the name file each lives in. A typo search reads that one file, finds words one
    edit away, then fetches only the 1–3 files holding the matches, in parallel.
  - Skip near-miss search when there are generic or exact answers.
  - Add a 4 s time budget that ends in an explicit "not found / did you mean (incomplete)" message.
- **Files:** `scripts/ingest/shards.ts` (new index files), `src/lib/shards.ts`, `src/pages/Search.tsx`,
  `scripts/guard-data.ts`.
- **Safety checks that must not regress:** the frozen search set (no unrelated answers; ORS; Devanagari; aliases;
  typos) and the P0 suite.
- **Validation:** a frozen list of 30 common, 30 typo and 20 invalid queries, measured cold and warm, 5 runs each,
  on a preview deployment (see §4). Report p50 and p95.
- **Done when:** common p95 < 1.5 s, typo p95 < 2 s, invalid p95 < 1.5 s (cold, measured), with the search sets'
  accuracy unchanged. If a target is missed, the report says so.

### S3-3 (F-10): prices of different ages compared as if current. **Confirmed.**

- **Facts.**
  - Jan Aushadhi prices (1,991 products) come from the official list dated 9 Dec 2026: current and official. 285 of
    those products have no price yet.
  - Brand and chain prices (172,038) are the catalogue's `price(₹)` field, recorded around November 2022. The
    dataset doesn't define the field (MRP or selling price), so they are historical and unverified.
  - 23 products were hand-checked in December 2026.
  - A saving is computed between a 2022 brand price and a 2026 Jan Aushadhi price. Each card shows its own date,
    but the saving sentence doesn't say the two prices are years apart.
- **Proposed change.**
  1. A **price status** on every displayed price:
     - *Current official* (PMBI list, with its date);
     - *Verified* (hand-checked, with its month);
     - *Historical, unverified* (2022 catalogue);
     - *Price unavailable*.
     Shown as a label with the source and date.
  2. A saving that uses a historical price says so in the sentence ("using a 2022 listed price"), and the "best
     saving" badge only goes between prices of the same status.
  3. Genuine low-priced or expensive products stay visible; outliers keep the Stage 2 "confirm at the pharmacy"
     note.
- **Files:** `src/lib/compare.ts`, `src/components/TierView.tsx`, `src/lib/shardTypes.ts` (status field),
  `scripts/ingest/shards.ts`, locales.
- **Coverage:** none.
- **Done when:** 100% of displayed prices carry a status; 0 savings that mix statuses without saying so; arithmetic
  unchanged.

### S3-4 (F-24): the same product listed twice at different prices. **Confirmed.**

- **Seen.** 1,178 cases of the same group, name and pack at different prices (e.g. Tripnor 75/10 at ₹149 and
  ₹180). They are shown as separate products, and the lower one can win the badge.
- **Proposed change.** Show one card with the **price range** and "listed at different prices". The cheapest
  listed price of such a card can't take the badge alone. No rows are deleted.
- **Validation:** duplicate-detection precision and recall on 150 candidate pairs plus 150 random pairs, adjudicated
  by hand. The independent data is used where it has the product.
- **Coverage:** 0 products lost; about 1,178 fewer duplicate cards.
- **Done when:** precision ≥ 95% with a documented reason per merge; recall reported.

### S3-5 (F-21): photo brand confirmation. **Confirmed for the causes below.**

**Trace of the 20 in-data test images:** 9 confirmed, 6 lost at text extraction, 4 lost at brand-word picking,
1 with no composition read (`evidence/R2S3-ocr-trace.txt`).

1. **Brand-word picking discards real brand words (4/20). Confirmed.** "storvas" is in the text, but the picker,
   which relies on capitals and nearby strengths, chooses garbage words ("wees", "ene") instead.
   - **Fix:** compare every word read (any case, ≥ 4 letters) with the **index of known brand first words**.
   - A brand is offered only if its composition equals the one read, as now.
2. **Reading stops as soon as a composition is found. Confirmed.** On the rotated and small images the composition
   is read but the brand isn't, and no further orientations or upscaled crops are tried.
   - **Fix:** continue for a bounded number of passes (other rotations, an upscaled top half), within a time budget,
     until a brand word is found or the budget ends.
3. **The fallback depends on an exact 2022 price. Confirmed.** It rarely fires.
   - **Fix:** remove price from identity entirely.
   - With the composition read but no brand: offer up to 3 **candidates** from the matching composition group,
     ranked by pack size and brand words read. They show as "Is it one of these?". The person confirms, and nothing
     is confirmed automatically.
4. **No explicit "photo unclear" state. Confirmed by code reading.** A blurred photo just shows an empty form.
   - **Fix:** when the reader's confidence is low and no composition is read, show "We couldn't read this photo
     clearly: try again in better light", never a guess.
5. **Similar-looking brands.** Candidates must match the composition exactly. Two brands with the same composition
   are both shown for the person to choose; a single-letter difference never auto-selects.

- **Files:** `src/pages/Photo.tsx`, `src/lib/stripText.ts`, `src/lib/readPhoto.ts`, `src/lib/ocrPreprocess.ts`,
  locales.
- **Development set:** the 32 existing images, which are synthetic apart from 1 real photo, plus any development
  photos you supply.
- **Real-world validation: BLOCKED until you supply photos.** See §3.
- **Measured separately:** brand, composition, strength and dosage form; exact identification; false
  identification; and user-confirmation success (the right medicine among the candidates).
- **Done when (development set):** 0 wrong brands confirmed; brand confirmation on in-data images improves from
  9/20. **No real-world accuracy will be claimed** until the real photo set exists.

### S3-6 (F-14): the remaining untranslated pages. **Confirmed.**

- **Still English in Hindi and Marathi:** About (13 strings), Coverage (5), Product (2), Print (2), MatchLists (2),
  LiveResults (2), StripDiagram, ReportPrice, LiveLookup.
- **Fix:** move them into the locale files. Every visible page then gets the language checker, including error,
  empty, loading, offline and photo-confirmation states.
- **Reviewer package:** `review-package/language-review.csv` (437 strings, 71 flagged SAFETY) is ready for a native
  reviewer. **Wording stays "unreviewed" until a native speaker signs it off.**
- **Done when:** every visible page passes the checker in both languages.

### S3-7 (F-15): offline reliability. **Partly fixed in Stage 2; the rest unmeasured.**

**Tests (Playwright, mobile and desktop):**

- first visit while offline;
- cached data;
- the network dropping mid-search;
- the network coming back;
- empty results;
- corrupted cache;
- slow 3G;
- repeated searches;
- switching between online and offline.

**Fix where a test fails:** a "results from saved data" note when serving from the cache, and a clear "couldn't
complete" message otherwise. Never stuck.

**Done when:** 18/18 scenario runs end in a result or a clear message within 10 s.

### Carried over (not in Stage 3 unless you add them)

| ID | Item | Waiting on |
|---|---|---|
| F-16 | Coverage of held-back combinations | |
| F-17 | Junk descriptors | |
| F-18 | Skin-antibiotic exemption | the pharmacist |
| F-19 | Dependencies | |
| F-20 | Condition wording | the pharmacist |
| F-23 | Content-Security-Policy header | |
| F-25 | Current price source | see §3 |

---

## 2. Validation datasets (frozen and committed before any fix)

| Set | Size | Source of the expected answers | Independent? |
|---|---|---|---|
| Same-name conflicts | all 69 | manufacturer + independent data + label evidence, adjudicated by hand | partly |
| Search performance | 30 common + 30 typo + 20 invalid, × cold/warm × 5 | timing only | n/a |
| Search safety | the existing frozen search set (150) plus a **new** 100-query set (typos from held-out brands; Hindi and Marathi written by the developer) | independent for typos; not for Indic | mixed, labelled |
| Prices | **200 records**, stratified: tablets, capsules, syrups, injections; expensive originators; cheap generics; solvent/diluent cases; missing; PMBI current; hand-checked | see §3 | only the subset with an independent source counts for price accuracy |
| Duplicates | 150 candidate pairs + 150 random pairs | adjudicated by hand | n/a |
| OCR development | the 32 existing images | constructed by me | no |
| **OCR real-world** | **≥ 100 genuine photos, held out completely** | **labelled independently from the strip itself, not from StripWise** | yes, when supplied |
| Offline | 9 scenarios × 2 viewports | scenario outcome | n/a |
| Languages | every visible page × hi/mr | checker + native reviewer | the reviewer is independent |

If a final set is exposed while fixing, I will say so and build a new one.

## 3. Dependencies on you, or outside StripWise

1. **Real medicine photos: needed for any real-world OCR claim.** **At least 100**, of different strips:
   - brands, makers and designs;
   - lighting, glare, blur, rotation, folds and damage;
   - similar names, different strengths;
   - tablets and capsules.

   For each strip, also take one clear flat reference photo and write down (or photograph) the brand, ingredients,
   strength, form, manufacturer, printed MRP and its month. I'll provide a labelling sheet and the test harness. The
   strip's printed MRP doubles as an **independent, current price check**.
   - Privacy: no prescriptions, names or faces in the photos.
2. **Independent current prices.** Candidates:
   - (a) **NPPA ceiling-price lists:** official. They give upper limits for scheduled formulations, not shelf
     prices, and need your **permission to download** from nppa.gov.in.
   - (b) **Printed MRPs** on the real photos.
   - (c) The **current Jan Aushadhi list:** official, but it only covers Jan Aushadhi products.
   - (d) **Manufacturer price lists**, where published.
   - Pharmacy websites (1mg, PharmEasy and others) are not used automatically, because their terms restrict
     scraping. A small manual sample checked by you is possible.
   - If none of these is available, price accuracy is reported as **not measured**, never estimated.
3. **Qualified reviewers.**
   - The pharmacist and regulatory package is ready: `review-package/regulatory-pharmacist-review.md`, one row per
     open item with source, rule, uncertainty, proposed interpretation and the decision required.
   - The Hindi and Marathi package is ready: `review-package/language-review.csv`.
4. **Preview deployments.** After approval, I'll push `round2-stage3` for a Vercel preview build. The preview is
   behind deployment protection, so the browser checks again run against a production build served locally with the
   app's own `/api` server. No bypass token is used.

## 4. Implementation order

| Step | Work | Rebuilds the data? |
|---|---|---|
| 0 | Freeze and commit the validation sets above (except the real photos, which are frozen when supplied) | |
| 1 | **S3-1 same-name conflicts** (safety first) | yes |
| 2 | **S3-2 search performance**: typo index, parallel fetches, time budget | yes (index files) |
| 3 | **S3-3 + S3-4 price status and conflicting duplicates** | yes |
| 4 | **S3-5 OCR**: brand-word index, extra passes, candidate confirmation, unclear-photo state | no (development set only) |
| 5 | **S3-6 translations**, **S3-7 offline** | no |
| 6 | Full regression: unit tests; 486 browser checks; 100 journeys; P0, Stage 2 and new frozen sets; independent pair check; integrity and coverage diff; latency on preview | |
| 7 | Update the scorecard and write the Stage 3 report. **Your approval before any merge.** | |

## 5. Risks

| Change | Risk | Mitigation |
|---|---|---|
| Same-name holds | Genuine products lost | Hold only same-maker contradictions; report the count |
| Typo index | Missed typos, or a new unrelated match | Index only first words; the same safety sets; whole-word rule unchanged |
| Price status | Clutter, or users confused by labels | Short labels; the full date in detail |
| Duplicate merge | Hiding a real variant | Merge only same group + name + pack; show the range; never delete rows |
| OCR candidates | A user picks the wrong brand from a list | Composition must match exactly; candidates show maker and pack; nothing is confirmed automatically |
| OCR extra passes | Slower reading on phones | Time budget; progress shown |
| Translations | Wrong medical meaning | Safety strings flagged for the native reviewer; English kept for medicine names |

## 6. Decisions needed from you

1. **Approve this plan**, or change any item.
2. **S3-1 interim action:** hold back same-name, same-maker contradictions pending verification. Also hold D1/D2
   (Amide 25, Cipladine) until a pharmacist checks the labels?
3. **Permission to download** the NPPA ceiling-price list(s) for the price checks.
4. **Real photos:** can you collect ≥ 100? I'll send the capture and labelling sheet.
5. **Permission to push `round2-stage3`** for a preview deployment (approval to push only; nothing is merged).
