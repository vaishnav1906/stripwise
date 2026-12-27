# QA batch 5B: privacy and clearer choices

Date: 27 December 2026. Branch `qa-batch5b`, cut from `main` at `21c0b4b`.

This answers the second part of the deep QA of 27 December (triage in `deep-qa-triage-2026-12-27.md`).
- **Medicine data unchanged:** shards digest `0bec690c`, 173,434 products. Two generated files changed: the brand counts (`generic-brands.json`) and the sitemap.

## What changed

**Private pages (D5)**
- Search, live lookup, nearby stores, My list and its print page now ask search engines not to list them (an `X-Robots-Tag: noindex` header), and so does Check when the address holds a medicine. Check on its own is still listed.
- robots.txt does not block them, on purpose: a crawler that can't open a page never sees the request. `/stores` is no longer in the sitemap.
- A page that a search engine has already listed stays there until it is crawled again.
- **A typed PIN is no longer put in the address.** It is kept in the browser tab's own history, so Back and reload still work, and a reload no longer sends it to our host. Old links with a PIN still open, then drop it from the address; opening such a link still sends it once.
- The privacy notice and the About page say this, in all three languages, dated 27 December 2026.
- **Not changed:** what you search for is still in the address, so that Back and sharing work. The map buttons still pass the PIN to Google Maps when tapped.

**My list**
- Jan Aushadhi is always in the options. Before, it disappeared when a generic chain was cheaper (Dolo 650). A choice saved earlier keeps its meaning.
- The savings claim names the months of its prices ("Nov 2022, Dec 2026"), on screen and when read aloud.

**Comparison pages.** Jan Aushadhi and generic chains are listed together in price order. The section numbers, which read like counts, are gone.

**Nearby Kendras (D7).** The text says the list is in PIN order, not by distance, and that the official list has no opening hours. "Open 24 hours" is offered only for the map's pharmacies, which can have hours. The Kendra count no longer stands above an empty list when another filter is on. **Distance is still not possible:** the official list has no positions.

**Duplicates (D8).** Of the listings that repeat a name and maker, nearly all are different packs with their own prices, so they stay. Exact copies (same pack and price, about 17 in 170,537) are shown and counted once. Because packs are counted, the wording is now "branded products", not "brands".

**Wording.** "2 tablets a day", "tablets in your pack", "1 branded product"; no "see all 1 brands".

**Coverage.** Groups that differed only in capitals are one row: 63 rows. The note says thyroid hormone is shown apart from the official group, which has been so since batch 5A.

## Changed test

One test from batch 4A required the privacy notice to say that a PIN is in the page's address, and to carry the date 23 December. That is no longer true, so the test now requires the new wording and date. No other existing test was changed.

An earlier version of this batch counted brand names instead of listings. Two older tests failed, because the count on a card must equal the list it opens. The tests were right; the version was dropped.

## Translations

11 new and 8 changed texts in Hindi and Marathi are on the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**. 3 of them (the privacy texts) are marked SAFETY.

## Tests

All runs used the final build (`index-1NVxNNmn.js`), local, under the site's security policy.

| Suite | Production (`21c0b4b`) | Batch 5B |
|---|---|---|
| Unit tests | 506 | **535**: 29 new in `tests/qa-batch5b.test.ts` |
| **New:** private pages and choices (`e2e/choices.py`) | 8 of the first 12 checks fail; it then stops, because the Jan Aushadhi option isn't there | **27/27** |
| P0; Stage 2; search safety; search 150-set | as validated | identical |
| Journeys (99/100, D2-03) | as validated | same results; the Hindi and Marathi privacy pages are longer |
| Browser suite | 488/488 | 488/488 |
| Layout at 7 widths; amounts and warnings | 182/182; 42/42 | the same |
| Solid bars; security-policy sweep; live-lookup safety | 6/6; 21/21; 4/4 | the same |
| Typing while a search opens; search race | 16/16; 16/16 | the same |
| Pages offline; offline | 22/22; 18/18 | the same (offline 3 of 3 runs) |

Evidence: `docs/qa/evidence/B5B-*.txt`.

## Protected preview

Deployment `dpl_BeXsuwiEndcKQKGxKFTReCGZbmJV` (commit `59691a9`), checked with the Vercel CLI: it serves the bundle tested locally.
- **The `noindex` headers are not yet proved on Vercel.** Vercel puts `noindex` on every page of every preview, so a preview can't show whether our rules work. The unit tests match the rules in `vercel.json` against real addresses, with the pattern library Vercel uses: the private pages match; the home, medicine, condition, About and plain Check pages don't. Vercel accepted the configuration. The real headers must be checked right after a release, both ways: the private pages have it, and the public pages don't.

## Released (27 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `21c0b4b` to `2832633`; data guard (digest `0bec690c`, 173,434 products) and 535 unit tests passed again before the push.
- Production deployment `dpl_BaUy9VrvjxB7CTuMtgX6TyhjZ6xd`, READY, serving stripwise-info.vercel.app with bundle `index-1NVxNNmn.js`, the one tested locally.
- **The `noindex` headers work on the live site, both ways.** They are sent for `/search`, `/search?q=`, `/stores`, `/stores?pin=`, `/list`, `/list/print`, `/lookup` and `/check?c=`. They are not sent for `/`, `/check`, `/about`, `/privacy`, `/photo`, `/coverage`, or the medicine, brand and condition pages checked. The live sitemap has 2,494 pages and no `/stores`.

| Suite (live) | Result |
|---|---|
| Private pages and choices | 27/27 |
| Layout at 7 widths; amounts and warnings | 182/182; 42/42 |
| Batch 4B checks | 14/14 |
| Browser suite | 488/488 |
| Solid bars; security-policy sweep; live-lookup safety | 6/6; 21/21, nothing blocked; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- The journeys and the 150-search set were run on the local build only.
- Rollback target: `dpl_4pbe9WsXipQmkob5Mgrs7HPUrNPV` (`21c0b4b`, batch 5A).

Evidence: `docs/qa/evidence/LIVE-B5B-*.txt`.
