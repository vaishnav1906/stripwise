# Batch 11A: insulin strengths, inhalers, wrong "tablet" labels, and three smaller fixes from the audit of 31 December

Date: 31 December 2026. Branch `qa-batch11a`, cut from the local `main` (`1c3bb0b`, the release record of batch 10A, which was
not pushed to `main` then). Released the same day with the owner's approval (last section). It answers the audit of 31 December
(`dedicated-audit-triage-2026-12-31.md`).

## What was wrong, and what changed

| Bug | Now |
|---|---|
| Insulin mixtures of 40 and 100 IU per ml stood in one "exactly the same composition" list. The catalogue records a mixture only as "30 % + 70 %"; the strength is only in its name. Recosulin M 30 100IU/ml listed Mixulin 30/70 40IU/ml as "74%" less, and the pharmacist's card offered it. 4 groups, 29 products | The strength per ml is part of what an insulin is: "30 % of 100 iu/ml". No list holds two insulins whose names print different strengths; a test checks every one |
| Four insulins state no strength anywhere (Wosulin 30/70, New Wosulin 30/70 and 50/50, Consegna 30/70) | Still listed, but compared with nothing. The page, and "Listen", say why. The pharmacist's card offers nothing |
| **Found on the way:** insulins recorded as "40 IU" or "100 IU" were priced per vial, so a 10 ml vial was compared with a 3 ml cartridge one for one | Priced per ml. Two whose pack gives no volume keep a price per vial, which is never compared with one per ml |
| **Found on the way:** the official glargine pen (code 1643) was a "tablet" with no insulin caution | An insulin injection with the caution, listed with the other glargines of 100 IU/ml |
| **Found on the way:** the official mixtures (30:70 and 50:50) lost their proportions, so the 40 IU/ml 30:70 mixture was read as plain insulin | The proportions are part of the name |
| A product whose name says no known form was called a tablet: needles, soap, chewing gum, the Byetta pen, a blood pressure monitor. Knee caps were "capsules" and cream-coloured belts "creams" | Pens and cartridges are injections, Transpules and the like inhalers, and what isn't recognised is "other". Surgical items show no prescription note, no "composition" and no ingredient searches |
| "asthalin inhaler" and "budecort inhaler" found nothing, and Check had no inhaler to choose | Both find the brand's inhalers. "salbutamol inhaler" also finds the official "Salbutamol Inhalation". Check has "Inhaler" and asks for the puffs or doses in the pack |
| "Not on the prescription schedules by name: check the label" could be read as permission | "Check the label: this may need a prescription". The text below it now begins by saying the name isn't on the schedules. Which medicines get this note is unchanged |
| The large "79%" showed no date | "at Nov 2022 prices, not today's" beside it. The result of Check and of the calculator names the date of the official price |
| The service worker deleted a saved data file before its replacement had fully arrived | It is replaced only once the whole new copy is there |

New or changed texts in Hindi and Marathi, written by the developer: `tiers.noStrength`, `check.form.inhaler`, `check.qty.dose`,
`product.savingDate`, `sum.priceDate`, `sched.unlisted.title`, `sched.unlisted.text`. **AWAITING NATIVE-SPEAKER REVIEW.**

## The data, compared product by product with the live one

Digest `6a0530bd` (live: `9453b248`). 173,458 products (live: 173,429).

- None lost. No name, maker, pack or price changed.
- 29 added, all held back before because the strength or the pack couldn't be read: 28 insulins and one enoxaparin syringe
  (Ersoryn 40).
- 192 changed what they are read as: 87 from "tablet" to "other", 19 from "tablet" to injection, inhaler or capsule, and 86 whose
  form stayed (insulins, and one official cyclosporine now listed with the brands).
- 121 brands moved to another data file. Old links and saved lists still open them (`moved-products.json`, now 322 entries).
- One brand is no longer let in as plain insulin while its name says "30/70" (Xsulin 30/70). It was not in the live data.

## Existing tests changed on purpose

- `tests/qa-batch6a.test.ts`: moved products, 231 to 322.
- `tests/qa-batch6b.test.ts`: insulins, 115 to 144; those that changed file, 38 to 90.

These are counts of the data, which this batch changes. No safety rule or expected answer was changed.

## Results

Local, on the final build (`index-CuZsVkNy.js`). Evidence: `docs/qa/evidence/B11A-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 682/682 (22 new) |
| **New:** this batch's browser checks (`e2e/batch11a.py`) | 30/30 |
| Batch 10A's checks | 23/23 |
| Leftover English; loading; truth; safety; clarity; amounts; "not found" | 41/41; 26/26; 36/36; 59/59; 37/37; 46/46; 3/3 |
| P0; Stage 2; search 150-set; search safety | identical to batch 8B |
| Journeys | 98/100 with the same 40 brands as before, the same two known failures; 99/100 as drawn (see below) |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

The journeys suite draws 40 brands at random from the data, so new data means 40 other brands. All 40 passed, but the higher total
is not an improvement: Cipladine Ointment, a known failure, was simply not drawn. The old 40 were therefore run on this build as well
(`B11A-journeys-same-40.txt`). Nimesulide + paracetamol (D2-03) still fails, as decided earlier.

## Limits

- For a reviewer (G9): may a vial, a cartridge and a pen of one insulin and strength stand in one list? 61 insulins listed as a
  solution or suspension show the Schedule G wording, 24 of them new here.
- The app still says of official insulin pens that they "should be given by a health professional", though people inject them
  themselves. Also put to the reviewer.
- 37 other injections give their strength only as a percentage. They were not examined.
- Foracort, Seroflo and Duolin inhalers are still not found: the import holds them back (combinations not verified, or
  discontinued).
- Whether the offline fix explains the one failed offline check after batch 10A is not known.

The eight bugs listed at the end of the batch 10A report are still open.

## Release

Approved by the owner and released on 31 December 2026. `main` was fast-forwarded from `d9c9998` to `1aa7494`: production deployment
`dpl_3btst9QB69sC2TdW3mdT4Zdru824`, live by 12:42:43, bundle `index-CuZsVkNy.js` and data digest `6a0530bd` (the tested build). The
type check, the data guard and 682/682 unit tests passed just before. The release record of batch 10A went out with it.

Live checks, evidence `docs/qa/evidence/LIVE-B11A-*.txt`:

| Suite | Result on the live site |
|---|---|
| This batch's checks; batch 10A's | 30/30; 23/23 |
| Leftover English; loading; truth; safety; clarity; amounts; batch 4B checks; "not found" | 41/41; 26/26; 36/36; 59/59; 37/37; 46/46; 14/14; 3/3 |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Search safety | typos 58/60, then 59/60 when run alone (identical to the local run); Hindi 20/20; Marathi 20/20 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

The typo that differs between the two runs is "Pariwvae CR", as in batches 8A, 9A and 10A: the test looks once, and the suggestion can
come later on a busy computer. The journeys and the search 150-set were run only locally.
