# QA batch 5A: safety and broken things

Date: 27 December 2026. Branch `qa-batch5a`, cut from `main` at `cfb5eb1`.

This answers the first part of the deep QA of 27 December (`external-deep-qa-2026-12-27.md`; triage in `deep-qa-triage-2026-12-27.md`).
- **Product data unchanged:** shards digest `0bec690c`, 173,434 products.
- **Saridon unchanged.** It is not on our record of bans in force; the question stays with the regulatory reviewer (G3, whose court citation is corrected here).

## What changed

**Savings banner (D2).** Broken on every screen wider than 760 px since batch 4A, by the "not medical advice" line that batch added. The text now sits in one column of its own, so another added line can't break it again.

**Unusual amounts (D3).** Above 10 a day of tablets, capsules, sachets, vials or doses, the app asks "That comes to 100 a day. Is that right?" before it shows any monthly cost or saving. This applies in My list, in the calculator on medicine pages, and in Check, links included. The answer counts for that amount only. After confirming, the page says StripWise can't tell whether the amount is safe.
- **This is not a dose check.** The app has no maximum doses, and 10 a day of some medicines is already dangerous (10 tablets of Dolo 650 are 6.5 g of paracetamol). A maximum-dose table needs a pharmacist and a source.

**Wrong numbers.** Zero, negative numbers and part-tablets in a pack are now explained beside the box. In My list they no longer erase what was saved. **Also fixed:** emptying the monthly amount to retype it used to remove the box.

**Price warnings (D8).** The "unusually low" warning was drawn only beside a saving, so it vanished when the price compared with was lower still, and on Check. It now sits beside the price wherever that price is listed, and on the product's own page, and the page says what the rule is (under a quarter of the middle brand price). Which prices are flagged, and which product wins the headline, did not change.

**Thyroxine (D4).** Shown as "Thyroid hormone" instead of the official list's group name "Anti-Thyroid". Carbimazole and methimazole keep it. No other group name changed.

**mg, mcg and g in search (D6).** One conversion rule is shared by search, Check and the equivalence keys. "levothyroxine 0.05mg", "digoxin 250mcg" and "thyronorm 0.05mg" now find their products. Checked for every single-ingredient official medicine (over 1,000): the same results in mg and in mcg.

**Tablet icon.** The circle with a line through it looked like a "prohibited" sign. It is now a tablet seen from the side.

## Found while testing this batch

The new layout suite and the screenshots caught two faults of my own before release: the new warning squeezed Genlide's title ("Genlid / e"), and long price notes squeezed the warnings at tablet width. Both are fixed. The suite now also checks for titles broken inside a word.

## Translations

Ten new strings in Hindi and Marathi are on the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**. The five about amounts are marked SAFETY.

## Tests

All runs used the final build (`index-K4vlLBzR.js`), local, under the site's security policy.

| Suite | Production (`cfb5eb1`) | Batch 5A |
|---|---|---|
| Unit tests | 483 | **506**: 23 new in `tests/qa-batch5a.test.ts` |
| **New:** layout at 7 widths (`e2e/layout.py`) | 78/98; all 20 failures are the banner | **182/182** (title check added after the production run) |
| **New:** amounts, numbers, warnings, units (`e2e/amounts.py`) | not run | **42/42** |
| P0; Stage 2; search safety; search 150-set | as validated | identical |
| Journeys (99/100, D2-03) | as validated | identical (see below) |
| Browser suite | 488/488 | 488/488 |
| Solid bars; security-policy sweep; live-lookup safety | 6/6; 21/21; 4/4 | the same |
| Typing while a search opens; search race | 16/16; 16/16 | the same |
| Pages offline; offline | 22/22; 18/18 | the same (offline 3 of 3 runs) |

No existing test was changed.

- **Journeys were run twice.** In the first run the eight photo journeys could not start, because the test photos had gone from the temporary folder. They were made again with the original scripts and fixed random seeds, and the whole suite was run again on the same build.
- One new unit test (over 2,000 searches) once failed while the browser suites were using the machine, and passed when run alone. The message was not captured; a time limit is the likely cause, so it now has 60 seconds. All 506 then passed with the machine still busy.

Evidence: `docs/qa/evidence/B5A-*.txt`.

## Known limits

- The amount question is a check for typing mistakes, not for safe doses (above).
- Genlide's price of Rs 0.025 a tablet still shows as ₹0.03.
- Batches 5B and 5C of the triage are not started.

## Protected preview

Deployment `dpl_5SvgtRWqbcBLcbvLwhav6nAaJxDc` (commit `5bd2715`), checked with the Vercel CLI: it serves the bundle tested locally.

## Released (27 December 2026)

- Approved by the owner ("Merge and deploy"). The approval came while the local suites were still running; the merge waited until they had finished clean. `main` fast-forwarded from `cfb5eb1` to `d649214`; data guard (digest `0bec690c`, 173,434 products) and 506 unit tests passed again before the push.
- Production deployment `dpl_AzBmgxe7CEZJJenL1E8JKFwHbj1R`, READY, now serving stripwise-info.vercel.app, with bundle `index-K4vlLBzR.js`, the one tested locally.

| Suite (live) | Result |
|---|---|
| Layout at 7 widths | 182/182 (78/98 before, with fewer checks) |
| Amounts, numbers, warnings, units | 42/42 |
| Batch 4B checks | 14/14 |
| Browser suite | 488/488 |
| Solid bars | 6/6 |
| Security-policy sweep | 21/21, nothing blocked |
| Live-lookup safety | 4/4 |
| Typing while a search opens | 16/16 |
| Search race | 16/16 |
| Pages offline | 22/22 |
| Offline | 18/18 in 3 of 3 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- The journeys and the 150-search set were run on the local build only.
- Rollback target: `dpl_AR7dM6VgoLia2u5cA6nZuTKJ8S9U` (`cfb5eb1`, the same app as batch 4C). Rolling back brings the broken savings banner back.

Evidence: `docs/qa/evidence/LIVE-B5A-*.txt`.
