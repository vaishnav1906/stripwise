# Batch 10A: bugs found by our own hunt after every live suite had passed

Date: 30 December 2026. Branch `qa-batch10a`, cut from `main` (`e3f8dfc`). Released the same day with the owner's approval (last section).

On 30 December every live suite was run again on the live site and passed (`docs/qa/evidence/LIVE-B9A-R2-*.txt`; typos 59/60 as
before). A separate hunt, reading the code and trying it on the real data and the live site, found 14 bugs those suites miss. The
six most serious are fixed here, with one more found on the way. The other eight are listed at the end.

## What was wrong, and what changed

| Bug | Now |
|---|---|
| Check my strip counts an injection in vials, but 61 official injections are priced per ml. A ₹13 vial of ondansetron 2 mg/ml showed "83% less"; for a 2 ml ampoule it is 65%. The vial count was saved to My medicines as ml | The amount in the pack is asked for in the official unit. Until it is typed, no saving is shown. Only that amount is saved; a daily amount in the other unit is neither used nor saved |
| After checking a second medicine, the first one's products stood under its name until the new data had loaded | An answer is shown only for the question it was loaded for (`useAsync`, so on every page that uses it). My medicines still keeps its rows while it is read again |
| "dolo 650 price", "Tab. Dolo 650", "syp calpol" and "amoxicillin 500mg + clavulanic acid 125mg" led to other medicines | They find the medicine. Also read: "T. Dolo 650", "strip of 15", "10s", "tablet 15 tablets", "1,000 mg" |
| **Found on the way:** "dolo 650 mg" did not find Dolo 650 (nor "telma 40 mg", "pan 40 mg tablet"), because the name prints no unit | Found. The number must be there in full: "dolo 65 mg" is not Dolo 650 |
| The WhatsApp text of the pharmacist's card said "(tablet, undefined)" | It gives the form and release |
| The card for My medicines stopped at 8 without saying so | As many cards as needed ("card 1 of 2"). A saved medicine that can't be on one (on hold, or not loaded) is named on the last |
| In 190 groups the card's first choice was a product whose price the app itself marks as a possible error | Such products come last and are marked "unusual price: please check". None of the 190 starts with one now |

One new text in Hindi and Marathi (`check.otherUnit`), written by the developer: **AWAITING NATIVE-SPEAKER REVIEW**.
The medicine data is unchanged (digest `9453b248`).

## Checks that the search still finds what it did

- All 168,729 brand and chain names, typed in full: the new rules change how 88 are read (dots, as in "M.P.S."), and all 88 still
  match their own name.
- One name in 60 (2,813), typed without its last word: none that was found before is lost.
- The words now ignored ("price", "uses", "buy", "online" and the like) are in no product name.

## Results

Local, on the final build (`index-9JjrPIWt.js`). Evidence: `docs/qa/evidence/B10A-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 660/660 (20 new) |
| **New:** this batch's browser checks (`e2e/batch10a.py`) | 23/23 |
| Leftover English; loading; truth; safety; clarity; amounts; "not found" | 41/41; 26/26; 36/36; 59/59; 37/37; 46/46; 3/3 |
| P0; Stage 2; search 150-set; journeys | identical to batch 8B (journeys 98/100, the same two known failures) |
| Search safety | typos 58/60, then identical to batch 8B when run alone (59/60; Hindi 20/20; Marathi 20/20) |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

The name that differs is "Pariwvae CR", as in batches 8A and 9A: the test looks once, and the suggestion can come later on a busy
computer. No existing test was changed.

## Limits

- An injection already saved from Check with a count of vials keeps its wrong amount: it can't be told from a real one.
- "T." at the start is read as "tablet". A brand named "T ..." typed with that dot would be missed; without the dot it is found.
- A maker typed after the name ("dolo 650 micro labs") is still not understood.
- Pan D, Telma H, Shelcal and Zincovit are not in our data under those names.

## Left for a next batch

1. Report price refuses honest prices (compared with a 2022 price; packs of 2.5 or 7.5 ml).
2. Photo reading: "PAN 40 Tablets" gives a pack of 40; "Rs. 1,250.00" gives ₹1.
3. Adding a medicine again from Check erases its saved price, and an old monthly amount overrides the new daily one.
4. My medicines shows "Choose…" for a daily amount such as 4, though the cost uses it.
5. The PIN box cuts "411 001" to "411 00".
6. A 101st saved medicine is dropped, and a price report that can't be stored fails, both without a message.
7. After Back in Check, the box and the result show different medicines.
8. With no Hindi voice, the English summary names the month in Hindi (since batch 9A).

## Release

Approved by the owner and released on 30 December 2026. `main` had moved to `c7b7429` (demo video and screenshots in the README), so
that was merged into the branch first; no app code differs from the tested build. `main` was then fast-forwarded to `d9c9998`:
production deployment `dpl_7oD7JQhYKUPBt9AdWW6JH9WvMcxf`, live by 14:56:26, bundle `index-9JjrPIWt.js` (the tested build). The type
check, the data guard and 660/660 unit tests passed just before.

Live checks, evidence `docs/qa/evidence/LIVE-B10A-*.txt`:

| Suite | Result on the live site |
|---|---|
| This batch's checks | 23/23 |
| Leftover English; loading; truth; safety; clarity; amounts; batch 4B checks; "not found" | 41/41; 26/26; 36/36; 59/59; 37/37; 46/46; 14/14; 3/3 |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Search safety | typos 59/60; Hindi 20/20; Marathi 20/20 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18, **17/18**, 18/18 |

The run stopped when the desktop app was closed. The search race and the offline suites were therefore run on 31 December, on the
same deployment. The journeys and the search 150-set were run only locally.

**One offline check failed once.** On the phone size, "paracetamol", searched online before, answered "you may be offline" instead of
its results. The same steps repeated 64 times on the live site worked 64 times (`LIVE-B10A-offline-repeats.txt`), and it had not
failed in the earlier runs whose evidence is kept. The cause is not known. The test doesn't check that the first, online search had
worked, so a dropped connection then would look the same. Reading the code showed a weakness that could also do it, not shown to be
the cause: when a saved data file is fetched again, the service worker deletes the saved copy before the new one has fully arrived
(`keep` in `public/sw.js`), so losing the signal at that moment loses the file.
