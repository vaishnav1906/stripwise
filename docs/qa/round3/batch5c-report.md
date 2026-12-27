# QA batch 5C: polish

Date: 27 December 2026. Branch `qa-batch5c`, cut from `main` at `be8ec76`.

This is the last part of the deep QA of 27 December (triage in `deep-qa-triage-2026-12-27.md`). **Medicine data unchanged:** shards digest `0bec690c`, 173,434 products.

## What changed

**Each page's own title and address.** Before, the server sent every page with the home page's title, and named the home page as its canonical address. Crawlers and link previews that don't run the app saw one page.
- The build now writes one HTML file for each of 2,499 pages: the fixed pages, every condition and every official medicine. Each has its own title and description, and the public ones their own address.
- Private pages (search, stores, lists, lookup) name no address, matching their `noindex` rule.
- **Brand pages (`/p/...`) are too many for a file each (about 171,000).** Their HTML keeps the general title but no longer names the home page; the app adds the right title and address when it opens.
- An official medicine or condition that doesn't exist (`/m/zzz`) now gives a real 404. It used to give 200 with a "not found" page.
- These files hold titles and descriptions, not the page's content: that still needs the app to run.

**No counting up.** The home page's three numbers appear at their final value. They used to run up from zero.

**Heading levels.** No page checked skips a level: home, medicine and brand pages, stores and My list were corrected. The sizes on screen are the same.

**The pharmacist card as text.** "Read the card as text", under the picture, gives the same details. The picture's description says so.

**"dol" offers Dolo.** While one word is being typed, up to five products of that exact name come first, then the longer names, those with the most products first. Only the order of suggestions changes; search results don't. **Limit:** product count stands in for popularity, which our data doesn't have.

**Smaller fixes**
- Monthly figures say that a month is counted as 30 days (My list, savings, comparisons with a daily amount). The spoken version doesn't say it.
- The footer's price-source line is translated into Hindi and Marathi. "Made by" stays in English.
- `/strip` is in the sitemap (2,495 pages).

**Offline.** The app used to save whichever page was opened last as the copy it opens offline. It now saves only the home page, because the others carry their own titles.

**Local preview.** It now follows `vercel.json` as Vercel does (headers, page files, 404s), so the suites test what visitors get.

## Existing tests

One was changed. The browser suite allows no console errors except the 404 for the made-up address `/zzz`. Its other made-up address, `/m/does-not-exist`, is now a real 404 too, so the suite expects that one as well. Nothing else is let through.

## Translations

7 new texts in Hindi and Marathi are on the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**.

## Not in this batch

- The pharmacist card still starts on Jan Aushadhi when there is one, even if a chain is cheaper, and has no quantity.
- Decisions for the owner and reviewers: a maximum-dose table (D3), Saridon's status (G3), and whether Lupisulide Cold and similar should be held back until a label is checked.

## Tests

All runs used the final build (`index-DK8aMUj5.js`), local, under the site's security policy.

| Suite | Production (`be8ec76`) | Batch 5C |
|---|---|---|
| Unit tests | 535 | **557**: 22 new in `tests/qa-batch5c.test.ts` |
| **New:** pages, headings, card text, suggestions (`e2e/pages.py`) | 16 of the first 26 checks fail, for the problems this batch fixes; it then stops, because the card has no text version there | **34/34** |
| P0; Stage 2; search safety; search 150-set | as validated | identical |
| Journeys (99/100, D2-03) | as validated | same as batch 5B |
| Browser suite | 488/488 | 488/488 |
| Private pages and choices | 27/27 | 27/27 |
| Layout at 7 widths; amounts and warnings | 182/182; 42/42 | the same |
| Solid bars; security-policy sweep; live-lookup safety | 6/6; 21/21; 4/4 | the same |
| Typing while a search opens; search race | 16/16; 16/16 | the same |
| Pages offline; offline | 22/22; 18/18 | the same (offline 3 of 3 runs) |

The first full run failed one check on each screen size in the browser suite: "no console errors". Three of the four 404s behind it came from the local preview, which did not yet follow the redirects for old addresses. The fourth is the new real 404 described under "Existing tests". The preview was fixed, and the browser, journey, security-policy and page suites were run again on the same build.

Evidence: `docs/qa/evidence/B5C-*.txt`.

## Protected preview

Deployment `dpl_ENraP7oFtuYqJx6t1FdXfMaYhqrq` (commit `477512a`), checked with the Vercel CLI. It serves the bundle tested locally. Real pages answered with their own title and address; private and brand pages with no address; `/m/zzz` with a 404.

## Released (27 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `be8ec76` to `87f5fbc`; data guard (digest `0bec690c`, 173,434 products) and 557 unit tests passed again before the push.
- Production deployment `dpl_CjRWaHWTKT8XeuQYSL7NctFAGoKy`, READY, serving stripwise-info.vercel.app with bundle `index-DK8aMUj5.js`, the one tested locally.
- Live pages checked by hand: listed pages send their own title and address; private and brand pages name none; `/m/zzz`, `/conditions/zzz` and `/zzz` answer 404; old addresses still redirect; the `noindex` headers are unchanged.

| Suite (live) | Result |
|---|---|
| Pages, headings, card text, suggestions | 34/34 |
| Private pages and choices | 27/27 |
| Layout at 7 widths; amounts and warnings | 182/182; 42/42 |
| Batch 4B checks | 14/14 |
| Browser suite | 488/488 |
| Solid bars; security-policy sweep; live-lookup safety | 6/6; 21/21, nothing blocked; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- The journeys and the 150-search set were run on the local build only.
- Rollback target: `dpl_8Z3jv75y5p5GvKMuCEe9fiXsvAqf` (`be8ec76`, batch 5B).

Evidence: `docs/qa/evidence/LIVE-B5C-*.txt`.
