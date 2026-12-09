# Data in this folder

The files under `public/data/` (shards, name index, manifest) are built from two sources.

## Jan Aushadhi product and MRP list

Pharmaceuticals & Medical Devices Bureau of India (PMBI),
https://janaushadhi.gov.in/product-portfolio/product-mrp-list. Reproduced with credit to PMBI. StripWise is not
affiliated with or endorsed by PMBI. A request for written permission to reproduce the list has been drafted
(`docs/permission-request.md`).

## Jan Aushadhi Kendra directory (`kendras/`)

The "List of Kendra" published by PMBI on janaushadhi.gov.in (downloaded 9 December 2026), converted with
`scripts/kendras_from_pdf.py`. Store code, address, district, state and PIN code only: the list's "Name" column
(often a private individual operating the Kendra) is deliberately not copied. 21,963 Kendras; 24 rows whose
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

Information only, not medical advice.
