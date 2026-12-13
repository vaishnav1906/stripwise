# Round 2, Stage 2: release verification (P1 accuracy fixes)

**Scope.** This verifies the Stage 2 release only. It is **not** certification of overall accuracy, medical
reliability or regulatory compliance. No pharmacist, regulatory or native-language reviewer has reviewed it; the open
questions are in `pharmacist-review/01-P0-decisions.md` and `02-stage2-decisions.md`.

**Order.** Approved by the owner ("Yes, verify and merge") after reading `stage2-report.md`. The backup tag was
pushed before the merge, and every check below was run against production afterwards.

## 1. Exact release

| Item | Value | How it was checked |
|---|---|---|
| Commit | **`2e9399c`** (fast-forward of `round2-stage2` onto `main`; working tree clean, identical to the reviewed commit) | `git`; the Vercel API reports `githubCommitSha` 2e9399c |
| Production deployment | `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx` | Vercel API |
| App bundle | `assets/index-BayvtK3C.js` | served live; identical to the local build of 2e9399c |
| Data digest | **`540e8fec`** (174,029 products) | live `/data/manifest.json`; local data guard |
| Tags | `release-stage2` (2e9399c); `prod-before-stage2` (f35ea46) | pushed |

## 2. Production test results

| Suite | Result |
|---|---|
| Unit tests at 2e9399c | **315/315** |
| Existing browser suite (486), production | **486/486** |
| 100 Round 1 journeys, production | **97 passed, 2 failed, 1 invalid** (breakdown below) |
| Live spot checks, P0 and Stage 2 | all pass, no console errors (`evidence/R2S2-live-spot-after-release.txt`) |

Journeys on production:

- **Invalid, D2-03:** a plain nimesulide + paracetamol tablet is not the banned (dispersible) form. The test is
  wrong, not the app.
- **Failed, D7-02:** the Dolo 650 photo mock-up. The brand heading isn't read; the exact-price fallback rightly
  offers nothing, because the mock prints ₹33.60 and our 2022 MRP is ₹34.27.
- **Failed, D8-02:** the nonsense query "xqzv kkkk" is checked before the page has moved on. Re-run by hand, it
  lands on "not in our list" correctly, but **slowly: 5.4 s on a first visit, 2.4 s warm**. Cause: before deciding
  there's no match, the new typo search fetches up to 60 name files. This is a real performance cost of F-13, new in
  this release (P3), and is logged for Stage 3.

Live spot checks:

- the ofloxacin + ornidazole syrup, haloperidol + trihexyphenidyl and "Chlorphenamine" + codeine combinations are
  banned on the Check page;
- Denicol ear drop has no eye-drop alternatives;
- Lotspre, Clopitab 75 and Montair 10 show Schedule H;
- Metolar XR 50 shows H with the "under review" note;
- "पैन 40" → not in our list; "ORS" → an oral rehydration salts sachet; "sugar ki dawa" → the condition only;
  "Staace Capsule" → "Did you mean…?" with no answer;
- the Hindi Check page is fully translated.

## 3. P0 status after Stage 2

No P0 regression:

- 0 mixed-route groups;
- 0 banned products offered;
- the frozen banned, Note 2 and route sets give the same results as Stage 1;
- independent pair precision is unchanged (99.954% raw).

**No known P0 issue remains**, within the limits of test coverage and the unreviewed legal and clinical questions.

## 4. Backup and rollback

- The previous production deployment, `dpl_8qFSNYYwqGZrsptXPKqxn2WfNerK` (Stage 1), is intact. Checked on
  13 Dec 2026: it serves bundle `index-WLum2YPr.js` and data digest `e3f93f8a`.
- **Option A, Vercel instant rollback:** run
  `vercel rollback dpl_8qFSNYYwqGZrsptXPKqxn2WfNerK --scope vaishnav19naik-9484s-projects`, then confirm the manifest
  digest is `e3f93f8a`. After an instant rollback, new pushes aren't promoted automatically until a deployment is
  promoted again.
- **Option B, git:** run `git revert --no-edit f35ea46..2e9399c` on `main`, then push.
  **Tested** in a temporary worktree, not pushed: no difference from `f35ea46` in `src`, `scripts`, `public`,
  `tests`, `data/curated`, `build-reports` or `e2e`.
- Further back: the tags `prod-before-stage1` (e3b7751) and `qa-round1-baseline`, and the repository bundle in
  `C:\Users\Admin\Documents\stripwise-backups\`.

Neither option was run against production.

## 5. Remaining limitations

- **No qualified review yet:**
  - the salt-variant reading of Note 2;
  - the release-type rules;
  - the abbreviation table;
  - the photo fallback;
  - about 160 Hindi and Marathi strings;
  - everything still open from Stage 1.
- **Slow no-match searches** (D8-02 above), new in this release.
- **Brand photo confirmation** is unchanged at 9/20, and real-photo OCR validation is still blocked.
- **Prices:** brand MRPs are from 2022 (F-25), and there is no independent price source.
- **Stage 3 items:** F-16, F-17, F-18, F-19, F-20, F-23, F-25.

## 6. Release checklist

| # | Check | Status |
|---|---|---|
| 1 | Merge approved | ✅ the owner approved after reading the Stage 2 report |
| 2 | Backup tag before the merge | ✅ `prod-before-stage2` pushed before the merge |
| 3 | Exact commit and data verified live | ✅ 2e9399c, 540e8fec, bundle matches |
| 4 | 486 browser checks on production | ✅ 486/486 |
| 5 | Unit tests | ✅ 315/315 |
| 6 | Journeys, with a breakdown | ✅ 97 passed / 2 failed / 1 invalid, each explained |
| 7 | No P0 regression | ✅ |
| 8 | Rollback ready and tested | ✅ both options |
| 9 | Open questions documented, not treated as settled | ✅ |
