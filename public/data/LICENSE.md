# Data in this folder

The files under `public/data/` (shards, name index, manifest) are built from two sources.

## Jan Aushadhi product and MRP list

Pharmaceuticals & Medical Devices Bureau of India (PMBI),
https://janaushadhi.gov.in/product-portfolio/product-mrp-list. Reproduced with credit to PMBI. StripWise is not
affiliated with or endorsed by PMBI. A request for written permission to reproduce the list has been drafted
(`docs/permission-request.md`).

## Jan Aushadhi Kendra directory (`kendras/`)

The "List of Kendra" published by PMBI on janaushadhi.gov.in (downloaded 9 December 2026), converted with
`scripts/kendras_from_pdf.py`. Store code, operator (the list's "Name" column: the person or institution running the Kendra, as published),
address, district, state and PIN code. 21,963 Kendras; 24 rows whose
columns could not be split with confidence are listed in `build-reports/kendra-pdf-rejects.txt`. Credited to PMBI
under the same terms as the medicine list above.

## A-Z Medicine Dataset of India

By Shudhanshu Singh, https://www.kaggle.com/datasets/shudhanshusingh/az-medicine-dataset-of-india,
licensed under Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0),
https://creativecommons.org/licenses/by-sa/4.0/. Prices are the listed MRPs as recorded in November 2022.

**Changes made by StripWise:** each composition, pack size and price was parsed; discontinued products and rows that
could not be read with confidence were removed (see the quarantine reasons in `build-reports/ingestion-summary.json`);
generic-chain products were labelled; and products were regrouped by exact composition (ingredients, strengths,
form and release type).

**Licence of this derived data:** because the source is CC BY-SA 4.0, the branded-product data in these files is
shared under the same licence, CC BY-SA 4.0, with the attribution above. (The StripWise source code is MIT; this
folder's data is not.)

## StripWise hand-checked brands

`data/curated/everyday-brands.csv` in the source repository: 23 popular brands that the community dataset lacks or that the
import holds back as unconfirmed combinations (Combiflam, Disprin, Saridon, Digene, Gelusil and others). Each row was
checked in December 2026. The composition comes from the manufacturer's own label or leaflet where one was available,
otherwise from two independent pharmacy listings that agree on every ingredient and strength. The MRP is as listed then.
Every row records its sources. Brands whose sources disagreed (for example Hifenac-P, Cheston Cold, Shelcal) were left
out until a current label can be checked. These products are labelled "Listed MRP (as of Dec 2026, hand-checked)".

## Prescription schedules ("Can I buy it myself?")

`data/curated/drug-schedules.json` in the source repository: Schedules G, H, H1 and X of the Drugs Rules, 1945, from
CDSCO's consolidated text
(https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2022/drug_rules/Drugs%20Rules,%201945.pdf), with later
amendments: Acitretin added to H (G.S.R. 357(E), 2022); Oseltamivir and Zanamivir (G.S.R. 95(E), 2024) and Pregabalin
(G.S.R. 377(E), 2026) added to H1. Hydroxychloroquine is treated as H1 under the Section 26B order G.S.R. 219(E), 2020.
Notified changes not yet in force, and drafts, are not applied. Each entry records its source.

India has no official list of non-prescription medicines. A medicine not named on a schedule is shown as "check the
label", never as "no prescription needed". The red Schedule box or the Rx sign on the strip is what counts. The lists
should be checked against CDSCO's latest consolidated text, which could not be fetched automatically.

Information only, not medical advice.
