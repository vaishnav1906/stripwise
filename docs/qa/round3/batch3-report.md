# QA round 3, batch 3: hardening and polish

Date: 23 December 2026. Branch `batch3-hardening`, cut from `main` at `97832b5`. Not merged or deployed.

This answers H5, M1, M3, M4, M6, M7, M8, M10, M11, M12, M13, M15 and several LOW items in `qa-report-triage.md`.
- **Product data unchanged:** shards digest `0bec690c`, 173,434 products.
- **New files:** `public/robots.txt`, `public/sitemap.xml` (made before each build), `dist/404.html` (made by the build).

## Security and the server

- **Content-Security-Policy (H5).** Every response now carries a policy (`vercel.json`):
  - scripts only from the site itself, plus WebAssembly for the photo reader; no inline scripts and no `eval`;
  - connections only to the site itself and the OpenStreetMap pharmacy search (`overpass-api.de`);
  - fonts from the site and inlined small font files (`data:`); images also from `data:` and `blob:` (photo previews);
  - the site can't be framed, and forms and the base address can't point elsewhere.
  - The other security headers are unchanged.
- **Tested under the policy.** The local preview server now sends the same headers as `vercel.json` (`vite.config.ts`), so every local suite below ran under the policy. A new sweep, `e2e/csp-sweep.py`, opens every page and reads the sample strip with the photo reader. It found one problem, fonts inlined as `data:`, which is now allowed. Final run: 21/21 passed, nothing blocked.
- **Real 404s (M11).** Only the app's own pages are now served the app. Any other address (`/bogus`, `/wp-admin`) gets the app's not-found page with a **404 status**, marked `noindex`. Before, every address returned the app with status 200. A wrong id on a real page pattern (`/m/nonsense`) still answers 200, but the page now tells search engines not to keep it (`noindex`).
- **robots.txt and sitemap (M11).**
  - `robots.txt` allows everything except the live lookup and names the sitemap.
  - The sitemap lists 2,495 pages: the fixed pages, 36 condition pages and the 2,453 official medicine pages. It is made from the shipped data before each build.
- **Link previews (LOW).** Each page now names its own address (`canonical`, `og:url`). The preview image has a full address, and the app manifest states its language.

## Speed and offline

- **Code split by page (M12).** The home and search pages come with the app. Every other page is fetched the first time it opens.
  - The main file went from 979 KB to 825 KB (277 KB to 233 KB compressed).
  - Most of what remains is the Hindi and Marathi text and the official medicine list, which search needs. Loading a language only when it is chosen is possible later.
- **Pages still open offline.** The service worker now saves every page's code when the app first loads, using a list the build writes into it.
  - A new check, `e2e/offline-pages.py`, opens only the home page online, then 11 other pages offline, on desktop and mobile: 22/22.
  - If a page's file is missing because a new release replaced it, the app reloads once. If that fails too, it says "This page couldn't load" instead of showing a blank page.
- **Service worker limits (M13).**
  - Medicine data files now have their own cache, limited to the 400 most recently fetched files (about 7 MB at most).
  - The app's code is kept per release: this release and the one before, older ones are dropped.
  - On the first update, saved data is moved into the new data cache, so offline searches keep working.

## Pages

- **Check page (M3, M4).**
  - "paracetmol 650" said "couldn't find a strength". The real cause: a number without a unit is never read as a strength, even when correctly spelled.
  - The page now says "I found “650” but no unit after it", and offers a one-tap "Use “paracetamol 650 mg”". It doesn't assume mg by itself: levothyroxine 50 is 50 mcg.
  - A misspelled ingredient gets "Did you mean paracetamol 650 mg?", using the same spelling check as search.
  - Numbers in a shared link that aren't numbers are now named: "Part of this link isn't a number, so it was left out: price (“abc”)". Before, they were silently ignored.
- **Price formatting (M6).** Per-unit prices always have two decimals (₹0.91, ₹1.70, ₹37.50), and three only below ₹0.10 (₹0.045). Before, the page showed ₹0.908, ₹1.7 and ₹37.5.
  - The float `34.27000045776367` was not found in the code or the data. It may have come from a browser's number field.
- **"Report a problem" (M10).** Every GitHub link now says that it opens GitHub, needs a free account, and that what is written there is public, so leave out names and health details. This covers the footer, medicine pages, About and Privacy. The footer link reads "Report a problem (GitHub, public)".
- **Header (M7).** The sticky header is nearly opaque now (97%, was 88%), so text no longer shows through it. Jumping to a section (`/about#data`) stops below the header.
- **Photo page (M8).**
  - Before the camera starts, the tip no longer mentions a box that isn't there: "When the camera opens, fit the strip inside the box it shows."
  - The hidden file field is no longer a separate stop when tabbing; the "Choose a photo" button opens it.
- **Long queries (M1).** Reproduced at phone width: a very long word pushed the page sideways, through the heading and the Google search chips. Long words now wrap.
- **Live lookup wording (M15).** The Coverage page no longer points to the live lookup, which is switched off. The lookup page's intro says it searches our list.
- **Smaller fixes (LOW).**
  - "1 result" instead of "1 results".
  - A wrong condition address says "That condition page doesn't exist" (it said "medicine").
  - The numbered headings on the "not in our list" page ("1. Use your strip") lost their numbers, which looked like counts.
  - Pressing Search with nothing typed puts the cursor back in the box.
  - The footer's "Open source" is translated.

## Not done

- **Composition and maker on brand cards (M5):** still waiting for your decision (it roughly doubles the name files).
- **Loading Hindi and Marathi only when chosen:** would cut the main file further, but every string lookup would have to wait for a file. Left for later.
- **"511 vs 512 brands" (LOW):** not looked into in this batch.
- **PWA screenshots, the rest of the English left in Hindi pages (the footer's price-source line):** not done.
- **M14 (native-language review)** and real-photo accuracy remain external reviews.

## Translations

The 15 new strings and 4 changed ones in Hindi and Marathi are in the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**.

## Tests

All local runs used the final build (`index-em1PQRtR.js`) served under the new security policy.

| Suite | Production (`53b47bf`) | Batch 3 |
|---|---|---|
| Unit tests | 425 | **444**: 19 new in `tests/qa-round3-batch3.test.ts` |
| P0 banned variations; Stage 2 | as validated | identical |
| Search safety (typos 59/60, Hindi 20/20, Marathi 20/20) | as validated | identical |
| Search 150-set | 60/60, 40/40, 44/50, 162/250, 158/162 | identical |
| Browser suite | 488/488 | 488/488 |
| Live-lookup safety | 4/4 | 4/4 |
| Search race | 16/16 | 16/16 |
| Offline | 18/18 | 18/18 in 3 of 3 runs |
| Journeys | 99/100 (D2-03) | 99/100 (D2-03, unchanged) |
| **New:** security-policy sweep (`e2e/csp-sweep.py`) | n/a | 21/21, nothing blocked |
| **New:** pages offline (`e2e/offline-pages.py`) | n/a | 22/22 |

**Mixed-build runs, re-run.** I rebuilt once while the first runs were still going. The 150-search run crashed on a page load during that rebuild ("ERR_HTTP_RESPONSE_CODE_FAILURE"). Every browser suite was then re-run on the final build; the numbers above are from those runs.

**First preview rejected.** The first push failed before deploying: Vercel's route syntax doesn't accept an optional trailing slash (`/m/:id/?`). The patterns were changed to plain ones, addresses ending in `/` are now redirected to the address without it (`trailingSlash: false`), and a unit test now checks every pattern with the same parser Vercel uses (path-to-regexp 6). Nothing else changed, so the local results above still apply.

**What only the deployed preview can show.** Vercel's routing (real 404 status, robots.txt, sitemap, the policy header) doesn't run locally. It was checked on the protected preview with the Vercel CLI (below).

One existing unit test was changed on purpose: `tests/money.test.ts` expected "₹0.6 per tablet", the inconsistent format M6 asks to fix. It now expects "₹0.60 per tablet", with four more cases. No frozen suite definition or expected result was changed before release; one browser-suite check was narrowed after release (see "Released").

Evidence: `docs/qa/evidence/R3B3-*.txt`.

## Protected preview

Deployment `dpl_63LRq7wbSzLDHRn9QGk1mokHU8Jv` (commit `4084260`), checked with `vercel curl`:

| Address | Status |
|---|---|
| `/`, `/search`, `/about`, `/m/ja-1`, `/list/print`, `/conditions/acidity`, `/p/ab/cd` | 200 |
| `/bogus`, `/wp-admin`, `/search/extra` | **404**, the app's not-found page, marked `noindex` |
| `/about/` | 308 to `/about` |
| `/how-it-works` | 308 (old address, unchanged) |
| `/robots.txt`, `/sitemap.xml` (2,495 pages), `/sw.js`, `/data/manifest.json` | 200 |

- The Content-Security-Policy header is sent, and so are HSTS and the other security headers.
- The preview serves the bundle tested locally (`index-em1PQRtR.js`), and its service worker carries the same build hash (`3ddb54c85dbb`).

## Released (23 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `97832b5` to `5851473`; data guard (digest `0bec690c`, 173,434 products) and 444 unit tests passed again before the push.
- Production deployment `dpl_DatqpoNByVHJEz5YXDA7Bq6w8emc`, READY, now serving stripwise-info.vercel.app. It serves bundle `index-em1PQRtR.js` and service-worker build `3ddb54c85dbb`, the build tested locally and on the preview.
- **Routing on the live site:** `/`, `/search`, `/about`, `/m/ja-1`, `/conditions/acidity`, `/robots.txt`, `/sitemap.xml` (2,495 pages) answer 200; `/bogus` answers **404**; `/about/` redirects (308). `/wp-admin` answers **403** in production (404 on the preview), most likely Vercel's firewall stopping a common attack address before it reaches the site. Either way, the app isn't served there. The Content-Security-Policy header is sent.

**Browser-suite check narrowed (documented change).** The first live run of `e2e/live.py` gave 486/488: "no console errors" failed on desktop and mobile. The suite deliberately opens the unknown address `/zzz` to check the not-found page. That address now answers with a real 404 status, the M11 fix, and Chrome logs every 404 page load as a console error. A separate check confirmed this was the only error: loading `/`, `/m/does-not-exist`, `/search?q=Dolo 650`, `/zzz` and `/about` produced exactly one, the 404 for `/zzz` itself. The check now ignores only a 404 whose source is `/zzz`; every other console error still fails it. It passed locally because the local preview server answers 200 for every address.

| Suite (live) | Result |
|---|---|
| Browser suite | 488/488 (after the change above) |
| Security-policy sweep | 21/21, nothing blocked |
| Live-lookup safety | 4/4 |
| Search race | 16/16 |
| Pages offline | 22/22 |
| Offline | 18/18 in 5 of 5 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- Rollback targets: `dpl_f2VpEqmzD5n68xxWeTGZb6J6X1kG` (`97832b5`, Batch 2 with its release record), then `dpl_Dw5RSqWW4wNb7ySjVjYRgxjviu3s` (`53b47bf`).

Evidence: `docs/qa/evidence/LIVE-R3B3-*.txt`.
