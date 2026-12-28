# Batch 8A: no "where to buy" beside a legal warning

Date: 28 December 2026. Branch `qa-batch8a`, cut from local `main` (`1db7df0` plus one documents-only commit). First built as a
branch only, at the owner's request; released the same day (last section).

## Why

The evening re-audit of 28 December: Saridon's page says that its legal status is being checked, then "Here's where you can buy
Saridon Head & Body Tablet", with two "Find nearby pharmacy" buttons. Batch 6A had removed only the online shop links. The owner
decided to remove the line and the buttons, and to keep the MRP and "ask a doctor or pharmacist".

## What changed

On Saridon's page and the 11 groups (18 products) that a category ban may cover:
- No "where you can buy" card and no nearby-pharmacy or Kendra buttons. "Where it's sold" is headed "Listed MRP".
- Check: no pharmacy button for Saridon's combination, in any strength.

On the 11 groups only:
- The page no longer says "No other brand with exactly this composition". It was untrue for some: Allrite D has five others. They
  are not compared while under review, and the warning says so.
- Listen reads the warning. Before, it left it out and said that no cheaper product was found.

"Nearby stores" in the app's menu is unchanged. Compositions on the banned list already showed only the ban notice. No new texts,
and no medicine data was changed (digest `9453b248`).

## Tests

- New: `tests/qa-batch8a.test.ts`; 16 new checks in `e2e/safety.py`, covering all 11 groups.
- **One expected result was changed on purpose.** `e2e/safety.py` had "Saridon: a nearby pharmacy can still be found". It now
  expects the opposite, by the owner's decision of 28 December 2026.

All on the final build (`index-GU9Xmb-3.js`), local. Evidence: `docs/qa/evidence/B8A-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 624/624 (1 new) |
| Safety (extended) | 59/59 |
| Loading; truth; clarity; amounts | 26/26; 36/36; 37/37; 46/46 |
| P0; Stage 2; search safety; search 150-set; journeys | identical to batch 7B (typos 45/50; journeys 98/100, the same two known failures) |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

## The owner's script: 8 pass, 6 fail

Checked against the app's data. None is a new code fault.

| Failure | Finding |
|---|---|
| Brand prices from Nov 2022 | True, and dated beside each price. Needs a newer source that may be used |
| PIN-400 stores without coordinates, or phones | True for all 21,963 stores: the official list held here has neither |
| Price spread over 20 times | 374 of 4,004 groups with three or more products. Prices far from the middle are marked or get no saving; moderate ones can pass |
| Duplicate names | 740 of those groups, but no two rows with the same name, maker, pack and price |
| `/api/lookup` disabled | Deliberate: pharmacy sites' terms ask for written permission |

## Release

Approved by the owner and released on 28 December 2026: `main` fast-forwarded from `1db7df0` to `a3dfdeb`, production deployment
`dpl_CmLpnDZG8brsGHyLdpqHFZsdX8L1`, bundle `index-GU9Xmb-3.js` (the tested build). Unit tests were 624/624 just before the merge.

Live checks, evidence `docs/qa/evidence/LIVE-B8A-*.txt`:

| Suite | Result on the live site |
|---|---|
| Safety (all 11 groups) | 59/59 |
| Loading; truth; clarity; amounts; batch 4B checks | 26/26; 36/36; 37/37; 46/46; 14/14 |
| Browser suite | 487/488 twice, then **488/488** after a change to the test's timing (below) |
| Pages; choices; layout | 34/34; 27/27; 182/182 |
| Search safety | typos 58/60, then 59/60 on a second run as before (one suggestion came too late); Hindi 20/20; Marathi 20/20 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

The journeys and the search 150-set were run only locally, on the same build.

**The browser suite's one failure** was "photo leads to a match", on mobile in the first run and on desktop in the second. Since
batch 7B, Check shows no match until the banned list has been read, and the test counted matches while the page still said
"Loading". In 21 recorded runs that happened 3 times, and the match was there 3 seconds later each time. `e2e/live.py` now waits
for the list. The expected result is unchanged. In an earlier recording, at least one of three browsers working at once had not
finished reading the photo in 60 seconds; that was not explained. The 21 later readings took about 5 seconds each.

## Found right after the release: a "not found" answer that sticks (open)

One of 27 fresh browsers opened in the first minute after the deployment failed on every page. Seconds after the switch it was
answered 404 for `PharmacistCard-DFmYAZPs.js`, a file of the new release. `vercel.json` sends
`Cache-Control: public, max-age=31536000, immutable` for everything under `/assets/`, and that also applies to a 404. So the
browser kept the wrong answer, and reloading didn't help. Evidence: `LIVE-B8A-sticky-404.txt`.
- Not caused by batch 8A: the header dates from 9 December 2026. A visitor is at risk in the seconds around a deployment.
- Proposed: don't let browsers keep these answers without asking, and have the service worker check each file with the server when
  it installs, which should also repair browsers already affected. Neither is built or tested yet.
- It may explain the Dolo 650 failure in the first live run of batch 7A; not proven. It does not explain the 19-second wait.
