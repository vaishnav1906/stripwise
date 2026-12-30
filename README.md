# StripWise

Made by [Vaishnav](https://github.com/vaishnav1906).

**Same medicine. Smaller price.** Search the official Jan Aushadhi generics, or type the composition and price printed on your own strip, and see the official generic with the *exact same* composition and what you could save per tablet and per month.

> Information only, not medical advice. StripWise never tells anyone to change a medicine. It is an independent project and is not affiliated with or endorsed by PMBI, Jan Aushadhi, NPPA or any pharmacy.

Live: https://stripwise-info.vercel.app

<p align="center">
  <a href="docs/media/demo.mp4"><img src="docs/media/demo.gif" alt="StripWise in use" width="760"></a><br>
  <a href="docs/media/demo.mp4"><b>▶ Watch the full demo video</b></a>
</p>

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/media/02-suggest.webp" alt="Search"><br><sub><b>Search</b>: brands and generics together, as you type</sub></td>
    <td width="50%" valign="top"><img src="docs/media/03-compare.webp" alt="Compare"><br><sub><b>Compare</b>: the same composition, and what it could cost</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/media/04-same.webp" alt="Other brands"><br><sub><b>Other brands</b>: every exact match, cheapest first, with price warnings</sub></td>
    <td width="50%" valign="top"><img src="docs/media/06-check.webp" alt="Check my strip"><br><sub><b>Check my strip</b>: type what is printed on your own strip</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/media/05-hindi.webp" alt="In Hindi and Marathi"><br><sub><b>In Hindi and Marathi</b>: one tap in the header</sub></td>
    <td width="50%" valign="top"><img src="docs/media/01-home.webp" alt="Home"><br><sub><b>Home</b>: 1,73,429 products and 2,453 official generics</sub></td>
  </tr>
</table>

Prices in the pictures are listed MRPs from the dataset, not what a shop charges today.

## What it does

- **Search brands and generics together**, with suggestions as you type (173,000+ brands and the official generics), showing pack size and form.
- **Three-tier comparison** for any product: (1) the brand itself, its listed MRP and search links to Wellness Forever, PharmEasy, Tata 1mg, Apollo Pharmacy and Netmeds; (2) every other brand with exactly the same composition, cheapest per unit first, with an "Established pharma only" filter; (3) the Jan Aushadhi equivalent (with drug code) and generic chains (Zeelab, DavaIndia). No store price is ever invented; no saving is ever computed across different units; NTI and modified-release medicines get a caution and no "best saving" badge.
- **Report price paid** (kept on the device only), shown back as a 30-day median.
- **Card for the pharmacist**: a 1080x1350 PNG made on the phone (English + Hindi note), to download or share on WhatsApp, also for a whole household list.
- **English, हिन्दी and मराठी** (switch in the header, remembered on the device). Medicine names, salts, strengths and drug codes stay in English, as on strips and bills. Hindi and Marathi clinical wording is listed under `_reviewNeeded` in `src/locales/*.json` for review by a native-speaking pharmacist.
- **Listen / सुनें / ऐका**: a spoken summary with the device's own voices (Web Speech API), with a Hindi voice for Marathi or English when a voice isn't installed. For NTI and modified-release medicines it reads the doctor caution and never a saving.
- **Photo reading tuned for foil**: a live camera viewfinder, then on-device crop, greyscale, glare-clipping contrast stretch and adaptive threshold before the text reader, with an "Enhanced contrast / Original crop" switch. Images never leave the device.
- **Nearby stores** (`/stores`): GPS (only on a tap) or a PIN code. Jan Aushadhi Kendras from the official directory when it is supplied (`data/raw/kendra_locations.csv`, sharded by PIN prefix and map cell), pharmacies from OpenStreetMap (position rounded to ~1 km, cached 15 minutes, © OpenStreetMap contributors, ODbL), call and directions buttons, filters, and Google Maps links.
- **My medicines** household calculator: dose frequency, the option chosen per medicine, and monthly and yearly savings.
- **Search** the official Jan Aushadhi list (generic names, typo tolerant, synonyms such as "vit d3").
- **Check my strip**: enter the composition, form, pack size and price from your strip. Results are shareable links.
- **Exact matching only.** A medicine is called equivalent only when active ingredients, each strength, form and release type (ordinary, slow, gastro-resistant) all match. Same ingredient at a different strength is shown separately and labelled *not interchangeable*. "Probable" matches ask you to check each part.
- **Caution flags** for narrow-therapeutic-index drugs, slow or gastro-resistant release, injections, combinations and missing prices.
- **Not sure? Check it yourself**: one tap copies a ready-made question (medicine facts only) to paste into any AI, plus short Google search chips.
- **Look it up live (beta)** for brands not in the list: a headless Chromium on a Vercel Function reads one pharmacy page and returns composition and listed price. It obeys `robots.txt`, identifies as `StripWiseBot`, is rate limited, and stops at the first sign of a block, showing a "Sorry, I couldn't find it" screen with the other ways to check. It never tries to get around a block.
- **Photo**: take a picture of the strip and the composition, pack size and price are read **on your device** (Tesseract, served from this site; the image is never uploaded). You always confirm or correct what was read before anything is matched.
- **My medicines** (stored only in your browser), a monthly cost view, and a print sheet "Show my pharmacist".
- Coverage table, a front/back "how to read a strip" illustration, an About page, redirects for old addresses, and an installable web app.

## Data

| Source | What | Date | Licence |
| --- | --- | --- | --- |
| [Jan Aushadhi product and MRP list](https://janaushadhi.gov.in/product-portfolio/product-mrp-list), PMBI | official generics and prices | download date | PMBI terms (permission requested) |
| [A-Z Medicine Dataset of India](https://www.kaggle.com/datasets/shudhanshusingh/az-medicine-dataset-of-india), Shudhanshu Singh | brands, manufacturers, listed MRPs | Nov 2022 | CC BY-SA 4.0 |

Every row passes the same normaliser gate as the app. Rows it can't read with confidence are quarantined with a
reason and never offered as equivalents (`build-reports/ingestion-summary.json`). The catalogue has only two
composition columns, so a two-ingredient row is used only when the product name confirms it.

The result is published as small static files the app fetches on demand: `public/data/shards/*.json` (products
grouped by exact composition, ~1,300 files, median ~2 KB gzipped), `public/data/names/*.json` (brand search index)
and `public/data/manifest.json`. **The branded data in `public/data/` is CC BY-SA 4.0** (derived from the Kaggle
dataset; see `public/data/LICENSE.md`); the code is MIT. The raw CSVs stay out of git.

```bash
npm run data -- --as-of=YYYY-MM-DD --brands-as-of=2022-11
```

## Data and legal posture

Prices come from the Jan Aushadhi product and MRP list published by PMBI, with the source and "as of" date shown everywhere. PMBI's copyright terms ask for written permission before reproduction; a draft request is in [docs/permission-request.md](docs/permission-request.md). **Do not treat permission as granted until PMBI replies.** The pharmacy site used by the live lookup has not had its terms of service reviewed beyond `robots.txt`; the lookup can be switched off with `LOOKUP_DISABLED=1`.

No accounts, no tracking. The live lookup sends only the medicine name you typed.

## Run it

```bash
npm install
npm run data        # builds src/data/medicines.json from data/raw/janaushadhi.csv (sample data if absent)
npm run dev         # app on :5173
npx tsx scripts/dev-api.ts   # optional: live lookup on :3001 (needs a local Chrome)
npm test            # unit and API tests
python e2e/live.py https://your-deployment   # browser E2E (Playwright): crawl, redirects, flows, photo, live lookup
npm run build       # refuses sample data on Vercel/CI (scripts/guard-data.ts)
```

To use real prices, download the official CSV from the Jan Aushadhi "Product MRP list" page and save it as `data/raw/janaushadhi.csv`, then `npm run data -- --as-of=YYYY-MM-DD`.

## Environment toggles

| Variable | Effect |
| --- | --- |
| `ENABLE_LIVE_SCRAPER=true` | turns the live lookup ON (off by default; e.g. in `.env.local` for a local demo) |
| `LOOKUP_DISABLED=1` | forces the live lookup off |
| `LOOKUP_SOURCES` | comma list of sources (`medplus`, `apollo`); default `medplus` |

## Architecture

React 19 + Vite + TypeScript, MiniSearch for search, a structured normaliser (`src/lib/normalise.ts`) that parses salts, strengths, forms and release types, and a matcher (`src/lib/match.ts`). The live lookup is `api/lookup.ts` (puppeteer-core + `@sparticuz/chromium`) streaming newline-delimited JSON so the UI shows real progress.

## Limitations

The live lookup uses **MedPlus Mart** (its `robots.txt` allows search and product pages). Apollo Pharmacy is also built in, but its search page shows no products to a server-side visit, so it is off by default; 1mg, PharmEasy and Netmeds disallow their search pages for robots, so they are not used. **MedPlus's terms say content may not be reproduced without written authorization**: a written request for permission should be sent before relying on this feature publicly, and it can be turned off with `LOOKUP_DISABLED=1`. Photo reading is only as good as the photo and is always shown for confirmation.


Only the official Jan Aushadhi range is covered, not every medicine in India. Brand-to-composition data comes only from the live lookup or your strip. The "caution" list is illustrative, not complete.

## Roadmap

NPPA ceiling prices, more live sources, scheduled data refresh, packaging photos (needs rights clearance).

## License

MIT for the code. The medicine list belongs to PMBI; see above.
