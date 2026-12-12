# Round 2, Stage 2 plan: P1 accuracy fixes (for approval)

**Status: PLAN ONLY.** No source code has changed. Work will happen on branch `round2-stage2` (from `7312cdc`).
Production stays on Stage 1 (`f35ea46`, data `e3f93f8a`), with the rollback tags, the repository bundle and the
previous Vercel deployment kept as they are. Nothing is merged or deployed without your approval.

Inputs re-read: the Round 1 report, the Stage 1 report and release verification, the issue tracker and the frozen
validation sets. The diagnosis below was done read-only on the live release data (`evidence/R2S2-impact-estimates.txt`,
`scripts/r2s2-diagnose.ts`). Not repeated: any P0 work. The P0 regression suite runs after every Stage 2 change.

---

## 0. Where each feature stands against the 90% target

Each feature is measured separately; the figures are not combined into one overall number.

| Feature (independently measured) | Current result | ≥90%? | In Stage 2? |
|---|---|---|---|
| Exact brand search | 308/308 found | yes | no |
| Composition of identified products (independent data) | 9,457/9,481 = 99.7% | yes | no |
| Equivalence pair precision | 99.954% raw | yes | no (and not used as an overall figure) |
| Banned-combination detection (valid frozen cases) | 172/172 | yes (not fully blind) | no |
| Prescription status, oral (blind official check) | 38/41 = 92.7% | borderline | **yes (F-07)** |
| Prescription status, external use | 8/10 | no | F-18 waits for the pharmacist |
| Release type correct for products whose label states one | not measured: 90 labelled DR/EC products sit in immediate-release groups | unknown | **yes (F-09)** |
| Price arithmetic | 100% (500 calculator inputs; 20,649 comparisons) | yes | F-22 rounding only |
| Search with a one-letter typo | 0/565 found; 12 led to another medicine | no | **yes (F-13)** |
| Devanagari medicine-name search | 0 correct; returns unrelated medicines | no | **yes (F-11)** |
| Interface fully in Hindi or Marathi (journeys) | 6/10 | no | **yes (F-14)** |
| Photo: brand confirmed when the brand is in the data | 9/20 = 45% (mostly synthetic images) | no | **yes (F-21)**, but real-photo validation stays blocked |
| End-to-end journeys (valid) | 92/99 = 92.9% | yes | the remaining failures are Stage 2 items |

---

## 1. Issues, fixes, validation, impact, risks and acceptance

### F-07: missing prescription classifications (P1)

**Root causes found:**

1. **Slips in the official list's own text** stop exact matching:
   - "Clopidogre**!** Bisulphate": 427 clopidogrel products shown "not listed";
   - "Isosorbide Dinitrate**/**Mononitrate": "/" isn't split, so 133 products are missed;
   - "**5-**Fluorouracil", "Danazol**e**", "Digoxin**e**", "**D-**Penicillamine";
   - "Monte**i**ukast Sodium": 298 products shown "not listed".
2. **A different salt of a listed drug**, which needs a reading of Note 2: metoprolol **succinate** (730) vs listed
   metoprolol **tartrate**; mycophenolate **sodium** (59) vs **mofetil**; valproic acid vs sodium valproate;
   alendronic acid vs alendronate sodium.

**Fix:**

- (a) Add the source slips to the existing `TYPOS` table, split "X Y/Z" entries, and strip a leading locant
  ("5-", "D-"), each with a citation. This is direct evidence, so it applies straight away.
- (b) The salt variants are a regulatory interpretation (Note 2: "the salts … of the above substances"). Show them
  as **"Prescription (Sch. H): same medicine as the listed salt; under review"**, which errs on the safe side and is
  marked for the regulatory reviewer. They are not presented as settled.
- (c) Never match different drugs (progesterone vs medroxyprogesterone, loratadine vs desloratadine, phenytoin vs
  fosphenytoin). These go in as negative regression cases.

**Validation:**

- A new frozen set of **≥120 cases** read **independently from the official CDSCO Drugs Rules PDF**: every
  Schedule H, H1 and X entry whose spelling differs from the app's key, plus 60 random entries and 30 unlisted
  controls.
- **Needs your permission** to download the official PDF (cdsco.gov.in, about 6 MB).
- Plus Round 1's blind 41 oral cases.

**Coverage impact:** none. Classification only.

**Regression tests:** each corrected entry; the three must-not-match pairs; the salt-variant "under review" note.

**Risks:** over-matching a fuzzy name to the wrong drug. Mitigation: a hand-listed table, no new fuzzy rule.

**Done when:** ≥97% of the new official set agrees (95% CI lower bound ≥ 90%); 0 must-not-match errors; every
salt-variant case shows "under review", never "unlisted".

### F-09: release type (P1)

**Root causes found:**

1. "DR", "EC", "delayed release", "enteric coated" and "gastro-resistant" next to the dosage form are not always
   read: 90 such products sit in immediate-release groups (mesalazine 400 "Tablet DR"; duloxetine + pregabalin
   "Capsule DR").
2. "DR" at the **start** of a brand name ("DR Cvdol", "DR X") is a brand, not a release type, so the matching must
   depend on where "DR" sits.
3. Some medicines exist only in modified-release forms, but most of their listings don't say so:
   - duloxetine: 341 "immediate";
   - divalproex: 131 "immediate", though it exists as both DR and ER;
   - mesalazine: 43 "immediate" (DR and PR exist);
   - dimethyl fumarate: 10.
4. Misspellings such as "relase" and "sustain release": 2 products.

**Fix:**

- (a) Read the release type from words next to the form ("Tablet DR", "DR Tablet", "(DR)") and from the full
  phrases, never from a leading brand word.
- (b) Medicines with **one** modified-release form only (duloxetine: DR; dimethyl fumarate: DR) get that type when
  the label says nothing.
- (c) Medicines with **several** modified-release forms (divalproex, mesalazine): products that don't state which
  are held back as `AMBIGUOUS_RELEASE`. They are not compared, because ER and DR are not interchangeable.
- (d) Add the misspellings.
- (b) and (c) rest on pharmacological facts, so the list goes to the pharmacist package.

**Validation:**

- A frozen set of **≥200 products** from the **held-out half** of the independent data whose **name states a
  release type**: SR, ER, XR, CR, DR, EC, MR, OD, DT, MD and their spelled-out forms. The label text is the
  ground truth.
- Plus 50 whose name states none, as controls.

**Coverage impact:** about 175 products held back (divalproex 131 + mesalazine 43, unless their labels say). About
341 duloxetine and 10 dimethyl fumarate products move to delayed-release groups, staying compared.

**Regression tests:** "DR Cvdol" (immediate), "Mesacol Tablet DR" (delayed), "Divalproex 500 Tablet" (held back),
the duloxetine default, and the misspellings.

**Risks:**

- A wrong single-form assumption would mis-group products. Mitigation: only two substances, a cited list and
  pharmacist review.
- Coverage loss for divalproex and mesalazine. Shown as "not compared: release type not stated".

**Done when:** ≥95% of the frozen release set is classified correctly (lower bound ≥ 90%); 0 immediate-release
groups containing a product whose label states DR/EC/SR/ER/CR/XR (independent label reader); the P0 suite still
passes.

### F-10 (+ F-22): price outliers, misleading savings, rounding (P1)

**What the diagnosis showed:**

- 189 products are priced under 10% of their group's median, and 166 over 10×.
- **Most are not errors.** Of 14 outliers found in a second dataset, 11 have the same price there. They are mostly
  expensive originator brands (Viagra, Xeljanz, Sprycel).
- **That second dataset isn't independent for prices.** 37% of 4,093 matched products are exactly 0.85 × the MRP,
  which points to a shared upstream source. So no independent price source is available.
- Definite errors:
  - 5 solvent/diluent-only rows inside drug groups ("DOCETERE 120MG SOLVENT");
  - 1 pack misread ("Merocare 250mg … vial of 250 injections");
  - the percentage is computed from the rounded per-unit saving (F-22).

**Fix:**

- (a) Hold back solvent, diluent and water-for-injection rows from drug groups.
- (b) A pack count equal to the product's own strength number ("250mg … 250 injections") is a misread
  (`UNPARSED_PACK`).
- (c) **Badge policy:** an alternative whose unit price is below 10% of the group median still shows its saving,
  but it **cannot win the "best saving" badge**, and it carries "Unusually low price in our data: confirm at the
  pharmacy". Prices are not hidden, because most are real.
- (d) Compute percentages from unrounded values.

**Validation:**

- All 250 new comparisons are recomputed from the raw MRP and pack (arithmetic).
- A hand review of **all** solvent/pack cases, plus a random 50 of the outliers.
- **Limitation, stated:** no independent current-price source exists, so price correctness itself can't be
  certified. F-25 (2022 MRPs) remains.

**Coverage impact:** −6 products (5 solvents + 1 misread). Outliers stay listed.

**Regression tests:** solvent row excluded; Merocare pack held back; an outlier never gets the badge; the
percentage is computed from unrounded values (the Round 1 16-case set).

**Risks:** a hidden genuine saving if the threshold is too strict. Mitigation: the badge is removed, not the saving.

**Done when:** 250/250 arithmetic checks pass; 0 badges on low outliers; 0 solvent/diluent rows in drug groups;
F-22 0 cases off by more than 1 point.

### F-11, F-12, F-13: Hindi/Marathi/Hinglish search, aliases, typos (P1/P2)

**Root causes found:**

- The query cleaner strips every non-Latin letter, so "पैन 40" becomes "40" and matches any 40 mg product.
- Brand prefix matching lets "ORS" hit "Orsacot", and "Relide" hit "Relidep" **as if it were the medicine**.
- Hinglish filler words ("sugar ki dawa") match brand names ("Sugar Free").

**Fix:**

- (a) If a query loses its letters in cleaning, or is numbers only, show **"No match: try the English name, or the
  condition"** and never strength-only matches.
- (b) A small alias table (ORS, BP, sugar, B12, D3, PCM ...), mapped to an ingredient or a condition. Hinglish filler
  words (ki, ka, ke, dawa, dawai, goli) are ignored for product matching.
- (c) Name results that only **start with** the typed word, or are a typo correction, move to a labelled
  **"Did you mean…?"** list. They are never ranked as the answer.
- (d) Devanagari brand names: add transliterations only for a short list of common medicines, **each marked
  "unverified" until a native speaker checks it**. Without that check, (a) still guarantees no unrelated medicine is
  shown.

**Validation:**

- A new frozen set of **≥150 queries**:
  - 60 Devanagari or Hinglish;
  - 40 aliases or abbreviations;
  - 50 one-letter typos of held-out independent brands.
- Pass rule: the right medicine, or an explicit "no match / did you mean". **Never an unrelated medicine.**
- Plus Round 1's 565 typo variants.
- I write the Devanagari queries myself, so that part is **not independent**, and the report will say so.

**Coverage impact:** none.

**Regression tests:** "पैन 40", "मेटफॉर्मिन 500", "ORS", "sugar ki dawa", "Relide", "40", "500".

**Risks:** fewer results for real typos. Mitigation: "Did you mean" keeps them one tap away.

**Done when:** 0 unrelated-medicine first results on the new set; ≥90% of the typo set surfaces the right brand
under "Did you mean" (lower bound ≥ 85%, stated); exact-name search stays at 100% on Round 1's 308.

### F-14: Hindi and Marathi interface (P2, in scope as requested)

**Root cause:** English text written directly in the page code:

| Page or component | English strings |
|---|---:|
| Check | 20 |
| My medicines | 15 |
| Medicine | 7 |
| Lookup | 6 |
| Live results | 6 |
| Search | 3 |
| Not found | 3 |

About, Privacy and Coverage have longer prose and are left for Stage 3.

**Fix:** move these strings into the en/hi/mr locale files.

- The Hindi and Marathi text is drafted by me and **marked for native-speaker review**.
- Medical terms reuse the existing reviewed wording where it exists.

**Validation:** the 10 Round 1 language journeys, plus 20 new ones (10 pages × 2 languages), plus a check that
every key exists in all three languages with matching placeholders.

**Coverage impact:** none.

**Regression tests:** a key-parity test; a test that no English sentence is left on the Check or My medicines page
in hi/mr.

**Risks:** inaccurate medical wording in Hindi or Marathi. Mitigation: the review flag; English medicine names kept
as printed.

**Done when:** 30/30 language journeys pass; 0 missing keys; the review flag recorded.

### F-15: offline search hangs (P2, in scope as requested)

**Root cause:** a failed data fetch leaves "Searching…" on screen for ever.

**Fix:** catch the failure and show "You're offline: searches you've done before still work" with a retry button,
after a fetch error or 10 s.

**Validation:** Playwright offline tests: an unseen search, a seen search, the Check page, conditions.

**Done when:** an unseen offline search shows the message within 10 s; seen searches still work.

### F-21: photo brand confirmation (P2, in scope as requested)

**What the diagnosis showed:** the brand word "dolo" *is* found in the mock-up's text, so the miss happens further
along. The raw text the photo reader produces still has to be captured.

**Fix:**

1. Capture the raw text the photo reader produces for every failing test image.
2. Fix the identified step only if the fix can't confirm a wrong brand.
3. Keep the rule that the composition must match **exactly**.

**Validation:**

- The 32 existing images, with the 5 adversarial ones as must-not-confirm cases.
- **Real-photo validation stays BLOCKED** until you provide ≥100 genuine strip photos.

**Done when:** 0 wrong confirmations; brand confirmation on the in-data images improves. The figure will be reported
as synthetic-image-only.

### F-24: duplicates and missing prices (P3, in scope as requested)

**Fix:**

- Collapse **exact** duplicates (same group, name, pack and MRP): 83 rows.
- Keep the 285 no-price products, and prove they never get a saving, a badge or a monthly figure.

**Done when:** 0 exact duplicates; a regression test for no-price products.

---

## 2. Out of Stage 2 (Stage 3 or later)

| ID | Item | Waiting on |
|---|---|---|
| F-16 | Held-back coverage | |
| F-17 | Junk descriptors | |
| F-18 | Skin-antibiotic exemption | pharmacist |
| F-19 | Dependency upgrades | |
| F-20 | Condition wording | pharmacist |
| F-23 | CSP header | |
| F-25 | 2022 MRPs | your decision |
| OCR | Real-photo validation | your photos |
| Review | Clinical and regulatory sign-off | qualified reviewers |

## 3. Order of work and checkpoints

1. Freeze the new validation sets (F-07, F-09, F-11/12/13, F-14 journeys) and commit them **before** any fix.
2. F-07, then F-09: each needs a data rebuild, then the full P0 regression suite and the coverage diff.
3. F-10 + F-22 + F-24, then a rebuild.
4. F-11/F-12/F-13, then F-15, F-14 and F-21 (app code only, no rebuild).
5. Final run: unit tests, the 486 browser checks (on a Vercel **preview** deployment of the branch, so `/api` is
   present), the 100 Round 1 journeys, all frozen sets, the P0 suite, the integrity scan, and a coverage diff
   against `e3f93f8a`.
6. A Stage 2 report, then **your approval** before any merge.

## 4. What I need from you

1. **Approve this plan**, or change any item.
2. **Permission to download** the official CDSCO Drugs Rules, 1945 PDF from cdsco.gov.in, for the independent
   F-07 check.
3. **Permission to push the `round2-stage2` branch.** Vercel would build a **preview** deployment, not production,
   which gives a production-equivalent environment for the 486 checks.
4. Still open from before: the real strip photos, a pharmacist and regulatory reviewer, a native Hindi/Marathi
   reviewer, and the F-25 price-source decision.
