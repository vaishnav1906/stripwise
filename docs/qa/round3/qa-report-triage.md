# Triage of the external QA report (23 Dec 2026)

Source: `external-qa-report-2026-12-23.md`, a copy of the QA's report. Checked against the live site (production `a485de2`, deployment `dpl_5y5nS7k5QJJ9mmVZS7kTexHXYm11`), the source code and the shipped data on 23 Dec 2026.

Status labels:
- **Confirmed:** reproduced, or seen in the code or data.
- **Partly:** true, but less or different than stated.
- **Not reproduced:** I couldn't make it happen.
- **Not checked:** not looked at in this pass.

## HIGH

| # | Finding | Status | What I saw | Impact |
|---|---|---|---|---|
| H1 | Salt or condition search shows only Jan Aushadhi generics, no brands | **Partly** | "paracetamol 650" shows 2 Jan Aushadhi results. Brands with the same composition are listed only one click away, on the generic's page ("Brands with exactly this composition"). The condition page's "Pantoprazole" link goes to a plain search, where the **injection is listed first** and combination products are mixed in. | People looking for brands by ingredient don't see any brand in the search results. |
| H2 | Search relevance | **Confirmed** | "dolo": the count says 8, but 32 more names follow under "Did you mean". "atorvastatin 10": combinations come before plain atorvastatin, and "Atorvastatin 20mg + Ezetimibe 10mg" is included (the 10 matched the ezetimibe). "paracetmol": 40 loosely matched results with no "did you mean paracetamol" label, an ibuprofen + paracetamol suspension first. | Misleading ranking. **A strength attached to the wrong ingredient is a correctness problem, not only a matter of ranking.** |
| H3 | Headline savings rest on old, unverified prices | **Confirmed** | Dolo 650 says "Alice 650mg Tablet … costs ₹0.33 per tablet". That is a listed MRP from Nov 2022, compared with a Jan Aushadhi price of Dec 2026. The paracetamol 650 group spans ₹0.33 to ₹23.80 a tablet with no outlier check. "Every option is listed below" is followed by "Showing the 50 cheapest of 511", with no way to see the rest. The percentage animates up from "0%". | **The headline claim can overstate savings.** This is the most important finding for user trust. |
| H4 | Kendra PIN links and data | **Confirmed** (one part not reproduced) | `?pin=000000` and `?pin=40001` are silently ignored: the form shows, with no error. All 21,963 Kendras have no phone number and no coordinates (the government list has neither), yet the page says "Call first". **21,951 Kendras carry operator personal names, and the store card shows them.** Some fields have stray characters (`Desai"`). Not reproduced: "All" and "Open 24 hours" both selected at once (on load, only "All" was pressed). | Silent failure. Personal names published without need. A "Call" message that can't be acted on. |
| H5 | No CSP header | **Partly** | Correct: there is no `Content-Security-Policy` header. The other security headers are present (HSTS, X-Frame-Options DENY, nosniff, Permissions-Policy, Referrer-Policy). **"13 dangerouslySetInnerHTML uses" is a misreading:** the app's source uses it **0** times, and all 13 matches in the bundle are React's own internal code. | Defence in depth only: no injection path was found (the QA also found that injection attempts did nothing). Medium, not High. |

## MEDIUM

| # | Finding | Status | Note |
|---|---|---|---|
| M1 | A long query overflows the layout | Not reproduced (desktop, 1074 px wide) | Re-check at a phone width. |
| M2 | The count-up animation shows wrong numbers for a moment and ignores reduced motion | Confirmed (Dolo 650 showed "0%" right after loading) | |
| M3 | A misspelled name on Check gives a misleading "couldn't find a strength" message | Not checked fully | |
| M4 | Invalid numbers in a Check link are silently ignored | Not reproduced | When I changed the route in place, the values weren't read; this needs a check on a full page load. |
| M5 | Look-alike duplicate options; search cards lack the composition and maker | Plausible, not checked | |
| M6 | Price formatting is inconsistent (₹0.908, ₹1.7, ₹37.5) | Confirmed (₹0.908 per tablet) | Also a raw computer value, 34.27000045776367, appears in a price field (LOW). |
| M7 | The sticky header overlaps scrolled text | Not checked | |
| M8 | Photo page: no guide box before the camera starts; a duplicate file input | Not checked | |
| M9 | No search filters or sorting; counts leave out "Did you mean" | Confirmed (see H2) | |
| M10 | "Report a problem" opens a GitHub issue form with no warning | Confirmed | Needs a GitHub account; say so, or offer another channel. |
| M11 | Every unknown path returns the app page with status 200 (soft 404); no robots.txt or sitemap | Confirmed | |
| M12 | Bundle 969 KB raw, 277 KB gzipped | Confirmed | Only the photo reader is split out. |
| M13 | The service worker stores data files with no limit | Confirmed in `public/sw.js` | |
| M14 | Hindi and Marathi translations not yet reviewed | Known, already tracked | Awaiting native-speaker review. |
| M15 | Live lookup is switched off, but the "not in our list" page still offers it | Partly | Off on purpose. The wording on the "not in our list" page should not promise it. |

The LOW items (grammar such as "1 results", the float value, meta tags, PWA details and so on) are accepted as reported and not re-checked one by one.

## Proposed fix order

**Batch 1: trust and privacy** (H3, H4, part of H2)
1. **Savings headline.**
   - State the price dates in the headline itself.
   - Leave unverified or outlier prices out of the headline figure (for example, prices far below the group's median).
   - Make "Every option is listed" true: add "Show all" and sort options, or change the wording.
   - Show the final number straight away, without the count-up, when the user prefers reduced motion.
2. **Strength bound to the right ingredient.** "atorvastatin 10" must not match "Atorvastatin 20mg + Ezetimibe 10mg". This is a correctness fix.
3. **Kendras.**
   - Show a clear error for an invalid PIN in a link.
   - Stop shipping and showing operator personal names. **Your decision:** remove them entirely, or keep them only in a form that isn't displayed.
   - Reword "Call first", since there are no phone numbers.
   - Clean stray characters from the data.

**Batch 2: search relevance** (H1, H2)
- Ingredient searches show the brands with the same composition, or at least a count per generic with a direct link.
- When the query is one ingredient with a strength, plain single-ingredient products come first.
- "Did you mean" lists are labelled, counted and capped. A loose generic match gets a "Showing results for paracetamol" label.
- The condition pages link to the oral form, not the injection.

**Batch 3: hardening and polish** (H5, M-items)
- A CSP header, tested with the photo reader (WebAssembly, workers, blob: URLs) and the OpenStreetMap lookup.
- A real 404 page, plus robots.txt and a sitemap.
- Consistent price formatting.
- A storage limit for the service worker's data cache.
- Code splitting by route.
- A warning on "Report a problem".
- Smaller UI fixes: header overlap, Check page messages, photo page.

**Not planned here:** native-language review (M14) and real-photo accuracy are external reviews. Live lookup (M15) stays off by decision; only its wording changes.

Every batch goes through the usual route: a branch, tests and the safety suites, a protected preview, your approval, then production.
