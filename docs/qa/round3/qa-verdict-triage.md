# Triage of the QA's verdict after round 3 (23 Dec 2026)

Source: `external-qa-verdict-2026-12-23.md`. Checked on the live site (production `652260c`, deployment `dpl_F3NX2KYpMMayWFwTupxGBdJbjUAZ`), in the code and in the shipped data, on 23 Dec 2026.

Status labels:
- **Confirmed:** reproduced, or seen in the code or data.
- **Partly:** true, but less or different than stated.
- **Not reproduced:** I couldn't make it happen.
- **Needs a reviewer:** a pharmacist or regulatory decision, not a code question.

## HIGH

| # | Finding | Status | What I saw |
|---|---|---|---|
| 1 | Ingredient search shows only Jan Aushadhi generics | **Confirmed** | "paracetamol 650": 2 results, both official generics. Brands appear only as a count ("512 brands with exactly this composition"); the brands themselves are on the generic's page. Same for atorvastatin and pantoprazole. |
| 2 | Release types mixed | **Confirmed** (and a reviewer question) | Glycomet 500 SR's "exactly the same composition" list includes XL, XR, ER and PR tablets (Zinimet XL, Metvomin XR, Ozomet ER, K-Met PR), while the page says "only the same release type is listed here". The cause: every modified-release label (SR, ER, XR, XL, CR, MR, PR) is one release type in the equivalence key. Whether different labels may be treated as the same is a **pharmacist decision**; the page's own wording is wrong either way. |
| 3 | Combination-only results with no explanation; brand cards lack composition | **Confirmed**, plus a search bug | "diclofenac potassium 50": the official list really has no plain product, and the page doesn't say so; it shows two combinations. **Bug:** "amlodipine besilate 5" hides the plain Amlodipine Tablets IP 5mg, because the official name doesn't say "besilate" ("amlodipine 5" finds it). Brand cards show name, form and pack, but not composition or maker (M5 from round 3). |
| 4 | Form and children's medicines ranked badly | **Confirmed** | "calpol syrup" says "No exact match" and lists the 250, 500 and 650 mg tablets before the suspensions. **Bug:** "paracetamol syrup" shows one combination syrup and misses the plain paracetamol suspensions (125 mg/5 ml, 250 mg/5 ml, 120 mg) and drops; "syrup" should also find suspensions. "Calpol 120mg Suspension" has no "/5 ml": that is how the brand is listed in the data. "pantoprazole injection" works since batch 2; "pan dsr" puts Panat-D first, and the DSR products come later (partly). |
| 5 | Disclaimer only in the footer | **Confirmed** | The Dolo 650 page shows "79% less per tablet" and its buttons with no "not medical advice" line above or near them; it is only in the footer. |
| 6 | Privacy notice vs addresses | **Confirmed** | The notice says searches are "handled in your browser" and "a PIN code you type stays on your device". Both are in the page address (`?q=`, `?pin=`). Moving within the app sends nothing, but opening, reloading or sharing such an address sends it to our host like any web address, where it can appear in the host's short-lived logs. The wording overstates this. |

## MEDIUM

| Finding | Status | Note |
|---|---|---|
| Dolo autocomplete: 650 third | Confirmed | Order is by strength: Dolo 500 (two packs), then 650. We have no sales data to rank by popularity. The two "Dolo 500 Tablet" rows (10 and 15 tablets) are a duplicate the list should merge. |
| Alice sorts first, Anglopar labelled "Lowest listed price" | Confirmed | Alice (₹0.33) is listed first, with its "unusually low price" warning; the headline uses Anglopar (₹0.48) and labels it "Lowest listed price", which is untrue as worded. |
| Saved list drops the warning | Confirmed | My list doesn't show the "unusually low price" warning for a saved product. |
| Saridon not flagged | **Needs a reviewer**; not changed | Saridon (paracetamol + propyphenazone + caffeine) is not in our banned list. The Supreme Court exempted it from the 2018 ban. Whether any later notification restricts it is a regulatory question; per the standing rule, no change without a documented decision. |
| Word order ("650 dolo") | Confirmed | "650 dolo" goes to "not in our list"; "dolo 650" finds it. |
| Hindi Stores/Check partly English | Partly | Only the example composition on Check ("Paracetamol 500 mg") stayed English, which is deliberate (strips print English). Medicine and Kendra names are English, as in the data. |
| Kendra distance and phone | Accepted | The source has neither; the page says so (round 3, batch 1). |
| Duplicates not merged | Confirmed | For example "Bdid 500mg Tablet SR" twice in Glycomet's list, "Dolo 500 Tablet" twice (different packs). |
| Sticky header bleed | Partly | Batch 3 made it 97% opaque; text can still be faintly seen. Make it fully opaque. |
| og:image crop | Confirmed | The preview image is the square app icon, which link previews crop. A 1200×630 image is needed. |

## Data layer (not code)

Brand prices are from Nov 2022; more than 20× price spreads and duplicate names are in the source data. These are limits of the open dataset. Spreads can be flagged; they can't be fixed without a newer source.

## Proposed fix order

**Batch 4A: safety and honesty** (2, 5, 6, the Alice label, the saved-list warning)
1. **Release labels.** Default, pending a pharmacist's decision: a modified-release product counts as "exactly the same" only when it has the same release label (SR with SR, XR with XR, and so on). Same ingredient and strength with a different release label goes to its own section, "Same ingredient and strength, different release type: ask your pharmacist", and never into the savings headline. The pharmacist question goes on the review sheet.
2. **Disclaimer next to the savings.** One line under every savings figure (product page, Check, My list): "Information only, not medical advice. Ask your pharmacist or doctor before switching."
3. **Privacy wording.** Say plainly that searches and PIN codes are in the page address and reach our host when a page is opened, reloaded or shared. Optionally, stop putting the PIN in the address at all.
4. **Outlier wording.** The headline product is labelled "Cheapest without a price warning", not "Lowest listed price". The warning also shows in My list.

**Batch 4B: finding medicines** (1, 3, 4, word order, duplicates)
1. **Brands under each generic** in ingredient searches: the 3 cheapest brands with exactly that composition, then "See all 512".
2. **Composition and maker on every brand card**, read from the data files the product pages already use, so the name files don't grow.
3. **Salt words optional** ("besilate", "potassium", "hydrochloride"), so the plain product isn't hidden.
4. **Combinations only:** say so ("No single-ingredient diclofenac potassium 50 mg in the official list; these combinations contain it").
5. **Oral liquids:** "syrup" also finds suspensions and drops; a typed form ranks matching brands first ("calpol syrup" → suspensions).
6. **Word order:** "650 dolo" finds Dolo 650.
7. **Duplicates:** same name, different packs, shown once with the packs listed.

**Batch 4C: polish** (header fully opaque, a 1200×630 preview image).

**Needs a reviewer, not code:** the release-label question (pharmacist) and Saridon's status (regulatory).
