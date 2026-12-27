# Batch 6B: clearer names, and insulin

Date: 27 December 2026. Branch `qa-batch6b`, cut from `main` at `dc67c20`. Not merged, not deployed.
Triage: `reaudit-triage-2026-12-27.md`.

## What changed

**"Did you mean" shows look-alike names by medicine.** "Zantac" offers Lantac (ranitidine) and Pantac (pantoprazole).
They used to stand side by side in one list. Now each name is under its ingredients, and a warning says how many different
medicines they are. If the compositions can't be read within 2.5 seconds, the plain list appears and says the names can be
different medicines; it is never regrouped afterwards, so names don't move under a finger.

**Each "Report price paid" button names its product** for screen readers: "Report price paid: Dolo 650 Tablet, Micro Labs
Ltd". Dolo 650's page has 55 buttons, now with 55 different names. The button looks the same.

**The home search box doesn't fade or slide in.** It is fully visible from its first frame.

**Insulin.** 38 insulins carried a "DT" (dispersible tablet) label, because "Soluble Insulin" was read as "soluble tablet".
- The label is gone, from the pages and from the pharmacist's card.
- It was also the only reason those 38 said "Ask your doctor before switching brands". The other 77 insulins never said it.
  Removing the label alone would have taken the caution away, so **all 115 insulins now carry the caution themselves**, on the
  same list as levothyroxine and warfarin.
- On the live site 49 insulin products are shown with a "best saving" on another insulin, and 23 have online shop links. Now none do.

**This caution goes beyond what was asked.** It is the developer's decision, with no source recorded and no reviewer: G9 in
`regulatory-pharmacist-review.md`.

## The data was rebuilt

Digest `bbe5bdc6` -> `9453b248`, still 173,429 products. Compared product by product: only the 115 insulins changed. No name,
maker, pack, price or group of equivalents changed. The 38 moved to other data files, and their old links and saved lists
still work (all tested).

## Tests changed on purpose

- `tests/qa-batch6a.test.ts`: 231 moved products, not 193 (the 38 insulins).

New: `tests/qa-batch6b.test.ts`, `e2e/clarity.py`. No frozen definition or expected result was changed.

## Results

All on the final build (`index-BGydc49H.js`), local, under the site's security policy. Evidence: `docs/qa/evidence/B6B-*.txt`.

| Suite | Result |
|---|---|
| Unit tests | 589/589 (12 new) |
| **New:** names by medicine, buttons, search box, insulin (`e2e/clarity.py`) | **37/37**. Against production the first three checks fail (fade, slide, no grouping), and it then stops |
| Batch 6A safety; amounts | 43/43; 46/46 |
| P0; Stage 2; search safety | identical to before |
| Search 150-set | typos 44/50 (45 before): see below. The rest identical |
| Journeys | 98/100, the same two as batch 6A (D2-03 by design, Cipladine Ointment) |
| Browser suite; pages; choices; layout | 488/488; 34/34; 27/27; 182/182 |
| Solid bars; security policy; live-lookup safety | 6/6; 21/21; 4/4 |
| Typing while a search opens; search race | 16/16; 16/16 |
| Pages offline; offline | 22/22; 18/18 in 3 of 3 runs |

**The typo that "stopped" passing was never found.** For "Rosl Eye" the script looks for "rosal" in the page's text with all
spaces removed. It used to match the maker "**Rosa L**ifesciences", which stood before another name. Rosal Eye Drop is not in
our catalogue, and both builds offer the same names. The true score was 44/50 before as well. The frozen script is unchanged.

## Not done, and limits

- Nobody qualified has reviewed any of this. One new and one changed text await native-speaker review in Hindi and Marathi.
- The longer list, "Other names that start with ...", is not grouped. Its note now says the names can be different medicines.
- 37 insulins sold as a "solution" or "suspension" show Schedule G ("some pharmacies sell it without one"); the others say an
  injection needs a doctor. Left for the reviewer.
- On a phone the home headline takes a third line when its web font arrives, which moves the search box down once by 41 pixels.
  The live site does the same. Not changed.
- Other names read as a release type by mistake were seen and left alone, because changing them changes what is compared:
  brands ending in "XL", "PR" or "MD" on creams, syrups and injections (e.g. Trfy-XL Cream). They are compared with fewer products
  than they could be, never with more.
