# Batch 6A: safety fixes from the re-audit of 27 Dec 2026

Branch `qa-batch6a`. Released on 27 December 2026 (last section). Triage: `reaudit-triage-2026-12-27.md`.

The owner decided two things without waiting for a reviewer: Saridon's note and links, and the hold on the "Cold"
products. Both are interim, and neither is a reviewer's finding.

## What changed

| # | Change | Before | Now |
|---|---|---|---|
| 1 | **Saridon** (paracetamol + propyphenazone + caffeine, any strength) | no note, five online shop links | a neutral note: prohibited in September 2018, still sold, "still under examination" by CDSCO's list. No online shop links. Also on Check and in the spoken summary. It is not called banned |
| 2 | **Products on hold**: Lupisulide Cold, Cetcip Cold, Cetmet Cold, Suhit Cold, Ambrolite Cold | compared as if they held one ingredient | not searchable, not compared. A search, an old link or a saved list says the product is on hold, and a search for one offers no look-alike names |
| 3 | **"Can I buy it myself?"** for medicines not named on the schedules | "a pharmacist can usually sell it to you" | "ask a pharmacist or doctor before you buy it" |
| 4 | **Groups the schedules list** (sex hormones, ergot, narcotics, phenothiazines and others; `GROUPS` in `src/lib/schedules.ts`) | shown as not on the schedules, with shop links | "May need a prescription", says no reviewer has confirmed it, no shop links. 2,018 products |
| 5 | **Medicines the schedules name under another spelling** (ornidazole, phenobarbitone, busulfan, tamoxifen and others), and promethazine, which a fault in our list builder dropped | "not on the schedules" | the schedule that names them |
| 6 | **Online shop links** also hidden where the page says only a doctor should change the brand (Thyronorm, warfarin, slow-release and similar) | shown | hidden. Overall, 33,366 brand and chain products have shop links; by the old rule it would be 40,311 |
| 7 | **The schedule's date** | "with amendments to Dec 2026" | the official text of about 2021, plus the later changes we found; it may miss some |
| 8 | **Amounts above 10 a day** | one tap showed a monthly saving | after confirming, the cost only; never a saving, on My medicines, Check, the calculator and the brand list |
| 9 | **"Custom amount a month"** | filled in 30 | starts empty |

## The data was rebuilt

Digest `0bec690c` -> `bbe5bdc6`; 173,434 -> 173,429 products. Compared product by product with the data that is live:

- the five products on hold are gone; none was added;
- no name, maker, pack or price changed;
- 193 products have their strength written differently (0.28 g/ml is now 280 mg/ml). The app had written it the new way
  since an earlier batch, but the data had not been rebuilt, so **on the live site a typed "Lactulose 10gm/15ml" or
  "Disodium hydrogen citrate 0.28 g/ml" finds no match**. It does now;
- those 193 products moved to other data files. `public/data/moved.json` keeps their old links and saved lists working
  (all 193 are tested).

## Found while testing

With Lupisulide Cold on hold, the search answered its name with "Did you mean" and Lupisulin, an **insulin** injection.
Fixed before release: a search that names a product on hold offers no look-alikes.

## Tests changed on purpose

- `tests/qa-batch5a.test.ts`, `e2e/amounts.py`: expected a saving after confirming 100 a day; now the cost and no saving.
- `tests/release-a.test.ts`: the hold list has 18 names, not 13; the 13 are still checked.

New: `tests/qa-batch6a.test.ts`, `e2e/safety.py`. No frozen definition or expected result was changed.

## Results

All on the final build (`index-DhQmD2WV.js`), local, under the site's security policy. Evidence: `docs/qa/evidence/B6A-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 577/577 (20 new) |
| **New:** Saridon, holds, groups, shop links, moved links (`e2e/safety.py`) | **43/43**. Against production before the release, three of the first five Saridon checks fail (no note, five shop links, the old sentence); it then stops, because Check has no note there |
| Amounts and warnings | 46/46 (42 before; 4 more checks, 3 changed on purpose) |
| P0; Stage 2; search safety; search 150-set | identical to before |
| Journeys | **98/100** (99 before). D2-03 fails by design, as before. **D1-16 is a new failure**: Cipladine Ointment shows povidone iodine 10%, the independent dataset says 5%. See below |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

**The Cipladine failure.** The 40 brands are drawn at random from the product list. The list is five shorter, so a different
40 were drawn, and this one had never been drawn. 6A did not cause it: the live site shows the same 10%, and so does our
source catalogue. Two sources disagree and only the label can settle it. The listing is unchanged and the question is open.
Run again with the 40 brands drawn before, the journeys are identical to batch 5C: 99/100 (`B6A-journeys-same-brands.txt`).

The first version of this report (commit `c594e65`, pushed to this branch) said 99/100 with all 40 brands passing. That was
wrong: it was written before the results had been read.

A first full run was stopped part-way, when the insulin suggestion was found; its results were discarded.

## Not done, and limits

- **Nobody qualified has reviewed any of this.** New questions for the reviewer: G3 (updated) and G5 to G8 in
  `regulatory-pharmacist-review.md`. Hindi and Marathi wording was written by the developer and awaits review.
- Cipladine Ointment (Cipla): 5% or 10% povidone iodine? The tube has to be checked. The app shows 10%.
- Saridon's current status was not confirmed: no official document from 2025 or 2026 was found.
- Two other combinations have the same "stayed" status in our record and are in the app without a note:
  imipramine + diazepam (61 products) and paracetamol + phenylephrine + caffeine (1). Left for the owner's decision.
- Emergency contraceptives (levonorgestrel, ulipristal) and ormeloxifene were left out of the hormone group on purpose.
- New medicines that need a prescription through their approval but are on no schedule (imatinib, rivaroxaban) get the
  new wording, but keep their shop links.
- 10 a day is a typing safeguard, not a dose limit. No maximum doses exist until a pharmacist supplies them.
- Seen, not fixed: 38 insulin listings ("Soluble Insulin") carry a "DT" (dispersible tablet) badge, on the live site too.

## Protected preview

Deployment `dpl_BmeGQjkH32VJaF6FL1kRnNCwQVju` (commit `a60d858`), checked with the Vercel CLI: the bundle tested locally, digest `bbe5bdc6`.

## Released (27 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `376892a` to `a60d858`. The unit tests were not run again
  before the push: the code is the tested commit `aae2d3e`, and only documents changed after it.
- Production deployment `dpl_7Tb9KjdYz7SnGqhBQPtsRQDfVjat`, READY, serving stripwise-info.vercel.app with bundle `index-DhQmD2WV.js` and digest `bbe5bdc6`, both as tested.

| Suite (live) | Result |
|---|---|
| Saridon, holds, groups, shop links, moved links | 43/43 |
| Amounts and warnings | 46/46 |
| Pages; private pages and choices; layout | 34/34; 27/27; 182/182 |
| Batch 4B checks | 14/14 |
| Browser suite | 488/488 |
| Solid bars; security-policy sweep; live-lookup safety | 6/6; 21/21, nothing blocked; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- The journeys (98/100) and the 150-search set were run on the local build only.
- Rollback target: `dpl_84PS4NUAmZiwm8Zgib7Fs8mjnLnL` (`376892a`, batch 5C). Rolling back brings Saridon's shop links back.

Evidence: `docs/qa/evidence/LIVE-B6A-*.txt`.
