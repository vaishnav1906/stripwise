# QA batch 4A: safety and honesty

Date: 23 December 2026. Branch `batch4a-safety`, cut from `main` at `b8e92e0` (the verdict triage). Not merged or deployed.

This answers items 2, 5 and 6 of the QA's verdict after round 3, plus "Alice sorts first, Anglopar labelled lowest" and "saved list drops the warning" (`qa-verdict-triage.md`).
- **Product data unchanged:** shards digest `0bec690c`, 173,434 products. The equivalence key is unchanged.

## What changed

**Release labels kept apart (verdict item 2)**
- **The problem.** Every modified-release label (SR, ER, XR, XL, CR, MR, PR) is one release type in the equivalence key. So Glycomet 500 SR's "exactly the same" list included XL, XR, ER and PR tablets, while the page said "only the same release type is listed here".
- **Interim rule (pending a pharmacist, review item G1):** a modified-release product counts as the same only when it carries the same release label as the one it is compared with. Products with another label go in their own section at the end, "Same ingredients and strength, different release type", with each one's label shown and a note to ask a pharmacist or doctor. They never get a saving or the badge.
  - On the product page, the reference is the product opened.
  - On an official generic's page, it is that generic (the official metformin is "Prolonged release", so PR).
  - On the Check page, it is the label typed. An official generic with a different label moves out of "Official generic with the same composition" into its own card.
- **How labels are read** (`src/lib/releaseLabel.ts`):
  - spelled-out forms: "prolonged release" is PR, "sustained" SR, "extended" ER, "controlled" CR;
  - abbreviations, including ones written against the strength ("XL100") or after one letter for the other ingredient ("DSR", "ISR", "DXR");
  - OD, TR, XT and Retard.
  - Of 10,600 modified-release products in the data, 8 have no readable label. They count as "no label" and are always listed apart.
- **Scale:** 290 of the 855 modified-release groups mix labels.
- **Consequence to know:** an SR medicine no longer shows a saving against the official prolonged-release generic. Typing "metformin 500 mg sr" on Check now shows no official generic as the same, and lists the official PR one separately. This is the cautious side until a pharmacist decides.
- **Delayed release unchanged:** EC, DR and gastro-resistant stay one type (all enteric-coated); that is review item G2.
- **Wording:** the caution now says "Only products with the same release label (SR with SR, XR with XR) are listed as the same; other release labels are listed separately at the end."

**"Not medical advice" next to every saving (verdict item 5)**
- A line, "Information only, not medical advice. Ask your pharmacist or doctor before switching.", now sits:
  - directly under the product page's saving percentage;
  - in every savings summary (Check, the official medicine page's calculator);
  - under My list's monthly saving;
  - above the comparison list.
- Before, it was only in the footer.

**The headline label and the saved list (verdict, medium)**
- The badge said "Lowest listed price" on Anglopar (₹0.48), while Alice (₹0.33, flagged as possibly a data error) was listed above it. The badge now reads "Cheapest without a price warning".
- When cheaper flagged prices exist, the headline adds: "Cheaper prices further down carry a warning (they may be data errors), so they aren't used for this figure."
- My list suggested the first cheaper brand, which could be a flagged one, with no warning. It now skips flagged prices, as the headline does.
- A saved product whose own price is flagged shows: "This product's listed price is unusually low, or listed twice at different prices, in our data: confirm it at the pharmacy."

**Privacy notice (verdict item 6)**
- The notice said searches are "handled in your browser" and "a PIN code you type stays on your device". Both are in the page address (`?q=`, `?pin=`), which reaches our host when such an address is opened, reloaded or shared.
- The notice now says exactly that, in all three languages. The section title is now "What is handled on your device", and the About page's PIN sentence matches. "Last updated" is now 23 December 2026.
- The PIN and search still go in the address, so pages can be shared and the Back button works. Keeping them out of the address would be a separate change.

## Not done here

- Batch 4B (finding medicines): brands under each generic in ingredient searches, composition on brand cards, salt words like "besilate", "syrup" finding suspensions, word order, duplicates.
- Batch 4C (polish): header fully opaque, a proper preview image.

## Reviewer items added

`docs/qa/round2/review-package/regulatory-pharmacist-review.md`, section G:
- **G1:** may different modified-release labels count as the same medicine?
- **G2:** confirm that EC, DR and gastro-resistant are one type.
- **G3 (regulatory):** is Saridon banned or restricted today? It is not in our banned list, and the Supreme Court exempted it from the 2018 ban. Not changed.

## Translations

8 new and 3 changed strings in Hindi and Marathi, plus the privacy notice's new paragraph, are on the language-review sheet, marked **AWAITING NATIVE-SPEAKER REVIEW**. The advice line and the release-label notes are marked SAFETY.

## Tests

All local runs used the Batch 4A build (`index-Ddxm68zD.js`) under the site's security policy.

| Suite | Production (`652260c`) | Batch 4A |
|---|---|---|
| Unit tests | 444 | **458**: 14 new in `tests/qa-batch4a.test.ts` |
| P0 banned variations; Stage 2 | as validated | identical |
| Search safety (typos 59/60, Hindi 20/20, Marathi 20/20) | as validated | identical |
| Search 150-set | 60/60, 40/40, 44/50, 162/250, 158/162 | identical |
| Browser suite | 488/488 | 488/488 |
| Security-policy sweep | 21/21 | 21/21 |
| Live-lookup safety | 4/4 | 4/4 |
| Search race | 16/16 | 16/16 |
| Pages offline | 22/22 | 22/22 |
| Offline | 18/18 | 18/18 in 2 of 2 runs |
| Journeys | 99/100 (D2-03) | 99/100 (D2-03, unchanged) |

**Checked in the browser (local build):**
- **Glycomet 500 SR:** 52 SR products listed as the same, none without SR. 33 others (XL, XR, ER, PR, the official prolonged-release generic) in the separate section, with no saving shown.
- **Dolo 650:** the headline carries the advice line and the "cheaper prices further down carry a warning" note; the badge reads "Cheapest without a price warning".
- **My list with Alice 650 saved:** it shows the price warning, and no flagged option is offered.
- **Check, "metformin 500 mg sr":** the official PR generic sits in "Official generic with a different release type", and 33 other-label products are in the separate section.
- **Check, "paracetamol 650 mg":** the advice line is under the saving.
- **Privacy notice:** shows the new paragraph.

No existing test or expected result was changed.

Evidence: `docs/qa/evidence/B4A-*.txt`.

## Protected preview

Deployment `dpl_54pJ6ccXU7n71Q9kiL666Urnboc2` (commit `8e77eef`). The Vercel CLI confirms it serves the bundle tested locally (`index-Ddxm68zD.js`).

## Released (23 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `652260c` to `05e042b`; data guard (digest `0bec690c`, 173,434 products) and 458 unit tests passed again before the push.
- Production deployment `dpl_5Degv7ukHRrMyEZPy3YxRVvMzCnN`, READY, now serving stripwise-info.vercel.app, with bundle `index-Ddxm68zD.js` (the build tested locally and on the preview).
- The Batch 4A checks repeated on the live site gave the same results as locally:
  - Glycomet 500 SR: 52 SR products listed as the same, 33 other labels apart with no saving.
  - Dolo 650: advice line and "Cheapest without a price warning".
  - My list: warning on a saved Alice 650.
  - Check, "metformin 500 mg sr": the official PR generic in its own card.
  - The new privacy paragraph.

| Suite (live) | Result |
|---|---|
| Browser suite | 488/488 |
| Security-policy sweep | 21/21, nothing blocked |
| Live-lookup safety | 4/4 |
| Search race | 16/16 |
| Pages offline | 22/22 |
| Offline | 18/18 in 3 of 3 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- Rollback targets: `dpl_F3NX2KYpMMayWFwTupxGBdJbjUAZ` (`652260c`, Batch 3 with its release record), then `dpl_DatqpoNByVHJEz5YXDA7Bq6w8emc` (`5851473`).

Evidence: `docs/qa/evidence/LIVE-B4A-*.txt`.
