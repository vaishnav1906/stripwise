# Price sources investigation (Round 2, stage 3)

Prepared 13 Dec 2026. This is research only. Nothing here has been integrated into StripWise.

StripWise currently shows three kinds of price:

- (a) Jan Aushadhi / PMBI MRPs from the official product list (`asOf` 2026-12-09 in `public/data/manifest.json`).
- (b) About 170,000 brand prices from the 2022 Kaggle "A-Z Medicine Dataset of India". The field is `price(₹)`, it is not defined as MRP or selling price, and the app labels it "historical, unverified".
- (c) 23 hand-checked prices.

"Confirmed" below means I read it on an official government page or in an official file myself. Anything else is marked **(unverified)**.

## Summary

1. **NPPA ceiling prices for scheduled (NLEM 2022) formulations are published as Gazette orders, not as one maintained list.** The latest annual WPI revision is **S.O. 1575(E) dated 25 March 2026**, Gazette of India Extraordinary No. 1510. It covers 767 NLEM 2022 formulations, is effective **1 April 2026**, and applies **WPI @ 0.64956%** (2025 over 2024). Confirmed from the downloaded PDF. Companion orders of the same date cover 138 NLEM 2015 formulations, 6 NLEM 2011 formulations, IV fluids, meropenem, piperacillin-tazobactam and coronary stents. Ceilings are **per dosage unit** (1 tablet, 1 ml, 1 vial…) and **exclude GST**. The pack ceiling is the unit ceiling times the pack quantity (DPCO para 11), except where NPPA notifies a pack-wise ceiling.
2. **A ceiling price is a legal maximum. It is not the MRP of any brand.** Manufacturers must sell at or below it (plus GST actually payable). It can therefore only flag a StripWise brand price that is **above** the ceiling for a scheduled formulation, and only as "check". It cannot confirm that any displayed price is current or correct. Many common products are not scheduled at all. For example, no row for **pantoprazole 40 mg tablet** exists in S.O. 1575(E); only Pantoprazole Injection 40 mg is there.
3. **NPPA has recently published a brand-, pack- and company-wise list of MRPs**, but only for **non-scheduled anti-cancer drugs**. It is the "Revised MRP of Non-Scheduled Anti-Cancer Drugs – effective from 09/11/2026" series under the Trade Margin Rationalisation (TMR-2026). The 18 Nov 2026 edition has 1,566 rows (company, drug, strength and form, brand, pack size, old MRP, revised MRP), "based on data received from companies". As far as I found, this is the only official public source of current brand MRPs, and it covers anti-cancer drugs only.
4. **NPPA "retail prices" of new drugs (DPCO paras 5/15)** are notified per unit, GST-exclusive, for a **named manufacturer/marketer** (sometimes with a brand name), e.g. S.O. 5998(E), 2 Nov 2026, 34 new drugs. They are company-specific ceilings for a "new drug" as DPCO defines it, not market MRPs.
5. **Independence.** The NPPA ceiling is computed from market sales data, i.e. average price to retailer of brands with ≥1% market share, plus 16% margin, and DPCO para 9 names IMS Health as the initial data source. The anti-cancer MRP list is company-reported. The Jan Aushadhi list is the same source StripWise already uses. None of these shares upstream data with the Kaggle catalogue as far as can be confirmed, but the Kaggle dataset's own provenance is **unverified**.

## Source table

| Source organisation | Publication date | Effective date | Medicine/composition coverage | Strength | Dosage form | Pack-size applicability | Price type | Can it legitimately support the price StripWise displays? | Independent of StripWise's existing sources? | URL |
|---|---|---|---|---|---|---|---|---|---|---|
| NPPA, Gazette Order S.O. 1575(E), annual WPI revision, NLEM 2022 | 25 Mar 2026 (Gazette); listed on NPPA Circulars/Orders 27 Mar 2026 | 1 Apr 2026 | 767 scheduled formulations under NLEM 2022 (generic name only, no brands) | Yes, per row | Yes, per row | Per unit (1 tablet/capsule/ml/vial/gm); pack ceiling = unit x quantity (para 11). Where a pack-wise ceiling is notified, other pack sizes need NPPA approval (note b) | **Ceiling** (excl. GST) | Partly. It can flag a brand price per unit **above** the ceiling for the same scheduled formulation, strength and form as "check". It **cannot** verify that any MRP is current, and it says nothing about prices at or below the ceiling. GST must be allowed for before comparing. | Yes, for the Kaggle catalogue and PMBI list (different upstream: market sales data, see Independence) | https://nppa.gov.in/storage/uploads/tender/0fd8be342c35d5a46a13b281cadc5e4f.pdf (listed at https://nppa.gov.in/en/view_more?id=4) |
| NPPA, companion WPI orders, same date (NLEM 2015: 138 formulations; NLEM 2011: 6; IV fluids, Ringer lactate, meropenem, piperacillin-tazobactam, coronary stents) | 27 Mar 2026 (NPPA listing date) | 1 Apr 2026 per press reports **(unverified; these PDFs were not opened)** | As titled | Per row (unverified) | Per row (unverified) | Some are pack-specific (e.g. piperacillin-tazobactam "per bag" per press reports, unverified) | Ceiling | Same as above, for those formulations | Yes | Listed at https://nppa.gov.in/en/view_more?id=4 (entries dated 27-Mar-2026) |
| NPPA, IPDMS "Ceiling Prices" dashboard (linked from "Compendium of Prices 2026") | Not stated | Not stated | NLEM 2011/2015/2022 selector, "All Drugs Ceiling Prices", "Special Feature Schedule Drugs" | Not seen | Not seen | Not seen | Ceiling | Same as the Gazette orders, if its contents match them **(unverified)**. Offers Download PDF/CSV, but the session needed re-login and nothing was downloaded. | Yes | https://nppaipdms.gov.in/HISUtilities/dashboard/dashBoardACTION.cnt?groupId=ODM=&dashboardFor=TlBQQQ==&hospitalCode=998&seatId=10001&isGlobal=1&isPreview=0 |
| NPPA, older consolidated ceiling lists ("as on 30.09.2020"; Compendium "updated till 10.08.2022") | 2020 / 2022 | Superseded | NLEM 2015-era lists | Yes | Yes | Per unit | Ceiling (historical) | No. They are out of date and superseded by later orders. Useful only as history. | Yes | https://nppa.gov.in/en/dpco2013 ; https://nppa.gov.in/en/compendiumofprice |
| NPPA, retail price fixation of new drugs (DPCO paras 5, 11, 15), e.g. S.O. 5998(E), 34 new drugs | 2 Nov 2026 (Gazette No. 5766); NPPA listing 3 Nov 2026 | From notification (para 24 price list to be issued "from date of notification") | Specific combinations/strengths ("new drug" per para 2(1)(u)), named formulation/brand | Yes | Yes | Per unit; pack price = unit x quantity (note d) | **Retail price of new drug** (excl. GST), for the named manufacturer & marketing company. Others launching the same new drug within 12 months may use it as their maximum (note b). | Partly. It can flag the named company's product priced per unit above the notified retail price as "check". It is not an MRP and not evidence of the current shelf price. | Yes | https://nppa.gov.in/storage/uploads/tender/retail-04-11-2026.pdf |
| NPPA, "Revised MRP of Non-Scheduled Anti-Cancer Drugs – effective from 09/11/2026" (TMR-2026, 30% trade-margin cap on 137 non-scheduled anti-cancer medicines) | Several editions 27 Oct to 18 Nov 2026; latest seen 18 Nov 2026 ("data received from companies till 18/11/2026") | 9 Nov 2026 | Anti-cancer medicines only; 1,566 rows in the 18 Nov edition | Yes | Yes | **Pack-specific** (pack size column) | **MRP** (company-reported revised MRP, plus old MRP) | Yes, for anti-cancer brands in the list. It can support a displayed MRP for that exact company, brand, strength and pack as "MRP reported by the manufacturer to NPPA, effective 9 Nov 2026". It does not cover other therapeutic areas. | Yes | https://nppa.gov.in/storage/uploads/tender/revised-mrp-information-18-11-2026.pdf ; FAQ: https://nppa.gov.in/storage/uploads/tender/faq-on-tmr-06-11-2026.pdf |
| NPPA, monitoring of non-scheduled formulations (DPCO para 20: MRP increase capped at 10% in any 12 months) | n/a | n/a | All non-scheduled formulations | n/a | n/a | n/a | No public dataset found | No. I found no public formulation-level MRP dataset. Aggregate case counts appear in PIB and Parliament answers (e.g. 307 para-20 violations as of 6 Mar 2025, per press reporting, **unverified**). | n/a | DPCO text: https://pharma-dept.gov.in/sites/default/files/DPCO2013_0.pdf |
| NPPA, Pharma Sahi Daam (app/portal) | Not stated (NPPA site "Last Updated On: 11 Dec 2026") | Not stated | NPPA page says it covers "both scheduled and non-scheduled medicines". Brand names, composition, ceiling price and MRP per PIB/press **(unverified; the PIB page returned 403)** | Not confirmed | Not confirmed | Not confirmed | Ceiling + MRP (as reported, unverified) | Unknown. No download or bulk export was found, and the Terms & Conditions text was not readable. Do not scrape or bulk-extract without written permission. Possibly usable for manual spot-checks of individual brands. | Probably independent (IPDMS company filings, unverified) | https://nppa.gov.in/en/pharma_sahi_daam |
| PMBI, Jan Aushadhi product MRP list | StripWise copy dated 9 Dec 2026; the page is script-rendered and its date could not be read | Not stated | About 1,991 PMBI generics (StripWise count) | Yes | Yes | Pack-specific | MRP of PMBI generics | Already used for (a). It cannot validate itself. | **No.** This is the same source StripWise already uses. | https://janaushadhi.gov.in/product-portfolio/product-mrp-list |
| Kaggle "A-Z Medicine Dataset of India" (Shudhanshu Singh, CC BY-SA 4.0) | Nov 2022 (manifest) | Unknown | About 170,544 brands | Yes | Yes | Pack-specific (pack text) | **Historical**; `price(₹)` undefined | No. It is what needs checking. Its upstream (believed to be an online pharmacy listing) is **unverified**: the Kaggle page did not render. | n/a (existing source) | https://www.kaggle.com/datasets/shudhanshusingh/az-medicine-dataset-of-india |
| Printed MRP on the pack (Legal Metrology / DPCO para 24 price lists) | Per batch | Per batch | Any product in hand | Yes | Yes | Exact pack | **MRP, observed on pack** | Yes, for that pack and batch only. This is the strongest evidence of an MRP. It must carry the photo/date and batch, and it does not prove the price of other batches. DPCO para 24(4) also requires retailers to display manufacturers' price lists. | Yes | DPCO 2013 para 24 (link above) |
| Online pharmacies (Tata 1mg, PharmEasy, Apollo, etc.) | Live | Live | Broad | Yes | Yes | Pack-specific | **Selling price** set by the retailer (an MRP may be shown alongside, unverified per site) | No, not as MRP evidence. Scraping may breach their terms; StripWise's live scraper is off pending permission. Not investigated further and not scraped. | No, if the Kaggle data was scraped from one of them (unverified). Earlier QA ground truth used "two third-party pharmacy scrapes" (docs/QA-report.md). | n/a |
| CDSCO / state drug controllers | n/a | n/a | n/a | n/a | n/a | n/a | No price data found | No. CDSCO regulates approval and quality, not price. State drug controllers receive Form-V price lists (DPCO para 24) but I found no public dataset **(unverified)**. | n/a | https://cdsco.gov.in (not searched in depth) |

## Example ceiling rows (S.O. 1575(E), effective 1 April 2026)

Source file: https://nppa.gov.in/storage/uploads/tender/0fd8be342c35d5a46a13b281cadc5e4f.pdf. Downloaded 13 Dec 2026 to the scratchpad (`nppa/nlem2022_wpi_2026.pdf`, 828,785 bytes, SHA-256 `8c974127f5518cf2a31eb1a7ea69fefa4fbb161ea3a58823e9a5d2587bf7897c`). I extracted the text two ways (raw content order and table layout) and the values below agree in both. A naive "layout" extraction **misaligned** the price column, so any future import must check this file layout carefully.

Every row: **Order S.O. 1575(E) dated 25.03.2026, ceiling w.e.f. 01.04.2026, excluding GST, per unit.** "Superseded order" is column 6(a)/(b) of the table.

| Sl. | Medicine | Dosage form & strength | Unit | Ceiling price (Rs, excl. GST) | Superseded order |
|---|---|---|---|---|---|
| 569 | Paracetamol | Tablet 650 mg | 1 Tablet | 2.05 | 1489(E), 27-03-2025 |
| 573 | Paracetamol | Tablet 500 mg | 1 Tablet | 0.93 | 1489(E), 27-03-2025 |
| 705 | Telmisartan | Tablet 40 mg | 1 Tablet | 6.92 | 1489(E), 27-03-2025 |
| 489 | Metformin | Tablet 500 mg | 1 Tablet | 2.07 | 1489(E), 27-03-2025 |
| 490 | Metformin | Modified release Tablet 1000 mg | 1 Tablet | 4.15 | 1489(E), 27-03-2025 |
| 75 | Atorvastatin | Tablet 10 mg | 1 Tablet | 5.09 | 1489(E), 27-03-2025 |
| 39 | Amlodipine | Tablet 5 mg | 1 Tablet | 2.56 | 1489(E), 27-03-2025 |
| 568 | Pantoprazole | Injection 40 mg | 1 Vial | 51.66 | 1489(E), 27-03-2025 |
| 548 | Omeprazole | Capsule 20 mg | 1 Capsule | 2.94 | 1489(E), 27-03-2025 |

- **Pantoprazole 40 mg tablet has no row** in this order. Only the injection is present. So no ceiling-based check is possible for pantoprazole tablets.
- Worked meaning, for illustration only: a 15-tablet strip of paracetamol 650 mg has a pack ceiling of 15 x 2.05 = Rs 30.75 plus GST actually payable. A brand at or below that is compliant. That is not its MRP and not what a buyer will pay.
- Other notes in the order:
  - (a) The ceilings include the 0.64956% WPI rise.
  - (d) Manufacturers selling above the ceiling (plus GST) must cut prices.
  - (e) Manufacturers below the ceiling may raise MRP by the WPI under para 16(2).
  - (f) GST may be added only if it is paid or payable.
  - (q) The order supersedes earlier price orders for these formulations.
- Of the 767 rows, 747 cite 1489(E) of 27-03-2025 as the superseded order. The rest cite 2026(E), 2027(E), 3562(E) or 5018(E) of 2025 (count from the text extraction).

## How each kind of price must be labelled and kept separate

Each value is stored in its own field with its own source, date and type, and the types are never merged, averaged or used to fill each other in.

| Kind | What it is | Label (suggested) | Must carry | Must never be shown as |
|---|---|---|---|---|
| Historical catalogue | Kaggle 2022 `price(₹)` | "Historical price (2022 dataset, unverified, may not be MRP)" | Dataset name, Nov 2022, licence | Current price or MRP |
| Ceiling (NPPA) | Legal maximum per unit for a scheduled formulation (generic, not brand) | "Government ceiling price: maximum allowed per tablet, excl. GST. Not the price of this brand." | S.O. number, Gazette date, effective date, unit, "excl. GST" | A brand's MRP, a market price, or "the price" of anything. Only a comparison that produces "check" |
| Retail price of new drug (NPPA) | Company-specific maximum per unit | "NPPA-notified maximum retail price for [company]'s product, per unit, excl. GST" | S.O. number, date, company | Price of other companies' products (except note b) |
| MRP reported to NPPA (anti-cancer TMR list) | Company-reported revised MRP per pack | "MRP reported by manufacturer to NPPA, effective 9 Nov 2026" | List edition date, pack size, company | Selling price; MRP for other packs |
| Manually verified | The 23 hand-checked prices | "Checked by StripWise on [date] from [source]" | Checker, date, source type | Applying to other packs or brands |
| Observed on pack | MRP printed on a photographed pack | "MRP printed on pack, seen [date], batch [x]" | Photo reference, date, batch | Current for other batches |
| Current retail (selling) price | Price a retailer charges | "Price at [retailer] on [date/time]" | Retailer, timestamp | MRP |
| PMBI MRP | Jan Aushadhi official MRP | "Jan Aushadhi MRP (PMBI list, [date])" | List date | Brand MRP |

Rules:

- A ceiling check can only produce **"check"** (brand per-unit price > ceiling + GST allowance, same formulation, strength and form). It never produces "verified".
- Comparisons must be per unit, after confirming the unit matches (tablet vs ml vs gm).
- No check is possible for non-scheduled formulations or for strengths and forms that are not listed.

## Still unknown or unverified

- Pharma Sahi Daam:
  - exact data fields (whether it shows brand MRPs)
  - whether its data can be exported
  - its Terms & Conditions (not readable; PIB release returned HTTP 403)
- The IPDMS ceiling dashboard: fields, its date, and whether its CSV matches the Gazette orders. Not opened (needed re-login).
- The companion 27 Mar 2026 orders (NLEM 2015, NLEM 2011, IV fluids, stents, etc.): their S.O. numbers and contents were not opened. A press-reported "S.O. 1581(E)" (TeamLease) may be one of them. Unverified.
- S.O. 3516(E) dated 30 June 2026 is cited in the new-drug order. Its subject was not checked.
- Whether NLEM 2022 lists pantoprazole oral forms at all. Only the absence of a row in S.O. 1575(E) is confirmed.
- The data source NPPA uses in practice for market-based data. DPCO para 9 names IMS Health initially. A Department of Pharmaceuticals speaking order reportedly cites "pharmatrac" data (search summary, document not read).
- Kaggle dataset provenance: whether it was scraped from 1mg or similar, the collection date, and whether `price(₹)` is MRP. The Kaggle page did not render.
- Jan Aushadhi list: the publication/update date on the live page. The page is script-rendered.
- Public formulation-level data on para-20 (10% cap) monitoring: none found. Case counts are from press and Parliament answers, unverified.
- Whether online pharmacies' displayed "MRP" fields match printed MRPs. Not investigated, by design.
- DPCO text used is the original 15 May 2013 version from pharma-dept.gov.in. Later amendments (e.g. local taxes replaced by GST wording) were not reviewed.

## Files touched

- This file only.
- Downloaded: the S.O. 1575(E) PDF, into the scratchpad `nppa/` directory, as approved.
- WebFetch also cached four official PDFs in the session tool-results folder while I read them: the new-drug retail price order, the TMR FAQ, the 18 Nov 2026 anti-cancer MRP list and the DPCO 2013 text. Their text was extracted to the scratchpad for reading.

## Spot check by the main session (13 Dec 2026)

The paracetamol rows were re-extracted from the downloaded PDF (SHA-256 recorded above) with `pdftotext -raw`:
"569 Paracetamol Tablet 650mg 1 Tablet 2.05 1489(E) 27-03-2025" and "573 Paracetamol Tablet 500mg 1 Tablet 0.93".
These match the example table. `pdftotext -layout` attaches 0.93 to the 650 mg row: **layout extraction misaligns
prices and must not be used for any import.** The last two columns of each row cite S.O. 1489(E) of 27-03-2025, the
earlier order whose ceiling this one revises.
