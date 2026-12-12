# Round 2, Stage 1: release verification (P0 safety remediation)

**Scope.** This is verification of the P0 safety-remediation release only. It is **not** certification of overall
app accuracy, medical reliability or regulatory compliance. No pharmacist or regulatory reviewer has reviewed this
release.

**Order of events.** Stage 1 was merged to `main` and pushed after the owner's "Yes, merge and deploy". The owner's
later release checklist asked for these checks *before* merging. They could not be done in that order, so every
check below was run **against the live release**, and a tested rollback was prepared. Production has served this
release since 12 Dec 2026, about 14:19 UTC (Vercel deployment created 19:49 IST).

## 1. Exact release

| Item | Value | How it was checked |
|---|---|---|
| Commit | **`f35ea46`** "Round 2 stage 1: fix the five P0 safety failures from the QA audit" | `main`, `origin/main` and `round2-remediation` all point to it; the Vercel API reports `githubCommitSha` f35ea46 for the production deployment |
| Production deployment | `dpl_8qFSNYYwqGZrsptXPKqxn2WfNerK` | Vercel API |
| App bundle | `assets/index-WLum2YPr.js` | served live; identical to a local build of f35ea46 |
| Data digest | **`e3f93f8a`** (174,267 products, 1,296 shards) | live `/data/manifest.json`; local data guard |
| Tag | `release-stage1` (pushed) | |

## 2. Test results

All of these ran against the release itself (production, or f35ea46 locally where noted).

| Suite | Result | Notes |
|---|---|---|
| Unit tests at f35ea46 | **291/291** | 264 existing + 27 P0 regression tests (`evidence/R2-unit-tests-f35ea46.txt`) |
| Type check, data guard | clean / OK | |
| Existing browser suite (486), **production** | **486/486** | `evidence/R2-e2e-live-after-stage1.txt` |
| 100 Round 1 journeys, **production** | **92 passed, 7 failed, 1 invalid** | breakdown below |
| Live P0 spot checks | all pass | `evidence/R2-live-p0-spot.txt` (see section 4) |

**The two browser checks that failed earlier.** In a local production build, "no console errors" failed on desktop
and on mobile. The cause: the local `vite preview` server has no serverless `/api` function, so the app's
background `GET /api/lookup?status=1` returned 502. On production the same request returns 200, and both checks
pass there. The checks were not excluded or changed.

**Journeys on production (100):**

| Area | Passed | Failed | Invalid |
|---|---|---|---|
| Brand search → comparison (composition vs independent data) | 40 | 0 | 0 |
| Banned combination on the Check page | 11 | 0 | 1 |
| Schedule shown for a generic | 8 | 2 | 0 |
| Condition pages | 10 | 0 | 0 |
| Language switch and persistence | 6 | 4 | 0 |
| My medicines | 5 | 0 | 0 |
| Photo → confirm → compare | 7 | 1 | 0 |
| Edge inputs | 5 | 0 | 0 |
| **Total** | **92** | **7** | **1** |

- **Invalid, D2-03:** the test enters nimesulide + paracetamol as a plain tablet, but S.O. 2394(E) bans only the
  dispersible form. The expectation is wrong, not the app.
- **Failed, all open later-stage items, none P0:**
  - D3-08 and D3-09: montelukast and metoprolol succinate show "not listed" (F-07, P1).
  - D5-03/04/08/09: the Check and My medicines pages stay mostly English in Hindi and Marathi (F-14, P2).
  - D7-02: the Dolo 650 mock-up is read correctly but not offered for brand confirmation (F-21, P2).
- Round 1 scored 86/99 valid; the release scores 92/99.

## 3. Product handling (as documented)

| Group | Documented | Found in the release | How it is handled |
|---|---:|---:|---|
| Gold/LB/Trio/Triple two-ingredient listings, unconfirmed | 466 | **466** | held back (`UNVERIFIED_COMBINATION`); not in comparisons or the search index |
| Banned combinations | 187 | **187** | held back (`BANNED_FDC`); never offered; the Check page shows the banned warning |
| Drops with no route on the label | 84 | **84** | held back (`AMBIGUOUS_ROUTE`); the Check page asks which drops |
| Under review (category ban needs a judgement) | 18 | **18** (11 groups, 4 notifications) | listed, but no alternatives, savings or online sellers, with a neutral "under review" note |

No product joined the comparisons, and none was removed without a recorded reason
(`evidence/R2-handling-check.txt`). On the live site, "Rosutor Gold" gives "No exact match" and shows Rosutor-A only
under "Similar names", not as the same medicine.

## 4. P0 status

| ID | Live verification | Remains? |
|---|---|---|
| F-01 route | 0 mixed-route groups in 9,574; Denicol ear drop has no eye-drop alternatives live; 271/271 frozen route pairs | **No known instance** |
| F-02 truncated combinations | 0 accepted products with a missing ingredient (independent check); Rosutor Gold and Unistar Gold held back | **No known instance** |
| F-03 specific bans | 0 banned products offered; live Check page warns for the ofloxacin + ornidazole syrup and injection, the "Chlorphenamine" spelling, and escitalopram + L-methylfolate; 172/172 valid frozen cases | **No known instance** |
| F-04 category bans | haloperidol + trihexyphenidyl warned live; 18 products under review | **No known instance**; legal scope of 4 categories is open (section 6) |
| F-05 Note 2 | Lotspre (loteprednol) shows Schedule H live; 56/56 frozen Note 2 cases | **No known instance** |

**No known P0 issue remains in this release.** "No known instance" is limited by the tests' coverage: the
independent data covers about 5.5% of products, and the legal and clinical questions below are not settled.

## 5. Backup and rollback

**Backups**

- Git tag `prod-before-stage1` = `e3b7751`, the commit the previous production deployment was built from. Pushed.
- Git tag `release-stage1` = `f35ea46`. Pushed.
- A full repository bundle with every branch and tag:
  `C:\Users\Admin\Documents\stripwise-backups\stripwise-2026-12-12-stage1.bundle` (18 MB, `git bundle verify` passed).
- The previous production deployment `dpl_8vZ2yNUxCAGBoQUpps9ZovvRFc7E` still exists and was checked: it serves
  app bundle `index-Ddzgvq40.js` and data digest `66f86d69` (the Round 1 baseline).

**Rollback, option A: Vercel instant rollback (fastest, about a minute).** Run:

```
vercel rollback dpl_8vZ2yNUxCAGBoQUpps9ZovvRFc7E --scope vaishnav19naik-9484s-projects
```

or use Vercel dashboard → Deployments → that deployment → "Instant Rollback". Then confirm
`https://stripwise-info.vercel.app/data/manifest.json` shows digest `66f86d69`. After an instant rollback, Vercel
stops promoting new pushes automatically until a deployment is promoted again.

**Rollback, option B: git revert (keeps history).** Run `git revert f35ea46` on `main`, then push. Vercel then
rebuilds.

- **Tested** on 12 Dec 2026 in a temporary worktree, not pushed: the revert left **no difference** from `e3b7751`
  in `src`, `scripts`, `public`, `tests`, `data/curated`, `build-reports` or `e2e`.
- The QA documents committed after `e3b7751` are kept.

Neither option was run against production. A rollback is an owner decision.

## 6. Remaining limitations and open questions (not treated as confirmed)

- **No pharmacist or regulatory review yet.** Open items in `pharmacist-review/01-P0-decisions.md`:
  - the member lists for the category bans;
  - the four "review" categories (ephedrine-type decongestants; B1 + B6 + B12; metoclopramide combinations;
    adsorbent antidiarrhoeals);
  - ⚖ whether flupentixol + melitracen is stayed by any court;
  - ⚖ the current status of the B1 + B6 + B12 ban;
  - whether a ban on one liquid form covers the others (syrup vs suspension) and injection covers infusion;
  - whether eye and ear antifungals and antivirals count as "antibiotics" under Note 2;
  - the exemption for skin antibiotics (F-18);
  - the eye vs eye/ear precaution;
  - Telmispa H's composition;
  - 8 disputed pairs (Amide 25, Cipladine ointment).
- **Validation limits:**
  - the banned validation set is not fully blind, and 4 of its cases are invalid (`validation/KNOWN-ISSUES.md`);
  - the independent product data is two third-party datasets, not an official register;
  - OCR has been validated on 1 real photograph only.
- **Coverage cost:** 737 products are no longer compared. Some of the 466 Gold/LB/Trio listings are probably correct
  two-drug products held back as a precaution.
- **Open P1–P3 items** F-07 to F-25 (except F-06, fixed), for the next stages. Not started, as instructed.

## 7. Release checklist

| # | Owner's requirement | Status |
|---|---|---|
| 1 | Exact commit is f35ea46 | ✅ verified via Git and the Vercel API |
| 2 | Data digest e3f93f8a | ✅ verified live and locally |
| 3 | 486 browser checks in a production-equivalent environment; investigate the 2 failures | ✅ 486/486 on production; cause of the local failures found (no `/api` in local preview) |
| 4 | 291 unit tests | ✅ 291/291 at f35ea46 |
| 5 | 100 journeys with a breakdown | ✅ 92 passed / 7 failed / 1 invalid |
| 6 | No P0 regression | ✅ none found (section 4) |
| 7 | Backup and tested rollback | ✅ tags, bundle, previous deployment intact, revert tested |
| 8 | 466 / 187 / 84 / 18 handled as documented | ✅ exact counts |
| 9 | Unresolved questions documented, not treated as confirmed | ✅ section 6 and the review package |
| 10 | Checklist and plan before deploying | ⚠ **Not met in order**: the release was already deployed when the checklist arrived; this report verifies it after the fact |
