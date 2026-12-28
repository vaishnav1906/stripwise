# Triage of the 16-phase re-audit of 28 Dec 2026

Source: `external-reaudit-2026-12-28.md`. Checked on the live site (batch 6B, app bundle `index-BGydc49H.js`, data `9453b248`), in the code and in the data. Nothing had been changed when this was written; batch 7A followed (`batch7a-report.md`).

## The nine findings

| # | Finding | Status | What I saw |
|---|---|---|---|
| SW01 | "dol" omits Dolo | **Confirmed for the results page** | Suggestions while typing do offer Dolo 500 and Dolo 650 (5C). But Enter on "dol" gives 9 Dol products and "Other names that start with 'dol' (31)", with Dolo in neither, even after "Show all": the search stops at the first 40 names in alphabetical order. |
| SW02 | Blank descriptors, Thyronorm >= 100, "dol" 16/31 | **Partly** | None is missing. Compositions load only when a card comes near the screen: 5 of 12 Thyronorm cards and 12 of 19 "dol" cards are blank until scrolled to, then all fill in. A script or a full-page picture sees blanks. |
| SW03 | Thyronorm's schedule unverified | **Known (G6, reviewer)** | The page says it isn't on the schedules by name, and to ask first. |
| SW03 | "Rs 1" per tablet | **Confirmed, small** | Rs 29.90 for 30 is Rs 0.9967, shown as "₹1" beside prices with paise. |
| SW04 | Devanagari search fails | **Confirmed, and worse** | "डोलो 650" gives "isn't in our list yet", which is false. The page written for this ("We search medicine names in English letters") is left at once for that one. Conditions in Hindi work ("बुखार"). |
| SW05 | "Float" accessibility | **Can't check** | No example given. No price field on the pages checked holds a long decimal, and every field has a label. |
| SW06 | "Opthalmic" | **Confirmed** | 101 products carry the misspelling from the 2022 catalogue. "floace ophthalmic suspension", spelled right, finds nothing exact and offers other medicines. |
| SW07 | Stores: filters empty for a PIN | **Confirmed as confusing** | 5 PINs tried: Jan Aushadhi 19 to 60 stores, the other three filters always 0, with "No stores found here with these filters". We hold only Jan Aushadhi stores by PIN; the others need the phone's location. The text reads as if there were none. |
| SW08 | Disclaimer only in the footer | **Confirmed for the home page's first screen** | Medicine pages have it beside the prices. |
| SW09 | Pharmacist review | **Known** | G1 to G9 wait for a reviewer. |

## "Automated regression 8/14"

| Item | Status |
|---|---|
| 2022 brand prices | Known; every such price is labelled with its date. A newer source is needed. |
| Kendra phone numbers and coordinates | Not in the official list we hold (0 of 21,963). |
| Duplicates 27/75 | Known. 1,390 of 173,429 entries repeat a name, maker and composition, mostly other packs. |
| Lookup disabled | On purpose (`ENABLE_LIVE_SCRAPER`). |
| Spreads above 20x, 13/75 | **Confirmed: 368 of 3,980 groups, and it leads to a real fault, below.** |

## Found while checking: a wrong-looking high price makes a false headline

A price under a quarter of the group's middle price is flagged and never wins the headline. **Nothing does the same for a price that
is far too high.** On pages that can show a saving, 156
products are priced above 10 times the middle price, and about 5 pages say "100% less".

- Fabrimol 500 mg (paracetamol): Rs 57.50 a tablet, middle price about Rs 1. Headline: "100% less per tablet".
- Opitone 30 (phenobarbitone): Rs 128.80, middle Rs 1.10. Headline: "100% less per tablet".

"100% less" would mean free, so it is wrong whatever the price. The high prices are probably errors in the 2022 catalogue, but not
all: Nexavar, Sutent and Sprycel are original brands that did cost many times their generics. So they need a warning, not removal.

## Proposed batches

**7A: truthfulness.**
- A price above 10 times the group's middle price is flagged, "unusually high: check the strip", and gets no headline saving. Never "100% less".
- A name typed in Hindi or Marathi letters is never "not in our list": the page says to type it in English letters, as on the strip.
- Stores by PIN: the three other filters say that only Jan Aushadhi stores can be listed by PIN, with the map links.
- Per-tablet prices always show paise ("₹1.00").

**7B: search.**
- Enter on "dol" also shows Dolo. "Ophthalmic" finds both spellings.
- Compositions on the results page all load, without scrolling.
- One line, "Information only, not medical advice", under the home search box.

## Decisions that aren't code

1. **Finding medicines typed in Hindi letters** (डोलो as Dolo). Useful, but letters can match the wrong medicine. Suggested: a short
   list of common names, checked by a native speaker and a pharmacist, not automatic conversion.
2. The two combinations with Saridon's status and no note (62 products), still waiting for the owner.
3. The pharmacist's review (G1 to G9), Cipladine Ointment's strength, the language review.
