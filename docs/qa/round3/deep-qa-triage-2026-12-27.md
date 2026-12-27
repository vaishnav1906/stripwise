# Triage of the deep QA of 27 Dec 2026

Source: `external-deep-qa-2026-12-27.md`. Checked on 27 Dec 2026 on the live site (`cfb5eb1`, deployment `dpl_AR7dM6VgoLia2u5cA6nZuTKJ8S9U`, the Batch 4C app), in the code and in the data. Nothing has been changed yet.

- **Confirmed:** reproduced, or seen in the code or data.
- **Partly:** true, but less or different than stated.
- **Not reproduced / not correct:** the evidence says otherwise.
- **Can't check:** the report doesn't say enough.

## Critical

| # | Finding | Status | What I saw |
|---|---|---|---|
| D1 | Banned Saridon can be bought | **Not correct as "banned"; the page is missing context** | Our record of the CDSCO list (`data/curated/banned-fdcs.json`, status "stayed") says: one of 4 combinations claimed to be pre-1988; Supreme Court order of 14.02.2019, "the matter is still under examination"; not among the 14 prohibited in 2023; "effectively not prohibited at present". Press reports from 2018-2019 agree that the court exempted it; a web search found no later ban, but no official document from 2024-2026 either. A red "banned" banner would therefore be a false statement. What is true: the page says nothing about the dispute, says "a pharmacist can usually sell it to you" (only when the strip has no red box or Rx sign), and links five online shops. The "unexplained glyph" is our tablet icon, a circle with a diagonal line, which looks like a "prohibited" sign. |
| D2 | Savings banner broken on desktop | **Confirmed. A regression from Batch 4A** | At every width from 761 px up, the text column is 92 px wide and the box 786 px tall. The banner's grid was made for three text lines; Batch 4A added the "not medical advice" line, which pushed a long sentence into the percentage's column. Correct at 760 px and below. No suite measured layout, so none caught it. |
| D3 | Dangerous amounts accepted | **Confirmed** | My list accepts 3,000 a month (100 a day) of Dolo 650, Ultracet and tramadol, and answers with a possible saving of Rs 22,601 a month and no warning. The calculator on a medicine's page accepts 100 a day too. Levothyroxine's switching caution shows, but nothing about the amount. |

## High

| # | Finding | Status | What I saw |
|---|---|---|---|
| D4 | Thyroxine labelled "Anti-Thyroid" | **Confirmed** | It is the official list's own group name for thyroxine and carbimazole together. For thyroxine it is the opposite of what the medicine does, and we print it on the card. |
| D5 | Health searches and PINs can be indexed | **Confirmed** (partly reduced) | No `noindex` anywhere except the not-found page. Once the page runs, its canonical address drops `?q=` and `?pin=`, which discourages indexing but doesn't prevent it. The referrer policy already keeps the address from other sites. A robots.txt block would be the wrong fix: a crawler that can't open the page never sees `noindex`. |
| D6 | "levothyroxine 0.05mg" fails in search | **Confirmed** | Search compares the number and the unit as typed; Check converts them. "levothyroxine 50mcg" works, "0.05mg" says "isn't in our list yet". Also fails: "digoxin 250mcg", "folic acid 5000 mcg". For "thyroxine 0.05 mg" it suggests Throxin, an antibiotic. 185 official products have a strength in mcg or under 1 mg. |
| D7 | Nearby Kendras | **Confirmed; mostly a source limit** | Same PIN first, then by PIN number, not distance. The official list has no phone, position or opening hours; the page says the first two. The "Open 24 hours" filter can never match a Kendra: the header still says "2 ... then 29 more" above "No stores found". Each card has a Directions link. |
| D8 | Savings across dates, price warnings, counts | **Partly** | *Dates:* the product page's headline only compares prices of the same kind, so that part is not reproduced. My list's total does mix Dec 2026 official prices with Nov 2022 brand prices; the dates are above it, not in the claim. *Warnings:* **confirmed bug.** A price's warning is only drawn beside a saving. On Genlide's own page (Rs 0.025 a tablet) neither Genlide nor the other suspicious prices carry one, while the same rows on the generic's page do. *Counts:* "tramadol 2/3 vs 49/1" are the section numbers ("2 Other brands", "3 Jan Aushadhi"), which read like counts; the counts match the lists. *Duplicates:* 1,384 of 170,537 brand listings repeat a name and maker within their group (594 of 8,743 groups), so some brand counts are slightly high. |

## Medium

| Finding | Status | Note |
|---|---|---|
| Hero truncated at first paint | Partly | No cut-off seen at 1366 px; the two lines fade in over about half a second. |
| Statistics count through false values | Confirmed | "0", then "44,704", then "90,999" ... on the way to 1,73,434. |
| Same title on every page before the app runs | Confirmed, and worse | Every page's HTML also names the **home page** as its canonical address, including the 2,495 in the sitemap. Crawlers that don't run the app see one page. |
| Calculator validation | Confirmed | A negative price only shows "Enter your price"; a negative daily amount is ignored; 1.5 tablets in a pack is accepted. In My list, typing -5 **erases** the saved monthly amount and removes the field. |
| "dol" suggests tramadol before Dolo | Confirmed | Whole-word names come first and several brands are called "Dol ...". Dolo isn't among the 8 shown. "dolo" is right. |
| Official prices not in price order; missing from My list | Confirmed | Section 3 lists Jan Aushadhi, then chains, whatever the price. My list offers only the cheapest of the two, so Jan Aushadhi disappears when a chain is cheaper (Dolo 650, Thyronorm 50). |
| Pharmacist card starts on an option that isn't the cheapest | Confirmed | It starts on Jan Aushadhi when there is one. A reasonable default, but not explained. |
| Form labels | Partly | Check adapts ("ml in the bottle", "Grams in the tube"). Medicine pages say "gram in your pack"; My list says "2 tablet a day", "tablet a month"; search says "see all 1 brands". |
| "Hydrchloride", "Glimipride" | Confirmed | Two official products (codes 2181 and 2182), spelt so in the official list. |
| Coverage groups inflated | Confirmed | 68 groups; six differ from another only in capitals (Anti-Viral / Anti-viral ...), so 62. |
| Pharmacist card is only an image | Confirmed | Its alternative text is just "Card for the pharmacist", so a screen reader gets none of the content. No quantity on it. |
| Lupisulide Cold shown as plain nimesulide | Confirmed, source data | The dataset lists only nimesulide 100 mg for a product whose name suggests a cold combination. Cetmet Cold, Cetcip Cold and Ambrolite Cold look the same. Needs a label check. |
| Warning threshold unexplained | Confirmed | It is "under a quarter of the median brand price". The page doesn't say so. |

## Low

| Finding | Status | Note |
|---|---|---|
| Heading levels skipped | Confirmed | Medicine pages go from level 2 to level 4. |
| Tablet icon looks like "prohibited" | Confirmed | See D1. Worth fixing early: it sits on every tablet. |
| Footer line in English on Hindi/Marathi pages | Confirmed | The price-source line; known since Batch 4C. |
| "A month" means 30 days, not said | Confirmed | |
| Photo claim can't be verified | Not agreed | The reader runs on the phone, and the site's security policy blocks connections to anywhere except our own host and the map service. The page could say how to check. |
| Sitemap leaves out /strip | Confirmed | |

"Automated regression 8/14, same 6 data fails": **can't check**, the report doesn't name the tests.

## Proposed batches

**5A: safety and broken things.** D2 with a layout test at several widths; D3; D4; the tablet icon; price warnings on every suspicious row and on the product itself, with the rule explained (D8); mg/mcg in search, with one shared converter and property tests (D6); invalid numbers explained and never erasing a saved amount.

**5B: privacy and clearer choices.** `noindex` on search, stores and list pages and the PIN out of the address (D5); Jan Aushadhi always offered in My list; section 3 in price order; dates in My list's claim; the 24-hour filter and Kendra wording (D7); section numbers that don't read as counts; duplicates; plurals; coverage groups.

**5C: polish.** Real titles and canonical addresses in each page's HTML; no counting-up; heading levels; a text version of the pharmacist card; "dol"; the footer line; /strip in the sitemap; the 30-day note.

## Decisions that aren't code

1. **D3, a maximum-dose table:** not proposed. It is clinical content and needs a pharmacist and a source. 5A instead asks "That is 100 tablets a day. Is that right?" above 10 a day, and shows no saving until the person confirms or corrects it.
2. **D1, Saridon:** no "banned" label. Options, for the owner and the regulatory reviewer (G3): leave it; or add a neutral note citing the 2018 ban and the 2019 court order, with or without the online shop links. Not included in 5A.
3. **Lupisulide Cold and similar:** hold back from comparison until a label is checked, or keep? For the pharmacist.
