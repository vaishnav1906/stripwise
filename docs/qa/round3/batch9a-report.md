# Batch 9A: "dol" and Dolo, and leftover English on Hindi and Marathi pages

Date: 29 December 2026. Branch `qa-batch9a`, cut from `main` (`9ef8c6c`). Not released: waiting for the owner's approval.
Answers `external-reaudit-2026-12-29.md`.

## The re-audit's five issues, checked on the live site

| Issue | Finding | Outcome |
|---|---|---|
| "dol" buries Dolo | Confirmed: 6th and 7th of 8 suggestions; after 9 Dol products on the results page | Fixed here |
| Hindi fragments | Confirmed, Marathi too | Fixed here |
| Dolo 500 before Dolo 650 | Deliberate: strengths run from low to high, and we have no sales data | Left |
| "Opthalmic" | 25 product names are spelled so in the source; both spellings find them | Left |
| Names in Hindi letters | Not searched; the page says so | Owner's decision: a short list checked by a native speaker and a pharmacist |

The "8/14" regression is the same six failures as before, from the source data or the live lookup being off on purpose.

## What changed

- **Order.** A brand one letter longer than the word typed comes after the first two products of that word, when it has more than
  three products and no longer name has more: "dol", Dol, Dolo, Dolo, then the rest. This holds while typing and on the results
  page, where the other Dol products follow under "More products named “dol”". None is left out. It applies to 52 of the 485
  three-letter names with three or more products. "pan", "dolo" and "calpol" keep their order (an earlier test requires it).
- **Hindi and Marathi.** The label and month of a listed price, the dosage form, packs, the price per unit, 19 treatment types of the
  official list, and the source line of official prices. New file `src/lib/localText.ts`. Release labels are kept ("(SR)"). A pack or
  type that isn't recognised stays in English as the source has it; so do medicine, ingredient and company names. Listen says the
  pack in the reader's language too. The pharmacist's card stays in English on purpose.
- 61 new texts, written by the developer, in the review sheet: **AWAITING NATIVE-SPEAKER REVIEW**.
- English is unchanged, except that official medicines' cards say "sustained release" where they said "sustained" (and the other
  release types likewise), as the medicine page already did.

The medicine data is unchanged (digest `9453b248`).

## Results

All on the final build (`index-BXglv9AR.js`), local. Evidence: `docs/qa/evidence/B9A-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 640/640 (15 new) |
| **New:** leftover English, "dol" (`e2e/leftover-english.py`) | 41/41 |
| Loading; truth; safety; clarity; amounts; "not found" | 26/26; 36/36; 59/59; 37/37; 46/46; 3/3 |
| P0; Stage 2; search 150-set; journeys | identical to batch 8B (journeys 98/100, the same two known failures) |
| Search safety | typos 58/60, then identical to batch 8B on a second run (59/60; Hindi 20/20; Marathi 20/20) |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

- **The typo difference:** "Pariwvae CR" got no suggestion in the first run, while other suites ran. Alone it was offered in 6 of 6
  tries, within 0.6 seconds. The same happened once on the live site in batch 8A. The code that finds near names is unchanged.
- **One step added to an earlier test** (`e2e/loading.py`): "Every composition fills in" needs at least 15 cards on the "dol" page,
  which now starts with 12. The test opens the full list first. The requirement is unchanged.

## Limits

- The new test looks for our own known phrases, on nine kinds of pages. It can't prove that no other English is left.
- Packs come in 465 wordings. Common ones are translated; an unusual product word stays in English inside the sentence
  ("60 मिलीलीटर Oral Suspension की बोतल").
- The rare failed first search on a very slow connection (`batch8b-report.md`) is still open.
