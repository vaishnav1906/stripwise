# Batch 8B: a wrong "not found" no longer sticks

Date: 28 December 2026. Branch `qa-batch8b`, cut from local `main` (`a3dfdeb` plus the batch 8A release record). Not released:
waiting for the owner's approval.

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
