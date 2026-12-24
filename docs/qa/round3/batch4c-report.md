# QA batch 4C: polish

Date: 24 December 2026. Branch `batch4c-polish`, cut from `main` at `490d393`. Released the same day (below).

This answers the last two items of the QA's verdict after round 3, "sticky header bleed" and "og:image icon crop" (`qa-verdict-triage.md`).
- **Product data unchanged:** shards digest `0bec690c`, 173,434 products.

## What changed

**Solid bars**
- The header was 97% opaque on wide screens, so scrolled text still showed faintly. It is now fully opaque.
- **Also fixed:** the tab bar at the bottom of phone screens had the same fault, and worse (92% opaque). The QA didn't list it.
- New check, `e2e/solid-bars.py`: the bars' pixels must not change while the page scrolls, on desktop and phone, in light and dark mode. The live site before this batch: 2/6. This batch: 6/6.

**Picture for shared links**
- Links shared on WhatsApp and elsewhere showed the square app icon, which previews crop. There is now a proper 1200 x 630 picture, `public/og-image.png` (53 KB), with the site's logo, fonts and colours.
- Everything that matters sits in the middle square, because some apps crop to one. It says "Information only, not medical advice", and shows no prices or savings, which would need their dates.
- It is drawn by `scripts/og-image.py`, which fails if the text would not fit the square.
- **Not checked:** how each app actually shows it. Apps also keep old previews for a while, so links shared before may show the icon until they refresh.

**A correction to batch 3**
- The batch 3 report said the live lookup, which is switched off, is no longer promised. That was incomplete: the About page still said "you can ask us to look it up live".
- About now says "Not available at the moment. This is how it works when it is switched on:". It asks the server, as the lookup page does, so the note goes away by itself if the lookup is switched on.

## Translations

One new string in Hindi and Marathi (`about.live.off`) is on the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**.

## Tests

All runs used the final build (`index-CXQ4J5GQ.js`), local, under the site's security policy.

| Suite | Production (`490d393`) | Batch 4C |
|---|---|---|
| Unit tests | 479 | **483**: 4 new in `tests/qa-batch4c.test.ts` |
| **New:** solid bars (`e2e/solid-bars.py`) | 2/6 | **6/6** |
| P0; Stage 2; search safety; search 150-set; journeys (99/100, D2-03) | as validated | identical |
| Browser suite | 488/488 | 488/488 |
| Security-policy sweep; live-lookup safety | 21/21; 4/4 | the same |
| Typing while a search opens; search race | 16/16; 16/16 | the same |
| Pages offline; offline | 22/22; 18/18 | the same (offline 3 of 3 runs) |

No existing test was changed.

Evidence: `docs/qa/evidence/B4C-*.txt`.

## Protected preview

Deployment `dpl_3Ky5HcDXJuk19SrURH8wUrt8KykZ` (commit `207f7b7`), checked with the Vercel CLI: it serves the bundle tested locally and the preview picture.

## Released (24 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `490d393` to `828474c`; data guard (digest `0bec690c`, 173,434 products) and 483 unit tests passed again before the push.
- Production deployment `dpl_Aw1UA8eNy8HghbJ8wvbEJQg2eFWB`, READY, now serving stripwise-info.vercel.app, with bundle `index-CXQ4J5GQ.js` and a preview picture identical to the repository copy.

| Suite (live) | Result |
|---|---|
| Solid bars | 6/6 (2/6 before) |
| Batch 4B checks | 14/14 |
| Browser suite | 488/488 |
| Security-policy sweep | 21/21, nothing blocked |
| Live-lookup safety | 4/4 |
| Typing while a search opens | 16/16 |
| Search race | 16/16 |
| Pages offline | 22/22 |
| Offline | 18/18 in 3 of 3 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- The live About page says the live lookup is not available at the moment.
- Rollback targets: the deployment of `490d393` (same app as `dpl_yf1aQSRxsyU5wHAJGoi1SxwXY7h3`, `b15aaef`), then `dpl_3mrpnzQQQjasUNS8xPDkiXbWRWTR` (`0633675`).

Evidence: `docs/qa/evidence/LIVE-B4C-*.txt`.
