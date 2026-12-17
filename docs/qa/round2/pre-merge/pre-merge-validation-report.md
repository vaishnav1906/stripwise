# Release A: final pre-merge validation report (17 Dec 2026)

**Validation only.** Nothing was merged, deployed, cherry-picked or rolled back. Production is unchanged:
`dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx`, commit `2e9399c`, data `540e8fec`, 174,029 products (re-checked).

Legend: **Verified** · **Partially verified** · **Not tested** · **Requires external review**.

## A. Preview deployment verification — Verified, with one difference in commit

- **Preview:** `dpl_AqQUek8ZMhaGmTo9HcGvJabyLweb` (stripwise-r0dcei478…vercel.app), branch
  `round2-stage3-release-a`, state READY, target preview (not production).
- **Commit:** the preview was built from **`ed76586`**, not `1fbe39a`. The branch was pushed once, at `ed76586`,
  so **no deployment of `1fbe39a` exists**. `ed76586` adds only documentation: `git diff 1fbe39a ed76586` outside
  `docs/` is **empty**, so the app code and data on the preview are exactly `1fbe39a`'s. If you want a deployment
  whose commit hash reads `1fbe39a`, that would need a redeploy of that commit, which I didn't do.
- **Checked on the preview itself**, in your signed-in tab:

  | Check | Result |
  |---|---|
  | `/data/manifest.json` | digest **`0bec690c`**, **173,434** products (170,537 brands, 906 chain, 1,991 official) |
  | Home page count | 1,73,434 |
  | Rule file `/data/banned.json` | single-drug rules: 24 banned, 6 under review (matches the configuration) |
  | Stale data | none: the digest is neither Stage 3's (`b4a0f70a`) nor production's (`540e8fec`) |
  | Bundle | `index-CEkN59gR.js` served |

- **Clean user flow, 11 pages:** search, product, typo, no-match, Check (banned), photo, about, coverage, list and
  stores. **0 failed requests**, no missing assets, no rendering errors.
- **Console:** the only error is "An unknown error occurred when fetching the script" (service-worker registration).
  The same error appears on **production** in this pane: the app's built-in browser doesn't allow service workers.
  It is not a Release A defect.
- An earlier session in the same tab had logged six 404s. They came from my own isolation probes, which fetched name
  files that don't exist. They did not recur in the clean flow.
- **Not tested on the preview:** offline behaviour (no service worker in this pane) and cold-load timing. The
  automated suites can't sign in, so they ran on a local production build of the same code (section E).

## B. P0 safety verification: live pharmacy lookup — Verified on the preview

Pharmacy responses were intercepted in the page; no pharmacy was contacted.

| Listing | Expected | Preview (Release A) | Production (fixture run) |
|---|---|---|---|
| Rofecoxib 25 mg | ban warning, no comparison | **ban warning, not compared** | no warning |
| Valdecoxib 20 mg | ban warning | **ban warning, not compared** | not run |
| Rosiglitazone 4 mg | ban warning | **ban warning, not compared** | not run |
| Nimesulide 200 mg dispersible (Ladex DT) | not presented as comparable | **"under review" notice, not compared** | no warning |
| Nimesulide 100 + paracetamol 325 dispersible | ban warning (S.O. 2394(E)) | ban warning (local fixture 4/4) | no warning |
| Paracetamol 650 mg | works normally | **compared, with its saving** | compared |

- **No banned or held listing produced a saving.**
- **Search route:** a banned brand (Rofica, or Ladex as a held product) isn't in the list, so search leads to "not in
  our list" and the same live-lookup screen; the gate applies there.
- **Direct navigation:** going straight to `/lookup?q=…` gives the same result.

## C. Release B isolation (13 products, 15 rows) — Verified (offline: not testable in the pane)

| Route | Test on the preview | Result |
|---|---|---|
| Data files | each row's former shard and name file fetched from the preview | **0 of 15 present** |
| Normal search | product name searched | **0 of 13 shown** |
| Typo suggestions | one letter dropped from each name | **0 of 13 shown** |
| Product pages | each row's former production address (`/p/<shard>/<id>`) | **13 of 13: "That medicine doesn't exist"** |
| Check page | each composition typed | Nam Safe, Nano, Gatilox-type infusion: ban notice; Ladex DT, Nemis MD: review notice; Zextra, N Clomi compositions: no held product named; **0 matches** for any banned or review composition |
| Photo matching | drawn LADEX 200 DT, NAM SAFE, ZEXTRA 600 strips | **no brand offered** for any |
| Live lookup | Ladex DT listing (intercepted) | review notice, not compared |
| Offline search | **not tested on the preview** | the offline cache only holds files the server sent, and none contains these rows. Local offline suite 18/18 |
| Other comparison routes | alternatives and tiers are built only from shard groups (absent); the photo "choose from few" list uses the same groups | covered by the above |

One note for the reviewer: typing "gatifloxacin 0.3 % **injection**" on the Check page shows the R24 ban, which is
correct for an infusion. Typed as eye drops, it shows no ban. The open question for Gatilox DF and Gatisafe is which
of the two the products really are (a label check).

## D. Thirty-rule classification audit — Requires external review

Full table: `rule-audit.md`. The classification was **not changed**.

- **Group A, gazette text read** (R14, R16, R17, R18, R19, R24, R26): the wording explicitly supports the form,
  strength and route held. 452 products.
- **Group A on the CDSCO consolidated list only** (17 rules: R01–R06, R08–R13, R15, R20–R23):
  - This is CDSCO's **published status**; the gazette was **not located**, so these are **not** independently
    confirmed gazette prohibitions.
  - 128 products: rofecoxib 107, rimonabant 9, astemizole 6, terfenadine 5, fenfluramine 1.
  - Whether each product falls within the entry is a separate legal question.
- **Group B** (R07, R25, R30) and **group C** (R27, R28, R29): no product is held under them as "banned".

## E. Frozen regression comparison — Verified

Release A ran on a local production build of the same code. Production ran against the live site (read-only).

| Suite | Production (`2e9399c`) | Release A | Notes |
|---|---|---|---|
| Banned combinations (P0, 176 frozen) | 172/176, controls 70/70 | identical | the same 4 invalid cases |
| Banned single medicines | **not applied** (0 rules) | 24 rules, unit-tested; preview checks above | new safety layer |
| Route matching (frozen pairs) | 122/122, 28/28, 100/100, 21/21 | identical | Release A: one more pair has a member held back (Biogat, Release B) — coverage, not error |
| Prescription classification | 123/127 | identical | |
| NOTE 2 (eye/ear/nose) | 56/56 | identical | |
| Release type | 181/182 | identical | |
| Ingredient and strength matching (held-out identification) | 158/162 raw, 162/162 adjudicated | identical | |
| Search false positives: Stage 2 set | Hinglish 60/60, abbreviations 40/40, typo 42/50 | identical | |
| Search safety: new frozen 100 | typo **41/60**, Hindi 20/20, Marathi 20/20 | typo **56/60**, 20/20, 20/20 | no unrelated medicine shown first in either |
| Browser suite (488 checks) | **486/488**: fails the 2 new photo-brand checks (production doesn't read "PANTOCID 40") | **488/488** | |
| Offline scenarios | **16/18**: no offline note | **18/18** | |
| Live-lookup safety | **1/4** | **4/4** | production shows banned listings without a warning |
| Photo false positives (development set) | not re-run on production | 0 wrong brands of 32 | see G |
| End-to-end journeys (100) | **98/100** (D2-03, D7-02) | **99/100** (D2-03) | |
| Unit tests | 315 (Stage 2) | 346/346 | |

No regression: every frozen result for Release A is equal to or better than production.

The only changed number that isn't an improvement is a coverage cost. Release A holds 595 more products than
production (584 single-drug holds, 11 Release B holds), each one listed in the impact sheet.

## F. D2-03 (nimesulide + paracetamol) — Requires external review

| | |
|---|---|
| Regulatory wording | S.O. 2394(E), 02.06.2023: "Nimesulide + Paracetamol **dispersible tablets**". Separate orders cover the injection (S.O. 4393(E)) and the suspension (S.O. 4413(E)). None names plain tablets. |
| Test input | "Nimesulide 100 mg + Paracetamol 325 mg", form **tablet** (no "dispersible") |
| Test expects | a ban warning citing S.O. 2394(E), and no alternatives |
| App does | no warning; 53 alternatives; the dispersible tablet, suspension and injection are all banned (verified on the preview) |
| Assessment | the **test's expectation** goes beyond the wording found: it applies a dispersible-tablet order to a plain tablet. The app follows the wording. Neither the test nor the app was changed. |
| Decision needed | does S.O. 2394(E) (or any other order) prohibit **plain** nimesulide + paracetamol tablets, and do mouth-dissolving tablets count as dispersible? If yes, the rule gets one more form, and the journey stays as it is. If no, the journey's expected result should be corrected, with the reviewer's decision recorded. |

## G. Photo testing limits — Partially verified, synthetic only

- **What the 16 / 0 / 5 is:** 16 correct, 0 wrong, 5 no brand, on a **development set**. The set has 18 synthetic
  images, plus one real Storvas photo and 13 edited variants of it. It was used during development, so it is not
  blind, and it says **nothing about real-world accuracy**.
- **Ingredient names never taken as brands:** "metformin" did not become "Etformin" (unit test), and on the
  development set no ingredient produced a brand.
- **Junk images:** 5 junk images (noise, black, a birthday card, tiny, not an image) gave **no brand**.
- **Combination strips:** 5 combination strips (Pan-D, Storvas CP × 2, Telma-H × 2) gave **no brand**; their
  composition was read in full.
- **Banned and held products can't bypass the warning:**
  - nimesulide 150 mg (readable): no brand, and continuing to Check gives the **ban warning**, 0 matches, verified on
    the preview;
  - rofecoxib, which isn't in the reader's vocabulary: the photo gives "couldn't read" with **no warning**, but also no
    comparison; typing it gives the warning;
  - held products (Ladex DT, Nam Safe, Zextra): no brand offered.

## H. Rollback verification — Verified, not executed

- **Deployment:** `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx` is READY, target production, commit `2e9399c`; it serves
  `540e8fec` / 174,029 (read via the Vercel CLI).
- **Code and data together:** the data is built into each deployment, so promoting it restores both.
- **No dependencies on Release A:** no change between `2e9399c` and `1fbe39a` to `public/sw.js`, `vercel.json`,
  `package.json`, `package-lock.json`, `api/` or any environment file. No `localStorage` code changed, so saved user
  data is unaffected. No migration: there is no database.
- **Procedure:** `../split-release/rollback.md`.
  1. Promote `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx` (Instant Rollback), only on your instruction.
  2. Verify digest `540e8fec` and 174,029 products.
  3. Revert the merge on `main` with a revert commit.

## I. Remaining risks and external-review requirements

- **Regulatory reviewer:** all 30 rules. Priority: the 17 rules on the CDSCO list alone (128 products), D2-03, and
  the nimesulide DT/MD question.
- **Label checks:** Gatilox DF, Gatisafe, Biogat, Nam Safe, Nano, Zextra × 2, N Clomi × 2, and the anomaly-flagged
  group A listings.
- **Photos:** a photo of a banned drug not in the official vocabulary (rofecoxib) gives "couldn't read" instead of a
  warning. Low risk, because no comparison is offered; a Stage 4 fix.
- **Real photos:** no real-world photo accuracy exists until the real-photo set is collected.
- **Native review:** the Hindi and Marathi text (585 strings) hasn't been reviewed.
- **Not tested on the preview:** offline behaviour, cold-load speed, and the automated suites.
- **Commit on the preview:** the preview was built from `ed76586`, not `1fbe39a` (identical app and data).

## J. Final recommendation

**READY FOR MERGE REVIEW**, on these terms:

- **Safety:** every P0 and frozen safety suite equals or improves on production, and the live-lookup safety fix
  works on the actual preview.
- **Isolation:** Release B is held out of every route I could test on the preview.
- **No regulatory decision is made by the release:**
  - 128 products are held on CDSCO's published list alone;
  - the B and C rules are under review;
  - D2-03 is unchanged.
- **Your decisions at merge review:** whether those 128 holds stay, whether you need a deployment whose commit reads
  `1fbe39a` exactly, and the pre-merge steps (a `prod-before-stage3` tag and a fresh bundle).

Nothing will be merged or deployed without your explicit approval.
