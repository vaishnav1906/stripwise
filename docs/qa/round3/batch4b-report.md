# QA batch 4B: finding medicines

Date: 23 December 2026. Branch `batch4b-discovery`, cut from `main` at `a71682f` (Batch 4A with its release record). Not merged or deployed.

This answers items 1, 3 and 4 of the QA's verdict after round 3, plus "word order", "Dolo autocomplete" and "duplicates" from its medium list (`qa-verdict-triage.md`).
- **Product data unchanged:** shards digest `0bec690c`, 173,434 products. No new data files: brand compositions are read from the files the product pages already use, so the name files did not grow. One small file changed, `generic-brands.json` (the brand counts, see below).

## What changed

**Brands in ingredient searches (item 1)**
- Each official generic's card in the results now shows its three cheapest brands with exactly the same composition, each with its price per unit and a link to its page, then "see all 512 brands".
- The same rules apply as on the comparison page: never a price with a warning, only the same release label, and nothing for a composition under review.
- They load as the card comes on screen.
- **Brand counts corrected.** "N brands with exactly this composition" counted every release label for modified-release generics, against batch 4A's rule. 97 of 1,242 counts went down. A test now checks every generic's count against the comparison page.

**Composition and maker on every brand card (items 3 and 4, and M5 from round 3)**
- Brand cards in search now say what is in them and who makes them: "Paracetamol 650 mg · Micro Labs Ltd".
- These are read, as each card comes on screen, from the data file that holds the product, the same file its page uses. So no data file grew.
- Syrups and suspensions are shown per 5 ml, as their labels are ("Calpol 120mg Suspension": Paracetamol 120 mg/5 ml); drops stay per ml.

**Salt words (item 3)**
- **Bug fixed:** "amlodipine besilate 5" hid the plain Amlodipine Tablets IP 5mg, because the official name doesn't say "besilate".
- A salt word that doesn't change the medicine is now optional in search. The rule is the one the equivalence key already uses: hydrochloride and hydrates always; sodium, potassium, besilate and similar for amlodipine, pantoprazole, atorvastatin and the other "salt-insensitive" ingredients.
- Products whose name states the salt still rank first.
- A salt word that matters is still required: "diclofenac potassium 50" never shows diclofenac sodium.

**Combinations only (item 3)**
- When every official product with the ingredient typed also contains others, the results now say so: "No official generic has only “diclofenac potassium 50”: the ones below combine it with other ingredients." Before, they were shown silently.

**Syrups and children's medicines (item 4)**
- **Bug fixed:** "paracetamol syrup" found only one combination syrup.
- "Syrup", "suspension" and "liquid" now mean any medicine taken by mouth as a liquid: suspensions, solutions and oral drops too, never eye, ear or nose drops.
- "paracetamol syrup" now finds the paracetamol suspensions (120 mg, 125 mg/5 ml, 250 mg/5 ml) and drops, single-ingredient ones before combinations.
- A form typed with a brand name now selects that brand's products in that form. "calpol syrup" said "No exact match" and listed tablets first; it now answers with Calpol's two suspensions and its drops. The tablets are listed below, under "Other names that start with", and are not counted as matches.
- The full text typed is always tried first, so a form word that is part of a name ("Divagest 300mg Tablet SR") still finds that product.

**Word order (medium)**
- A strength typed before the name is moved after it. "650 dolo" went to "not in our list"; it now finds Dolo 650, in search and as you type. The same goes for "40 pan" and "500 mg paracetamol". "3 in 1" is left alone.

**Duplicates (medium)**
- One product listed for several packs is shown once, naming the others: "Dolo 500 Tablet · strip of 10 tablets · also strip of 15 tablets". The result counts are of the cards shown.
- Entries merge only when the data confirms the same composition **and** the same maker. A shared name proves nothing: 28 names in the data cover different compositions ("Bevacizab Injection" is both 100 mg and 400 mg), and 1,187 more are used by several makers. Those all stay separate, now told apart by the composition and maker on each card. When the data can't be read (offline), nothing merges.
- As you type, "dolo" now gives Dolo 500, Dolo 650, Dolo 1000mg, instead of Dolo 500 twice before 650.

## Found on the way: salt-less brand compositions (reviewer item G4)

The brand source often gives an ingredient without its salt ("Diclofenac (50mg)"). The group "diclofenac 50 mg tablet, immediate release" has 133 brands, which may mix diclofenac sodium and diclofenac potassium. These are not automatically interchangeable, and the source doesn't say which is which.
- Search no longer offers sodium for potassium.
- The comparison of that group is unchanged pending a pharmacist's answer: should groups like it be held back until labels are checked?

## Two mistakes caught before release

Both were in this batch's first version and never left this machine.
1. **Products lost by their full name.** The form word was removed before looking the name up, so "Divagest 300mg Tablet SR" found nothing. The regression suites caught it (journeys 97/100 instead of 99; exact-name identification 146/162 instead of 158). Fixed by trying the full text first; a test now checks over 3,000 real names.
2. **Merging by name alone** would have hidden one strength behind another (Bevacizab 400 mg behind 100 mg). Found by checking the assumption against the data. Fixed as described above, with tests on those products.

## Not done here

- Batch 4C (polish): header fully opaque, a proper link-preview image.
- Ranking brands by popularity: there is no sales data, so brands are ordered by form and strength.

## Translations

Four new strings in Hindi and Marathi are on the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**.

## Tests

All runs used the final build (`index-BN17zMzB.js`) under the site's security policy.

| Suite | Production (`a71682f`) | Batch 4B |
|---|---|---|
| Unit tests | 458 | **479**: 21 new in `tests/qa-batch4b.test.ts` |
| P0 banned variations; Stage 2 | as validated | identical |
| Search safety (typos 59/60, Hindi 20/20, Marathi 20/20) | as validated | identical |
| Search 150-set | 60/60, 40/40, **44/50**, 162/250, 158/162 | 60/60, 40/40, **45/50**, 162/250, 158/162 |
| Browser suite | 488/488 | 488/488 |
| Security-policy sweep | 21/21 | 21/21 |
| Live-lookup safety | 4/4 | 4/4 |
| Search race | 16/16 | 16/16 |
| Pages offline | 22/22 | 22/22 |
| Offline | 18/18 | 18/18 in 2 of 2 runs |
| Journeys | 99/100 (D2-03) | 99/100 (D2-03, unchanged) |

No existing test or expected result was changed.

**Faster runs.** The suites that don't depend on each other now run at the same time, and the timing-sensitive ones (race, offline) afterwards on a quiet machine. `docs/qa/scripts/r2s2-search-sharded.py` runs the frozen 150-search script unchanged on six slices of its queries at once. It gives the same scores and the same failures as the full run, in 2 minutes instead of 11.

Evidence: `docs/qa/evidence/B4B-*.txt`.

## Protected preview

Deployment `dpl_6wK9g54t3bX4qo7WHMjUq3zWgQ8D` (commit `f031f09`), checked with the Vercel CLI: it serves the bundle tested locally (`index-BN17zMzB.js`).

## Released (24 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `a71682f` to `0633675`; data guard (digest `0bec690c`, 173,434 products) and 479 unit tests passed again before the push.
- Production deployment `dpl_3mrpnzQQQjasUNS8xPDkiXbWRWTR`, READY, now serving stripwise-info.vercel.app, with bundle `index-BN17zMzB.js` (the build tested locally and on the preview).

| Suite (live) | Result |
|---|---|
| Batch 4B checks, the two early mistakes included | 14/14 |
| Browser suite | 488/488 |
| Security-policy sweep | 21/21, nothing blocked |
| Live-lookup safety | 4/4 |
| Search race | 16/16 |
| Pages offline | 22/22 |
| Offline | 18/18 in 2 of 3 runs; **17/18** in one (scenario 8, desktop) |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- **The offline failure** was followed up and is a real, small app bug that predates this batch: text typed while the results page is opening was wiped. See `search-box-fix.md`.
- Rollback targets: `dpl_2QbH7HFYmPfzuBxbBnJYkry9q2Fd` (`a71682f`), then `dpl_5Degv7ukHRrMyEZPy3YxRVvMzCnN` (`05e042b`).

Evidence: `docs/qa/evidence/LIVE-B4B-*.txt`.
