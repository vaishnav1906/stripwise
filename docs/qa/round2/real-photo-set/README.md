# Real-photo OCR validation set: collection and labelling workflow

**Status: no photos collected.** Until this set exists and has been tested, StripWise reports **no real-world
photo-reading accuracy**. The 27 images used so far are synthetic mock-ups plus one real photo; they are a development
set only and are never counted here. Generated or edited images are **not** allowed in this set.

## 1. What to collect (minimum 100, target 500)

Real medicine strips or boxes, photographed with a phone the way a person would in a pharmacy or at home. One strip
per photo. A strip may be photographed twice (front and back) as two images, but no more than 3 images of one pack.

| Quota (of 100) | What | Why |
|---|---|---|
| 40 | Common everyday brands (paracetamol, pantoprazole, telmisartan, metformin, atorvastatin, amlodipine, cetirizine, azithromycin, montelukast, thyroxine…) | what most people will scan |
| 15 | **Look-alike pairs**: the plain brand and its combination or variant, both photographed (Pan 40 / Pan-D; Telma 40 / Telma-H / Telma-AM; Storvas 10 / Storvas-CV; Glycomet 500 / Glycomet-GP / Glycomet SR; Montair 10 / Montair-LC; Zerodol / Zerodol-P / Zerodol-SP; Augmentin 625 / Augmentin Duo; Dolo 650 / Dolo 500) | the most dangerous error is naming the plain brand for a combination |
| 10 | Shared brand names with different medicines (e.g. "Rin", "Oxin", "Edicef" if found) | tests the shared-name warning |
| 10 | Jan Aushadhi (PMBJP) strips | generics with no brand word |
| 10 | Modified release (SR, ER, XL, CR, DR, MR) | release must be read |
| 10 | Liquids, creams, drops, injections (bottle labels, tubes, cartons) | non-strip forms |
| 5 | Hindi or regional-language packaging | packaging language |

Across all photos, include deliberately **difficult conditions**: about 20% dim light, 10% flash glare, 15% rotated
(90°, 180° or tilted), 10% curved or crumpled foil, 10% partly cut off, 5% far away. Record the conditions; do not
fake them by editing.

**Privacy:** photograph the pack only. No faces, hands with rings or ID, prescriptions, bills with names, or patient
labels. Remove location data (most phones: turn off "location tags" in the camera, or strip EXIF before upload).

## 2. Labelling (independent of StripWise)

Each photo is labelled from the **physical pack in hand**, not from the photo and never from StripWise's output.

1. Fill `labels-template.csv` (one row per image; delete the example row). Field guide:
   - `image_id`: RP-0001 onward; `file_name` the same.
   - `brand_as_printed`, `active_ingredients` (every ingredient, " + " between them), `strength_per_unit` (in the same
     order), `dosage_form`, `release_type_printed` ("none printed" if none), `manufacturer` (marketed by / manufactured
     by as printed), `pack_size_printed`, `mrp_printed_inr` and the batch or month near it.
   - `packaging_language`: English / Hindi / bilingual / other.
   - `image_quality`: good / fair / poor; `lighting`: daylight / indoor / dim / flash glare; `rotation_degrees`:
     0 / 90 / 180 / 270 / tilted; `distance`; `background`.
   - `difficulty_tags`: e.g. curved-foil; cut-off; small-text; stylised-brand; lookalike.
   - `lookalike_of`: the other brand in its look-alike pair, if any.
2. **Two labellers.** Labeller 1 is the collector. Labeller 2 must be someone who did not build StripWise (a
   pharmacist or pharmacy student is ideal) and labels from the pack without seeing labeller 1's row.
3. `labels_agree` = Y only if every identity field matches. Disagreements are settled by a third person
   (`adjudicated_by`) looking at the pack.
4. `independent_verification_status`: *unverified* (one labeller), *verified* (two agree), *adjudicated*.
   Only verified or adjudicated rows are scored.

## 3. Freezing and splitting (before any testing)

1. When collection ends, compute a SHA-256 of every image and of the labels file, and commit the manifest.
2. Randomly assign 30% to `dev` and 70% to `blind` (fixed seed, recorded). Changes to the app may be developed against
   `dev` only. `blind` is run once per release candidate; if a fix is made after looking at blind failures, the blind
   result is reported as **exposed** and a new blind set is needed for the next claim.

## 4. Scoring (each measure separately, with 95% Wilson intervals and the actual n)

Run every blind image through the real photo page (upload → result), on the build under test, and record what the
app shows. Measures:

| Measure | Correct when |
|---|---|
| Brand | the brand the app offers equals `brand_as_printed` (pack variants count) |
| Composition | every ingredient read equals `active_ingredients` (no extra, none missing) |
| Strength | every strength equals `strength_per_unit` |
| Dosage form | equals `dosage_form` (and release type when printed) |
| Exact identification | brand **and** composition **and** strength **and** form all correct |
| False identification (critical) | the app offers a brand, or a "same medicine" comparison, for a different medicine. **Target 0.** Every one is investigated |
| Confirmation success | the right medicine was reached after the person's confirmation step |
| Honest uncertainty | when the app can't read it, it says so (unclear-photo state) instead of guessing |

Report by condition (lighting, rotation, language, look-alike) as well as overall, with the n for each cell. Small
cells are reported as counts only, without percentages.

## 5. Second use: an independent current price check

Each photo's printed MRP and batch month is an independent, dated price observation for that pack. These are recorded
as "observed MRP (month)", kept separate from historical catalogue prices and from ceiling prices, and never presented
as a guaranteed shop price.

## 6. Confirmation (Stage 3 regulatory review, 13 Dec 2026)

- **Workflow:** sections 1–4 above, unchanged. Collection has **not** started; no real photo exists in the repo.
- **Labelling template:** `labels-template.csv`, **32 fields** (checked), including every field requested: image ID,
  brand, active ingredients, strength, dosage form, manufacturer, packaging language, image quality, lighting,
  rotation and independent verification status, plus look-alike, difficulty, MRP and split fields.
- **Blind split preserved by tooling:** `docs/qa/scripts/real-photo-freeze.py` freezes the set once (SHA-256 of
  every image and the labels, recorded seed, 30% dev / 70% blind) and refuses to re-split a frozen set, to freeze
  fewer than 100 verified photos, to include unverified labels, or to include images without camera EXIF (a guard
  against generated or edited images; a human must check any override).
- **Synthetic images are never real-world evidence.** The 27 synthetic images and canvas-drawn strips used in
  Stage 3 stay labelled "development, synthetic" in every report and are never mixed into this set.
