# Triage of the re-audit of 27 Dec 2026

Source: `external-reaudit-2026-12-27.md`. Checked on the live site (batch 5C, app bundle `index-DK8aMUj5.js`), in the code and in the data. Nothing has been changed yet. The report doesn't say which version it tested; some findings match the site before batch 5C.

## Main findings

| Finding | Status | What I saw |
|---|---|---|
| Saridon banned, no warning, buy links | **Not confirmed as "banned"; the missing context is confirmed** | Still five shop links and no note. The combination is in the 2018 prohibition (S.O. 4689(E)), and secondary sources say the Supreme Court's relief of Feb 2019 still holds. No official 2025-2026 document found. The page also says a pharmacist "can usually sell it to you". Decision G3 is still open. |
| Thyronorm: schedule | **Confirmed as a problem, and wider than Thyronorm** | See below. |
| Thyronorm: descriptor | **Not reproduced** | The page says "Levothyroxine 50 mcg"; the generic's card says "Thyroid hormone" (fixed in 5A). |
| robots / sitemap | **Not reproduced** | robots.txt, the sitemap (2,495 pages) and the `noindex` headers were checked live after 5B and 5C. |
| "dol" omits Dolo | **Fixed in 5C** | Live: five Dol products, then Dolo 500 and Dolo 650. |
| Look-alike names in search | **Partly** | Shown under "Did you mean", with "These names only look like what you typed" and each composition. But different medicines sit side by side: "Zantac" (ranitidine) offers Lantac and also Pantac. |
| My list: 3,000 a month, "ungated lethal savings" | **Partly** | It is gated: "That comes to 100 a day. Is that right?", with no monthly figure or saving. But one tap on "Yes, 100 a day is prescribed" then shows Rs 5,411 a month less for Dolo 650. |
| Dose defaults | **Partly** | The calculators and "How often" start empty. Choosing "Custom amount" fills in 30 a month, which the person didn't type, and works out a cost from it. |

## The schedule note: a wider problem

Medicines we don't find on Schedules G, H, H1 or X get this text: "If the strip has no red box and no Rx sign, a pharmacist can usually sell it to you." They also get online shop links. That is 37,312 of 173,434 products. Many are harmless, but they include levothyroxine, warfarin, phenytoin, carbamazepine, tacrolimus, imatinib and rivaroxaban.

1. **Class entries not applied (a bug against our own record).** Schedule H also lists classes: hormones (H 31), ergot alkaloids (H 178) and phenothiazines (H 397). Schedule G lists hydantoin derivatives. The app applies only the antibiotic and corticosteroid classes. So progesterone, norethisterone, estradiol, testosterone, ergotamine, prochlorperazine, thioridazine (H) and phenytoin (G) are shown as "not on the schedules". Which medicines belong to each class needs a reviewer's confirmation.
2. **The sentence is too reassuring** for a medicine we simply didn't find. Levothyroxine isn't named in the text we hold, but that doesn't make it one to buy without a doctor.
3. **The date overstates what we checked.** It says "with amendments to Dec 2026". Our base text reflects about 2021, with later changes added only where found; CDSCO's consolidated text of July 2024 could not be fetched.

## "Partial" findings

| Finding | Status |
|---|---|
| Hero | **Confirmed, small.** The search box fades in: still partly transparent about a second after loading. |
| Searching skeleton | **Partly.** "Searching..." shows for under a second above results already listed. |
| My list, Jan Aushadhi option | **Fixed in 5B.** Live: offered beside DavaIndia. |
| Duplicates for screen readers | **Confirmed.** Dolo 650's page has 55 buttons all called "Report price paid", without the product's name. No duplicate ids. |
| Taxonomy, float accessibility, formatting, error copy | **Can't check:** no example given. |
| Cross-date, duplicates, outliers | Handled in 5A and 5B; the report names no remaining case. |

"SW fixed 2/14 ... still 5" and "Automated 8/14": **can't check**, the report doesn't list the items or tests.

## Proposed batches

**6A: safety.**
- Apply the class entries. Replace the reassuring sentence. State the schedule date honestly.
- No online shop links for medicines that need care when changing brand, or that a class entry covers.
- No saving above 10 a day, even once confirmed: the cost only. "Custom amount" starts empty.

**6B: clarity.**
- "Did you mean" groups names by medicine and says when they are different medicines.
- Each "Report price paid" button names its product. The search box is there from the start.

## Decisions that aren't code

1. **Saridon.** Suggested while the reviewer decides: a neutral note (prohibited in 2018, court relief since, current status being checked) and no shop links. It would not say "banned".
2. **Schedules (reviewer):** which medicines the class entries cover, and a check against CDSCO's July 2024 text.
3. **Maximum doses:** still needs a pharmacist and a source.
