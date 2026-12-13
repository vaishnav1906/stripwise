# Round 2, Stage 3: final validation report (revised)

**Status: NOT MERGED, NOT DEPLOYED TO PRODUCTION.** Production is unchanged: commit `2e9399c`, data `540e8fec`,
rollback deployment `dpl_8qFSNYYwqGZrsptXPKqxn2WfNerK` intact. Branch `round2-stage3` at `6dc4b4c`, preview
`dpl_JAq6xLESsAN6LENS7nPMmC5yqwAW` (data `b4a0f70a`, 173,441 products). **No pharmacist, regulatory or native-language
reviewer has reviewed this stage.** No real photos exist, so there is **no real-world photo-reading figure**. Each
feature is scored on its own; there is no overall accuracy number.

Legend used below: **Verified** (tested, passed, evidence attached) · **Partially verified** (tested with stated
limits) · **Not tested** · **Requires external review** (needs a pharmacist, regulator, native speaker or real data).

Since the first Stage 3 report (`e2d1039`), this round of validation found and fixed five problems, three of them
safety issues:

| Found by | Problem | Fix |
|---|---|---|
| D2-03 investigation | **Single-drug prohibitions were never applied** (pre-existing since Round 1). Rofecoxib, valdecoxib, rosiglitazone, cisapride, tegaserod, rimonabant, astemizole, terfenadine, fenfluramine, systemic gatifloxacin and nimesulide above 100 mg (immediate release) were listed and compared with savings | Each prohibition applied exactly as worded, tied to its official entry (`data/curated/banned-singles.json`). **584 products** held back (`BANNED_SINGLE`, none deleted), **7 under review**. Use-limited entries (letrozole for ovulation, mepacrine for sterilisation, nimesulide under 12) are not product bans and are not applied |
| D7-02 root cause | The photo reader's default layout mode drops a large brand heading | A sparse-text pass, only when a composition is read without a brand |
| End-to-end photo run | The new matcher offered **"Etformin"** for a Glycomet SR strip (the ingredient "metformin" read as a misspelt brand) | Ingredient names, and brands one letter from one, never count as brand evidence |
| Preview test | A "STORVAS CP 10" strip was offered **"Etorvas CV"** (right composition, wrong brand) | A word that is another brand's own name is never taken as a misread |
| Preview test | "N Clomi 100" listed **clomipramine** (an antidepressant) as an answer (pre-existing; production does the same) | In the fallback search, a part-word that begins two different ingredient names is not an answer |

## 1. Preview deployment verification — **Verified**

- `dpl_JAq6xLESsAN6LENS7nPMmC5yqwAW`, built from `6dc4b4c`, state READY, target preview (not production).
- Read on the preview itself: `/data/manifest.json` digest `b4a0f70a`, 173,441 products; bundle `index-*.js` served.
- Access: you signed in to Vercel in the app's browser pane. No bypass token, share link or protection change was used;
  deployment protection stayed on.
- Production checked read-only throughout: digest `540e8fec`.

## 2. Browser tests on the actual preview — **Partially verified**

Evidence: `docs/qa/evidence/R2S3-preview-tests.txt`. The tests ran inside your signed-in tab. The Python suites
could not run there (they use a separate browser that has no sign-in), so they ran on a local production build of the
same commit (§6).

| Area | Result on the preview | Status |
|---|---|---|
| Medicine search | Dolo 650, paracetamol, Pan 40, Telma 40, metformin 500, Augmentin 625, Thyronorm 50, azithromycin, ORS: right medicine first, 0.15–0.69 s; nonsense → "not in our list" | Verified |
| Typo search (frozen 60) | **56/60**, all settle; 3 first-letter slips not covered; 1 right ingredient (mupirocin) but not the brand; no unrelated medicine first | Verified |
| Hindi / Marathi (frozen 20 + 20) | **20/20, 20/20**; no medicine shown as an answer wrongly. Devanagari brand names (पैन 40) give "not in our list" | Verified (queries developer-written); wording requires external review |
| Composition matching | Dolo 650 → paracetamol 650 mg; Telma 40 → telmisartan 40 mg | Verified (spot) |
| Prescription status | Telma 40, Combiflam → Schedule H | Verified (spot) |
| Banned combinations | dispersible nimesulide + paracetamol and its suspension banned; plain tablet not (see §4); control not banned | Verified |
| Single-drug bans (new) | rofecoxib, nimesulide 200 mg banned; nimesulide 200 mg DT under review; nimesulide 100 mg, letrozole not | Verified; requires external review of the rules |
| Price-status labels | 54 of 54 cards labelled on Dolo 650; mixed-date note on the official generic's saving | Verified |
| Duplicate-price warning | shown, with the price range | Verified |
| Shared-name warning | Rin 150: both rows warned, maker named | Verified |
| Held rows | Zextra 600mg, N Clomi 100mg not shown | Verified |
| Photo upload and OCR | drawn Dolo-650 and PAN 40 strips confirmed; Storvas CP: no brand, right composition; blank: retake tips; rofecoxib strip: "couldn't read" (not warned) | Partially verified (synthetic images only) |
| Mobile and desktop layout | 375 px and 969 px: no horizontal overflow on 9 pages, plus 3 Hindi pages | Verified |
| Console errors | only the service-worker registration error, which also happens on **production** in this pane: the app's browser doesn't allow service workers | Verified (no app errors) |
| Network failure and loading | failed data loads → "couldn't load the medicine list" in 0.1 s; Retry recovers | Verified (simulated in-page) |
| Offline behaviour | **cannot be tested in the pane** (no service worker, no network switch) | Not tested on preview; verified locally (18/18) |
| Cold-load speed on Vercel | in-session typo p95 1.13 s only (app already loaded) | Partially verified |

## 3. The 100 end-to-end journeys — **Verified (local production build of `6dc4b4c`)**

**99/100** (Stage 2 release: 98/100). Brand 40/40, banned 11/12, schedule 10/10, condition 10/10, language 10/10,
list 5/5, photo **8/8** (D7-02 now passes), edge cases 5/5. The one failure is D2-03, explained in §4: the journey
expects a ban that the notification's wording doesn't cover. Expected outcomes were fixed before the run and come
from independent sources. The journeys ran locally because the protected preview can't be reached by the test browser;
the preview itself was checked by hand in §2. Evidence: `R2S3-final-journeys.txt`.

## 4. D2-03 (nimesulide + paracetamol) — **Documented; requires external review**

- **Rule:** S.O. 2394(E) of 02.06.2023 prohibits "Nimesulide + Paracetamol **dispersible tablets**" (a re-prohibition
  of S.O. 712(E) of 2016). Separate orders prohibit the injection (S.O. 4393(E), 2018) and the suspension
  (S.O. 4413(E), 2018). None names plain (non-dispersible) tablets.
- **What the app does (verified):** a dispersible tablet is banned; suspension and injection are banned; a plain
  tablet is not, and is compared with its equivalents. The journey entered a **plain tablet** but expected the
  dispersible-only ban, so the journey's expectation, not the app, conflicts with the wording. The app is unchanged.
- **Decision needed (pharmacist / regulatory):** (1) Does S.O. 2394(E) reach plain nimesulide + paracetamol
  tablets? (2) Do mouth-dissolving (MD) tablets count as dispersible (2 products listed)? (3) The nimesulide
  under-12 prohibition (G.S.R. 82(E)) is an age restriction, not a product ban: how should it be shown?
- **Found while investigating:** the single-drug prohibitions gap (see the table above). Also one product listed as
  "nimesulide 500 mg + paracetamol 250 mg" (Nano 500/250): as listed it falls under the over-100 mg ban and is held;
  the strengths may be swapped in the source data, which also needs a label check.

## 5. D7-02 (Dolo 650 photo) — **Root cause found and fixed; verified on synthetic images**

| Candidate cause | Finding |
|---|---|
| Image preprocessing | **Not the cause.** Grey, contrast-stretched, red-channel, inverted and half-size versions all lose the heading the same way |
| OCR extraction | The text under the heading reads perfectly |
| **Text segmentation** | **The cause.** The reader runs in "single uniform block" mode, which drops a heading in a much larger font than the lines below it. In automatic or sparse-text mode "Dolo-650" is read every time, and a crop of the heading alone is read in every mode |
| Brand dictionary | Not the cause: "Dolo 650 Tablet" is listed |
| Candidate ranking | Not the cause (no brand word reached it) |
| Composition matching | Not the cause: paracetamol 650 mg is read and matched |

**Fix:** when a composition is read but no brand, one extra pass reads the same image as scattered text. The price is
not used, and the old price fallback is not restored. Dolo 650 is now confirmed from the heading the image actually
shows. A photo whose brand can't be read still gets "pick from these" (3 or fewer brands) or no brand at all.
Evidence: `R2S3-photo-ui-dev.txt`.

## 6. Re-run of every previous safety guarantee (final code `6dc4b4c`) — **Verified**

| Guarantee | Stage 2 release | Now | Evidence |
|---|---|---|---|
| P0 banned-combination frozen tests | 172/176 (4 invalid cases), 70/70 controls | **identical** | R2S3-final-p0.txt |
| Route-equivalence frozen tests | 122/122, 28/28, 100/100, 21/21 | **identical** | same |
| NOTE 2 (eye/ear/nose prescription) | 56/56 | **identical** | same |
| Prescription classification (frozen) | 123/127 (3 invalid "****", 1 tissue adhesive) | **identical** | R2S3-final-stage2.txt |
| Release type (frozen) | 181/182 | **identical** | same |
| Medicine identification (held-out) | 158/162 raw, 162/162 adjudicated; coverage 162/250 | **identical** | R2S3-final-search150.txt |
| Search safety: Hinglish/Devanagari 60, abbreviations 40 | 60/60, 40/40 | **identical** | same |
| Typo search (Stage 2 set) | 38/50 raw; 35/35 in-data | **42/50 raw; 35/35 in-data**; 0 unrelated first answers | same |
| Search safety (new frozen 100) | — | 56/60, 20/20, 20/20 (local and preview agree) | R2S3-final-search-safety-local.txt |
| Browser checks | 486/486 | **488/488** (2 new photo checks) | R2S3-final-e2e-local.txt |
| Offline scenarios | 1 | **18/18** | R2S3-final-offline-local.txt |
| Unit tests | 315/315 | **339/339** | vitest |
| Data guard and coverage diff | — | passes; 174,029 → 173,441: 584 `BANNED_SINGLE` + 4 held rows, 0 joined | R2S3-single-bans-impact.txt, R2S3-coverage-diff |

No Stage 3 change weakened an earlier guarantee. Search-speed figures (common / typo / invalid p95 1.26 / 1.48 /
1.16 s, emulated mobile) were measured on `281d6e4`; the search code has changed since only by the part-word rule.

## 7. Held rows — **Held; requires external review**

All four rows (Zextra 600mg × 2, N Clomi 100mg × 2) stay held. The verification table (maker, conflicting
compositions, catalogue rows, source evidence, label check needed, decision) is in
`docs/qa/round2/held-rows-verification.md`. No independent source confirms either composition; no label has been
checked.

## 8. Real-photo collection plan — **Ready; not started**

`docs/qa/round2/real-photo-set/README.md` and `labels-template.csv` (32 fields, including every field you listed).
It covers quotas (look-alike pairs, shared names, Jan Aushadhi, modified release, liquids, Hindi packaging), difficult
conditions, privacy, two independent labellers, a frozen 30% development and 70% blind split, and scoring of brand,
composition, strength, form, exact identification, false identification, confirmation and honest uncertainty, each
separately. Generated images are excluded.

## 9. Independent price sources (F-25) — **Investigated; nothing integrated**

`docs/qa/round2/price-sources-investigation.md`. Main points:

- **NPPA ceiling prices** (S.O. 1575(E), 25 Mar 2026, effective 1 Apr 2026; 767 formulations; per unit; GST
  excluded) are legal maximums for scheduled formulations, **not any brand's MRP or shop price**. They can only flag a
  displayed per-unit price above the ceiling as "check". Example spot-checked from the official PDF: paracetamol
  650 mg tablet ₹2.05 per tablet, 500 mg ₹0.93. Many common products (pantoprazole 40 mg tablet) have no ceiling.
- **NPPA new-drug retail prices** are company-specific maximums, not MRPs.
- **The non-scheduled anti-cancer MRP list** (effective 9 Nov 2026) is the only official current brand-MRP source
  found; it covers about 137 anti-cancer medicines.
- **The Jan Aushadhi list** is the source StripWise already uses, so it can't check itself.
- **Printed MRPs on real packs** (from the photo set) are the most practical independent current-price observation.
- Unverified: Pharma Sahi Daam data and terms; the other March 2026 ceiling orders; the Kaggle dataset's origin.

Price kinds stay separate: historical catalogue, ceiling, hand-checked, observed on pack, current retail. None is
shown as another.

## 10. Updated scorecard — `docs/qa/round2/scorecard.md`

## 11. Remaining known risks

| Risk | Severity | Status |
|---|---|---|
| No real-world photo accuracy; all photo figures are synthetic and exposed | high | needs the photo set |
| Brand prices are 2022 historical values; no current price verified | high | labelled; F-25 next |
| Single-drug ban rules are developer-applied from official text | high | **requires regulatory review** of `banned-singles.json`, especially the 7 "review" items and the strength-swapped Nano 500/250 |
| A photo of a banned single drug that isn't in the official salt list reads as "couldn't read", not "banned" | medium | typing it on Check does warn |
| D2-03 plain and MD nimesulide + paracetamol tablets | medium | regulatory decision |
| First-letter typos not found | low | known limit, safe failure |
| Devanagari brand names not recognised | low | safe failure ("not in our list") |
| Hindi/Marathi wording unreviewed (587 strings, 117 safety) | medium | native review |
| Offline and cold-load speed not measured on Vercel itself | low | verified on a local build of the same code |
| 4 held rows, 300 duplicate pairs unadjudicated | low | external review |

## 12. Production merge recommendation

**Technically ready for your decision, with one condition I recommend before merging:** have the 29 single-drug
rules in `data/curated/banned-singles.json` read by a regulatory reviewer, or accept them knowingly. They hold back
584 products. Each rule quotes its official entry and was applied as worded, but no qualified person has checked
them. Everything else in Stage 3 either passed or fails safely, and every earlier safety guarantee is unchanged.

Merging deploys `6dc4b4c` and data `b4a0f70a` to production. The rollback path (`dpl_8qFS…` and the
`prod-before-*` tags) is intact. The decision is yours; nothing will be merged or deployed without your explicit
approval.
