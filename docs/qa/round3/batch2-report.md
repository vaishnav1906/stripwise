# QA round 3, batch 2: search relevance

Date: 23 December 2026. Branch `batch2-search`, cut from `main` at `40e306a`. Not merged or deployed.

This answers H1, H2, M9 and part of M5 in `qa-report-triage.md`.
- **Product data unchanged:** shards digest `0bec690c`, 173,434 products.
- **New data file:** `generic-brands.json` (15 KB), the number of brands for each official generic.

## What changed

**Official generics (ingredient searches), `src/lib/search.ts`**
- **Order.** Results now come in this order:
  1. products whose official name states the ingredient typed;
  2. among those, the medicine asked for before combinations that contain it;
  3. then tablets and capsules before liquids, before skin products, with injections last. A form typed in the query ("pantoprazole injection") overrides this.
- **Pantoprazole.** "pantoprazole" now starts with the 40 mg and 20 mg gastro-resistant tablets; it started with the injection before (the acidity page's link leads here).
- **No lookalike ingredients.** When some results name the typed ingredient exactly, results that only resemble it are dropped: "pantoprazole" no longer lists **lansoprazole**, a different medicine (H1).
- **Release abbreviations.** SR, ER, XR, CR, PR, XL, DR, EC, DT, MD and ODT now select the release type instead of having to appear as words. "metformin 500 sr" finds Metformin Hydrochloride **Prolonged release** Tablets IP 500 mg, which it missed before.
- **Vitamin B12.** "vit b12", "vitamin b12" or "b12" searches both forms, methylcobalamin first. Before, it searched only cyanocobalamin and never found the plain Methylcobalamin Tablet 1500mcg.
- **Loose matches labelled.** A search matched only through a typo now says "Showing medicines for “paracetamol”." (H2).
- **Brand counts.** Each generic card shows how many brands have exactly its composition: "512 brands with exactly this composition" for Paracetamol 650. The brands themselves are one tap away on the generic's page (H1).

**Brand names, `src/pages/Search.tsx` and `src/components/SearchBox.tsx`**
- **Order.** Brands come tablets first, then by strength: "dolo" gives Dolo 500, 650, 1000mg tablets, then the suspensions, the infusion last. Before, the order was alphabetical, with Dolo 1000mg Infusion first.
- **Suggestions as you type.** Names that are exactly the word typed come first: Dolo 500, Dolo 650… before Dolocam (H2).
- **"Did you mean…?" split (H2, M9).** It now holds only real lookalikes, names a slip away. Names that merely start with the word typed ("Dolokind" for "dolo") go in their own counted section: "Other names that start with “dolo” (32)". The first 10 are shown, then "Show all 32". Before, all 32 sat unlabelled and uncounted under "Did you mean".

## Not done

- **Composition and maker on brand cards (M5):** the brand name files don't carry them. Adding them would roughly double those files, so it is left for a decision.
- **Misread official entries:** "Haematinic Syrup…" and the clarithromycin combipack are still read as one ingredient. That is a parser fix for the data stage.

## Translations

The three new strings in Hindi and Marathi (`search.startsWith`, `search.showingFor`, `search.brandCount`) are in the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**.

## Tests

| Suite | Production (`172a6b5`) | Batch 2 |
|---|---|---|
| Unit tests | 416 | **425**: 9 new in `tests/qa-round3-batch2.test.ts` |
| P0 banned variations; Stage 2 | as validated | identical |
| Search safety (typos 59/60, Hindi 20/20, Marathi 20/20) | as validated | identical |
| Search 150-set | as validated | identical |
| Browser suite | 488/488 | 488/488 |
| Live-lookup safety | 4/4 | 4/4 |
| Search race | 16/16 | 16/16 |
| Offline | 18/18 | 18/18 |
| Journeys | 99/100 (D2-03) | 99/100 (D2-03, unchanged) |

**A regression caught on the way.** The first full run dropped the 150-search abbreviation line from 40/40 to 39/40: "vit b12" led with an iron syrup. The cause was the old B12 mapping (cyanocobalamin only) together with the new tablets-first order. I fixed it by searching both forms of B12 (above), not by changing the test, and the final run is back to 40/40.

Evidence: `docs/qa/evidence/R3B2-*.txt`.

## Released (23 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `172a6b5` to `53b47bf`; data guard (digest `0bec690c`, 173,434 products) and 425 unit tests passed again before the push.
- Production deployment `dpl_Dw5RSqWW4wNb7ySjVjYRgxjviu3s`, READY, now serving stripwise-info.vercel.app. It serves bundle `index-BtoKu4YE.js` (the build tested on the preview), and `generic-brands.json` is byte-identical to the repository copy.
- Live checks against https://stripwise-info.vercel.app:

| Suite | Live |
|---|---|
| Browser suite | 488/488 |
| Live-lookup safety | 4/4 |
| Search race | 16/16 |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |
| Offline | 18/18 in 5 of 5 runs |

- Spot checks on the live site: "dolo" shows "Other names that start with “dolo” (32)"; "paracetmol" shows "Showing medicines for “paracetamol”."; "pantoprazole" lists no lansoprazole.
- Rollback targets: `dpl_BZBdzvrFhEf2eDJARysNWxNMVjkD` (`172a6b5`), then `dpl_knVWmzLehGcSBCAppU9WDp1rpe3F` (`ca26587`).

Evidence: `docs/qa/evidence/LIVE-R3B2-*.txt`.
