# Batch 7B: loading and search

Date: 28 December 2026. Branch `qa-batch7b`, cut from `main` at `0e8b7f7`. Released the same day (last section).
Triage: `reaudit-triage-2026-12-28.md`.

## What changed

**The list of banned medicines can no longer be skipped silently.** Before, if the list failed to load, the app treated it as
empty until the page was reloaded, so a banned combination would have shown no warning. Now it is an error:
- Check and the live lookup say "We couldn't check this against India's list of banned medicines, so nothing is compared", with
  "Try again". Check also shows no equivalents while the list is still loading. A Jan Aushadhi medicine's page shows the same
  message and no comparison; its own name and price stay.
- The list is saved for offline use from the first visit.

**Data requests have a limit.** A request that receives nothing for 8 seconds is given up and asked for once more, as is one that
fails. After the second failure the page says so and offers "Try again". A slow connection that is still receiving is not cut
off. If a request is silent for 5 seconds and a saved copy exists, the saved copy is used.
- "Try again" is on medicine pages, comparisons, Check, Stores, My list and the pharmacist's sheet.
- Stores: a list that didn't load no longer reads as "No stores found".
- My list and the pharmacist's sheet say when a medicine is missing from them.

**Page code has a limit too.** If a page's own code hasn't arrived in 15 seconds, the page reloads once; if it hangs again, it
says "This page couldn't load" with "try again".

**Search.**
- "dol" + Enter lists Dolo 650. One-word searches now look at every name that starts that way, not the first 40 in the
  alphabet. At most 40 are listed, and the page says when there are more.
- "Ophthalmic", "opthalmic", "ophthalimic" and "ophtalmic" find the same products. Names are shown as the source spells them.
- Compositions fill in without scrolling, except when the phone asks to save data or is on a very slow connection.

**Home.** "Information only, not medical advice. Ask your pharmacist or doctor before switching." stands under the search box.

No medicine data was changed (digest `9453b248`).

## Tests

New: `tests/qa-batch7b.test.ts`, `e2e/loading.py`. No earlier test, frozen definition or expected result was changed.

**The first full run had two failures**, on build `index-Dj-BwAuy.js`:
- `loading.py`: during "Try again", the pharmacist's sheet was briefly incomplete without saying so. Fixed, here and in My list,
  and the test now watches for it.
- Browser suite, 487/488: `/m/ja-1751` had no heading after 10 seconds. That heading needs only the app's own code, which had no
  time limit; the 15-second limit was added because of it. The cause was not found (see below).

Both suites, and all the others, were run again on the final build.

## Results

All on the final build (`index-D4fL7Hce.js`), local, under the site's security policy. Evidence: `docs/qa/evidence/B7B-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 623/623 (13 new) |
| **New:** requests that hang or fail, banned list, "dol", compositions, home note (`e2e/loading.py`) | **26/26**. An earlier version of the script passed 0 of 9 against production, where most of its scenarios time out |
| Batch 7A truth; 6A safety; 6B clarity; amounts | 36/36; 43/43; 37/37; 46/46 |
| P0; Stage 2; search safety | identical to before |
| Search 150-set | typos 45/50 (44/50 before: "Rosl Eye" now counts as found); the rest identical |
| Journeys | 98/100, the same two as before (D2-03 by design, Cipladine Ointment). The Hindi and Marathi home pages have more text, from the new note |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

## Not done, and limits

- **The cause of the rare stall is still unknown** (Dolo 650 at 1024 px on the live site in batch 7A, `/m/ja-1751` locally here).
  968 recorded local loads in this batch, 424 of them under the load of the full suites, showed none. This batch limits how long
  such a stall can last. It does not claim to remove the cause.
- **The app's main file has no limit of its own.** If that file hangs, the page stays blank until it is reloaded.
- 8 seconds, 5 seconds and 15 seconds are the developer's choice.
- Six new texts in Hindi and Marathi, two of them about safety, are written by the developer and await native-speaker review.

## Release

Approved by the owner and released on 28 December 2026: `main` fast-forwarded from `0e8b7f7` to `b252151`, production deployment
`dpl_Bv7WNmcBtRz1nnPSkcaq5bxG6oLM`, bundle `index-D4fL7Hce.js` (the tested build). Unit tests were 623/623 just before the merge.

Live checks, evidence `docs/qa/evidence/LIVE-B7B-*.txt`:

| Suite | Result on the live site |
|---|---|
| Loading (new) | 26/26 |
| Truth; safety; clarity; amounts; batch 4B checks | 36/36; 43/43; 37/37; 46/46; 14/14 |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Search safety | typos 59/60; Hindi 20/20; Marathi 20/20 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

The journeys and the search 150-set were run only locally, on the same build.

**Page loads.** 299 loads were recorded right after the deployment and 531 alongside the live suites. Every page opened. One of
the 299 took 19.7 seconds; the slowest of the 531 took 2.2.

**Correction, the same day.** This section first said that the slow load fitted a stall ended by the 15-second limit on page
code. A recorder with timelines, run right after the next deployment (`120d670`, this record), caught two loads of 19.6 seconds
among 216, and they show something else: the page's own HTML took 19.2 seconds to be answered, before any app code or medicine
data was asked for. Both were the second page opened in a new browser. The same pattern a few minutes later, 189 loads with and
without the service worker, showed none. Evidence: `LIVE-B7B-slow-html.txt`.
- The next deployment (`1db7df0`) was recorded from its first seconds, with Chrome's network log: 223 browser loads and 562 plain
  requests, none slow. So a deployment alone doesn't bring it on.
- So far it was seen only in the first minute or so after a deployment. Whether the wait is on the hosting side, in the network or
  in the browser is not known.
- **The limits added in this batch don't shorten this wait**, because the app isn't running yet. They cover data and page code.
- It may not be the same fault as the Dolo 650 stall (batch 7A) or the missing heading on `/m/ja-1751` (local, this batch).
