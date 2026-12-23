# QA round 3, batch 1: trust and privacy fixes

Date: 23 December 2026. Branch `batch1-trust-privacy`, cut from `main`. Not merged or deployed.

This answers H3, H4 and the strength-matching part of H2 in `qa-report-triage.md`. Product data is unchanged: shards digest `0bec690c`, 173,434 products. Only the Jan Aushadhi Kendra directory files and the shipped application code change.

## 1. Savings headline (H3)

| Before | After |
|---|---|
| A brand price under **10%** of the group median was treated as a possible data error, and so were official Jan Aushadhi prices. | A **brand** price under **25%** of the other brands' median is treated as a possible data error. It stays listed, with "Unusually low price in our data: confirm it at the pharmacy", but never drives the headline. Official Jan Aushadhi and generic-chain prices are never flagged: they are meant to be much lower. The cut-off is `UNUSUALLY_CHEAP` in `src/lib/compare.ts`. Across the data, 935 of 164,513 brand prices (0.57%) are flagged, against 163 before. |
| Dolo 650: "**86%** less per tablet", against Alice 650mg at ₹0.33 (listed at ₹3.31 for 10 tablets; the brand median is ₹1.90). | Dolo 650: "**79%** less per tablet", against Anglopar 650 at ₹0.48. Alice is flagged. |
| The headline gave no date for either price. | A new line under the headline: "Prices compared: Dolo 650 Tablet, Historical, unverified price (Nov 2022) · not today's shop price; Anglopar 650 Tablet, … What a shop charges today may differ." |
| The percentage counted up from "0%". | The figure is shown as it is, with no animation. A saving is a claim. |
| "Every option is listed below" was followed by "Showing the 50 cheapest of 511", with no way to see the rest. | "Showing the 50 cheapest of 511. **Show all 511**." The button lists every brand. |
| The "Established pharma only" filter cut the list without saying so. | It now says "Showing 24 of 511 brands: only those from established makers." |

**Your call:** 79% still rests on one 2022 listed price that happens to sit just above the cut-off (25% of ₹1.90 is ₹0.475). Raising the cut-off to a third of the median would flag about 1% of brand prices. I kept 25% and made sure the headline says plainly what kind of prices it compares.

## 2. A typed strength belongs to its ingredient (H2)

`src/lib/search.ts`, official generics search:
- A number typed after an ingredient must be that ingredient's strength. "atorvastatin 10" no longer lists "Atorvastatin **20**mg + Ezetimibe **10**mg".
- A combination's total also counts: "amoxicillin 625" finds amoxicillin 500 + clavulanate 125.
- When the words before the number don't name an ingredient ("pantoprazole gastro **resistant** 40"), the nearest word that does is used.
- An ingredient named exactly beats one only a typo away. "amoxycillin 500 mg" no longer lists **ampicillin**, a different antibiotic; that was already happening before this change.
- When one ingredient is asked for, plain products come before combinations: "atorvastatin 10" now starts with Atorvastatin Tablets IP 10mg, "paracetamol 650" with Paracetamol Tablets IP 650 mg.

**Seen but not changed:**
- **A combipack is misread** as a single "clarithromycin 500 mg" product (it also contains amoxycillin 750), so it still appears for "amoxycillin 500 mg". It was the same before; the parser fix belongs to the data stage.
- **"metformin 500 sr"** misses the plain prolonged-release tablet: its label says "prolonged release", not "SR". Also unchanged from before; this goes in batch 2 (search).

## 3. Jan Aushadhi Kendras (H4)

| Before | After |
|---|---|
| 21,951 Kendras carried the **operator's personal name**, and the store card showed it. | The name is **not read, not shipped and not shown**. Kendra rows now have 7 fields (code, name, address, PIN, phone, latitude, longitude). The browser suite's check was changed from "operator shown" to "operator name not shown". |
| `?pin=000000` or `?pin=40001` in a link silently showed an empty form. | "Enter a 6-digit PIN code, like 411001." |
| "Call first to check they have your medicine", but none of the 21,963 Kendras has a phone number. | "Stock varies: ask the store before you rely on it." The result says "3 Jan Aushadhi Kendras with PIN 400001, then 151 more with nearby PIN codes (400…). The official list gives no phone numbers or map positions, so use the address or the map links below. Showing the first 60." |
| Stray characters: `Desai\"`, `Cama& Albless`, doubled commas. | Tidied when the data is built (`tidyText`). No shipped address has an unbalanced quote. |

## Translations

Five new strings and one changed one, in Hindi and Marathi:
- new: `tiers.showAll`, `tiers.establishedCount`, `product.priceBasis`, `store.kendraCount`, `store.first60`;
- changed: `store.lead`.

They were written by the developer and added to `review-package/language-review-package.csv`, marked **AWAITING NATIVE-SPEAKER REVIEW**. `product.priceBasis` is marked SAFETY.

## Tests

| Suite | Production (`a485de2`) | Batch 1 |
|---|---|---|
| Unit tests | 405 | **416**: 11 new in `tests/qa-round3-batch1.test.ts`; `tests/stores.test.ts` now expects 7-field Kendra rows |
| P0 banned variations; Stage 2 (prescription, release type, eye/ear/nose rule) | as validated | identical |
| Search safety (typos 59/60, Hindi 20/20, Marathi 20/20) | as validated | identical |
| Search 150-set | as validated | identical |
| Browser suite | 488/488 | 488/488 (one check changed, see above) |
| Live-lookup safety | 4/4 | 4/4 |
| Offline | 18/18 | 18/18 |
| Journeys | 99/100 (D2-03) | 99/100 (D2-03, unchanged) |

The browser suite first caught a regression in my strength matching ("pantoprazole gastro resistant 40" found nothing). I fixed it before the final run above.

Evidence: `docs/qa/evidence/R3B1-*.txt`.

## Released (23 December 2026)

Merged and deployed on the user's approval ("Merge and deploy").

| Item | Value |
|---|---|
| Merge | `batch1-trust-privacy` fast-forwarded into `main`, `a485de2` → **`ca26587`** (this also brings the two documentation commits that were waiting locally) |
| Before pushing | unit tests 416/416; data guard passed, digest `0bec690c` |
| Production deployment | **`dpl_knVWmzLehGcSBCAppU9WDp1rpe3F`**, READY, alias `stripwise-info.vercel.app` |
| Bundle | `index-DzrHxBnP.js`, the same as the preview `dpl_GWvEcvcrycDb5oSdj72kJrRUwgW8` and the local build that was tested |
| Data | manifest `0bec690c`, 173,434 products; Kendra files byte-identical to the build, 7 fields per row (no operator names) |

**On the live site:**
- browser suite 488/488;
- live-lookup safety 4/4;
- search safety: typos 59/60, Hindi 20/20, Marathi 20/20;
- **offline: 18/18 in 1 of 5 runs.** Failures moved between scenarios 3, 4, 8 and 9.

**Offline is not a batch 1 regression.** In local runs side by side, the previous production build (`a485de2`) passed 18/18 in 1 of 5 runs, and batch 1 in 2 of 5. Scenario 4 ("network back") failed 4 times on the previous build and once on batch 1. This is the intermittent offline problem first seen on 22 Dec (`final-release-audit.md`, section 6a), present in production before this release. Its cause is still not found, and it reproduces often today. Evidence: `docs/qa/evidence/R3B1-offline-ab.txt` and `LIVE-R3B1-offline*.txt`.

**Rollback:** promote `dpl_5y5nS7k5QJJ9mmVZS7kTexHXYm11` (`a485de2`).
