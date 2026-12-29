# Batch 8B: a wrong "not found" no longer sticks

Date: 28 December 2026. Branch `qa-batch8b`, cut from local `main` (`a3dfdeb` plus the batch 8A release record). Released the
same day with the owner's approval (last section).

## The bug

Found by the load recorder right after batch 8A went live (`batch8a-report.md`, `LIVE-B8A-sticky-404.txt`). Seconds after the
switch, Vercel answered 404 for a file of the new release. `vercel.json` sent `max-age=31536000, immutable` for everything under
`/assets/`, also with a 404, so the browser kept the wrong answer. Every page that needs the file then failed, also after a
reload, and the service worker couldn't install either. The header dates from 9 December 2026.

## What changed

- `vercel.json`: files under `/assets/` are sent with `public, max-age=0, must-revalidate`. The browser asks before it reuses a
  copy; an unchanged file is answered with a short 304.
- `public/sw.js`: when it installs, and when it fetches a file it hasn't saved, the service worker checks with the server instead
  of trusting the browser's cache. This also replaces a wrong answer already kept there.

The app's own code is unchanged (same bundle as batch 8A), as are the texts and the medicine data (digest `9453b248`).

## Proof

`e2e/sticky-404.py` puts a small local server between Chrome and the site. It answers 404 once for one file, then opens the same
page three times.

| Case | Production before the fix | Fixed build |
|---|---|---|
| Wrong answer, no service worker | opens 0 of 3 times | 3 of 3 |
| Wrong answer, with the service worker | 0 of 3 | 3 of 3 |
| Browser that already keeps the wrong answer for a year | 0 of 3 | fails once, then opens 2 of 2 |

## Results

All on the final build (`index-GU9Xmb-3.js`), local. Evidence: `docs/qa/evidence/B8B-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 625/625 (1 new) |
| **New:** wrong "not found" (`e2e/sticky-404.py`) | 3/3 |
| Loading; truth; safety; clarity; amounts | 26/26; 36/36; 59/59; 37/37; 46/46 |
| P0; Stage 2; search safety; search 150-set; journeys | identical to batch 8A (journeys 98/100, the same two known failures) |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

No earlier test or expected result was changed in this batch.

## Limits

- Vercel can still answer 404 for a new file for a few seconds during a deployment. A visitor may see one failed page then.
- A visit without an active service worker makes one short check per file. With the service worker, the files come from its own
  saved copies, as before.
- A browser that is already affected is repaired only once it visits the site again.
- The 19-second wait for a page's HTML, seen after two deployments, is a different problem and still unexplained.

## Release

Approved by the owner and released on 28 December 2026: `main` fast-forwarded from `a3dfdeb` to `243ae7a`, production deployment
`dpl_APG9wLCk2c3S557vt1a4zzNgbx1s`, bundle `index-GU9Xmb-3.js` (the tested build). Unit tests were 625/625 just before the merge.
The live site sends `public, max-age=0, must-revalidate` for a real file and for a missing one.

Live checks, evidence `docs/qa/evidence/LIVE-B8B-*.txt`:

| Suite | Result on the live site |
|---|---|
| Wrong "not found" (`e2e/sticky-404.py`) | 3/3 (0/3 before the fix) |
| Loading | 25/26, then 26/26 on a second run (below) |
| Safety; truth; clarity; amounts; batch 4B checks | 59/59; 36/36; 37/37; 46/46; 14/14 |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Search safety | typos 59/60 as before; Hindi 20/20; Marathi 20/20 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18, **17/18**, 18/18 (below) |

The session closed during the live run. The search race and the offline suites were run on 29 December, on the same bundle. The
journeys and the search 150-set were run only locally.

**The loading failure:** when a medicine's data hangs twice, the page must say so within 22 seconds. It did, but after 23.4 seconds.
The second run took 17.9 seconds; earlier runs took 17.1 to 18.3. The app itself waits 16 seconds; the rest is loading the page.
The slow run shared the computer and connection with other suites, which may explain it; not proven. The test is unchanged.

**The offline failure (open):** in the second run, on mobile, the first search on slow 3G ended after 16.4 seconds with "We couldn't
load the medicine list: you may be offline" instead of a result. Repeated on the live site, 4 of 165 runs failed the same way
(`LIVE-B8B-slow-3g.txt`): the browser's connection to the site stops answering, and the retry goes out on the same connection.
- The cause is not known. Other connections from this computer worked normally at the time.
- Nothing links it to this batch: in the two failures whose logs were read in full, the new service worker had not been received
  yet, and the new header only matters on a later visit. There is no direct comparison with the previous release, though. This
  check passed all 95 times it was recorded in earlier live runs, which is too few to rule out a fault this rare.
- The first version of this record wrongly said 3 of 3.

**The checks before the merge:** the merge command was meant to stop by itself if a check failed, but that stop did not work in the
shell used. The printed results showed 625/625 and an intact data guard before the push; the type check was run again on the
released code on 29 December and passes.

**The first minute** (`LIVE-B8B-first-minute.txt`): all 29 fresh browsers showed every page. Two of their 87 page loads took about
10.6 seconds, the others at most 2.4. In both slow ones Chrome sent the request on a connection that no longer answered, gave up
after 10 seconds and got the page at once on a new one. The logs don't show which side dropped the connections, and nothing in
them points to this batch. The earlier 19-second wait may have the same cause; there is no such log for it.
