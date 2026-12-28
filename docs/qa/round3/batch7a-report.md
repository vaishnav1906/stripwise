# Batch 7A: truthfulness

Date: 28 December 2026. Branch `qa-batch7a`, cut from `main` at `6b50bfe`. Released the same day (last section).
Triage: `reaudit-triage-2026-12-28.md`.

## What changed

**A listed price that is far too high is marked, and no saving is claimed against it.** "Unusually high" means more than 10
times the middle price among the medicine's brands, with at least three priced brands. 164 products are marked; 156 of them
could show a saving before.
- On its own page: "This product's listed price is unusually high in our data, and may be a mistake. Check the MRP printed on
  the pack. We show no saving against this price." No headline, no badge and no "less per tablet" lines. The cheaper products
  are still listed with their prices. Read aloud, it says the same.
- Where another page lists it, it carries the warning too, and the page says what "unusually high" means.
- My list: its cost is shown, but no saving, until the person types the price they pay and the pack size.
- Some of these prices are real: Nexavar, Sutent and Sprycel are costly original brands. So the wording says "may be a mistake",
  and nothing is hidden.

**No page says "100% less".** That would mean free. Anything that still costs something is shown as at most 99% less. This also
covers the savings calculator.

**A name typed in Hindi or Marathi letters is never "not in our list yet".** "डोलो 650" now says: "We can't search for "डोलो 650"
in these letters yet. That doesn't mean it isn't in our list. Type the medicine's name in English letters, exactly as printed
on the strip", with buttons to take a photo or type in the composition. A number alone ("650") gets the note written for it.
Old `/lookup` links with such a name lead there too. Problems in Hindi ("बुखार") work as before.

**Stores by PIN.** Under Generic chain, Retail chain and Local chemist the page now says: "We can list only Jan Aushadhi stores by
PIN code, so we haven't looked for these", and points to the current location and the map links.

**Per-unit prices always show paise.** Thyronorm 50 is "₹1.00 / tablet", not "₹1".

No medicine data was changed (digest `9453b248`).

## Tests

New: `tests/qa-batch7a.test.ts`, `e2e/truth.py`. No earlier test, frozen definition or expected result was changed.

## Results

All on the final build (`index-BLLmhgP7.js`), local, under the site's security policy. Evidence: `docs/qa/evidence/B7A-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 610/610 (21 new) |
| **New:** high prices, Hindi letters, stores by PIN, paise (`e2e/truth.py`) | **36/36**. Against production the high-price checks fail, and it then stops at My list |
| Batch 6A safety; 6B clarity; amounts | 43/43; 37/37; 46/46 |
| P0; Stage 2; search safety | identical to before |
| Search 150-set; journeys | identical to batch 6B (typos 44/50; journeys 98/100: D2-03 by design, Cipladine Ointment) |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

## Not done, and limits

- **The limit of 10 times is the developer's choice**, like the "under a quarter" rule for low prices. Prices below it can be
  wrong too: 129 pages still have a headline of 95% or more, for example GD Met 500 (metformin) at Rs 16 a tablet against
  Rs 0.42, and Olumiant 2 mg at Rs 3,020 against Rs 22, where only two brands are listed. All are 2022 prices and say so.
- Medicines still can't be searched in Hindi or Marathi letters. That needs a reviewed list of names (the owner's decision).
- Eight new texts in Hindi and Marathi are written by the developer and await native-speaker review.
- Batch 7B: "dol" and Dolo, the "ophthalmic" spelling, compositions without scrolling, the line under the home search box.

## Production release

Approved by the owner ("Merge and deploy") on 28 December 2026. Fast-forward merge of `4c4d3a8` into `main`; 610/610 unit tests
passed immediately before it. Deployment `dpl_4wMjBCDA3nKkvVdtgVgQog4rFUH6`, bundle `index-BLLmhgP7.js`, data `9453b248`: the
build that was tested.

| Suite (live) | Result |
|---|---|
| High prices, Hindi letters, stores by PIN, paise | 36/36 |
| Batch 6A safety; 6B clarity; amounts | 43/43; 37/37; 46/46 |
| Pages; choices; batch 4B checks | 34/34; 27/27; 14/14 |
| Layout | **first run 179/180: Dolo 650 at 1024 px did not load within 20 seconds.** Second run 182/182 |
| Browser suite | 488/488 |
| Solid bars; security-policy sweep; live-lookup safety | 6/6; 21/21, nothing blocked; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |
| Search safety | Hindi 20/20, Marathi 20/20, typos 59/60: the same as locally |

**The Dolo 650 stall is open, and "a passing network problem" was too quick an answer in batch 6B.**
- The same page failed at the same width in the first live run after both releases, and passed in every later run.
- The suite's own sequence (home, search, Dolo 650) was then repeated in fresh profiles with every request recorded: 72 times
  alone and 43 times under the same load as the first run. None stalled; the slowest load took 2.2 seconds. Not reproduced.
- What both failures share is that they came just after a deployment. That is a lead, not a cause.
- Reading the code showed a weakness whatever the cause: a request for a medicine data file has no time limit and is not
  repeated. If one hangs, the page stays on its loading outline; if one fails, the page gives an error without a "Try again" button.
- Proposed for batch 7B: a time limit, one automatic retry and a "Try again" button; and the recorder is run first after the
  next deployment, to catch the request that hangs.

The journeys and the 150-search set were run on the local build only.
Rollback target: `dpl_9cUJ2xUxR1Sgz9q5nLg1CoYDEdQU` (`6b50bfe`, batch 6B). Rolling back brings the "100% less" headlines back.
Evidence: `docs/qa/evidence/LIVE-B7A-*.txt`.
