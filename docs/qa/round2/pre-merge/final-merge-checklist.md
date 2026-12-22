# Release A: final merge checklist

Date: 17 December 2026, updated 22 December 2026. Prepared after the reviewers' decisions on the pre-merge validation report. Nothing was merged, deployed, promoted, rolled back or pushed to `main` while preparing it.

## Current release candidate (updated 22 Dec 2026)

This update supersedes the commit and preview references in section 1 below. Those references are kept as the 17 Dec record.

| Item | Value |
|---|---|
| Branch | `round2-stage3-release-a` |
| Application commit | **`2993163`**: the class A/B wording correction, on top of `1fbe39a` |
| Protected preview | **`dpl_6mBGUDfVwCizWqUZagN3bDANGveL`** (`stripwise-i1eh6bzn7-vaishnav19naik-9484s-projects.vercel.app`), built from `2993163`, bundle `index-CJVVS2ZH.js` |
| Data digest | `0bec690c` (unchanged) |
| Products | 173,434 (unchanged) |
| Remote branch tip | `2993163`. Later local commits are documentation only and not pushed. |

The 17 Dec open wording decision was resolved by the reviewers on 17 Dec: Class B now says "listed by CDSCO as a banned drug". See `wording-correction-report.md`; the re-check is in `final-release-audit.md`. The backup, tag and rollback in section 10 are unchanged and were re-verified on 22 Dec.

**Status on 22 Dec, revised: READY FOR MERGE REVIEW.**

- The offline failures seen between 10:27 and 10:48 did not recur in 32 full runs afterwards. Their cause is unresolved and disclosed in `final-release-audit.md` section 6a.
- The first 22 Dec status, NOT READY, was given before that investigation.
- Regulatory, clinical and language approvals are still outstanding.

**Merge plan (on approval only):** merge the branch tip (`2993163` plus documentation commits) into `main`. Then confirm that production serves digest `0bec690c`, 173,434 products, and the class A/B/C/D wording.

---

*Record of 17 Dec 2026 (kept as written):*

**Conclusion (17 Dec): READY FOR EXPLICIT MERGE APPROVAL**, subject to the one open wording decision in section 5 (the app's ban text does not separate gazette-read rules from CDSCO-list-only rules). That item does not weaken or remove any hold. If the reviewers want the app wording changed before release, the conclusion becomes NOT READY until the change is rebuilt and validated on a new preview.

## Reviewer decisions recorded (17 Dec 2026)

1. The 128 products covered only by the CDSCO consolidated list stay held out of comparisons.
2. They are not described as independently verified gazette prohibitions.
3. Gazette-verified and CDSCO-list-only rules stay distinguished.
4. All Group B and Group C rules stay under review.
5. Unresolved nimesulide formulations stay out of comparisons until a qualified regulatory review.
6. The D2-03 test expectation is not changed without a documented reviewer decision.
7. The preview built from `ed76586` is accepted because its application code and data are identical to `1fbe39a`.
8. No production merge or deployment is authorised yet.

## 1. Branch and commit to merge (as of 17 Dec; superseded by the table at the top)

| Item | Value |
|---|---|
| Branch | `round2-stage3-release-a` |
| Application commit | `1fbe39a` |
| Preview commit (validated) | `ed76586`: `1fbe39a` plus documentation only |
| Local tip | `5f89a62` (pre-merge report) and this checklist's commit: documentation only, **not pushed** |
| Remote tip | `origin/round2-stage3-release-a` = `ed76586` |
| Working tree | clean before this checklist |

Verified on 17 Dec: `git diff 1fbe39a HEAD` and `git diff ed76586 HEAD` outside `docs/` are both empty, so the code and data to be merged are exactly what the preview served. `main` and `origin/main` are both `2e9399c`. No commit was reset, rebased, amended or rewritten.

**Commit distinction.** The only Release A preview is `dpl_AqQUek8ZMhaGmTo9HcGvJabyLweb`, built from `ed76586`. No deployment of `1fbe39a` exists, because the branch was pushed once, at `ed76586`. Merging the branch tip brings in `1fbe39a` plus three documentation-only commits.

**Merge plan (on approval only):** merge the branch tip into `main`. The production deployment Vercel then builds will carry the merge commit's hash, not `1fbe39a`. Confirm afterwards that it serves digest `0bec690c` and 173,434 products.

## 2. Data digest

`0bec690c`, from a local rebuild and `guard-data` on 17 Dec, and the same value the preview served. Production today: `540e8fec`.

## 3. Product count

173,434 comparable products (170,537 brands, 906 chain, 1,991 official), against 174,029 in production. 82,730 records are quarantined by the gate. The 595-product difference is itemised in `regulatory-review/held-products-impact.csv` and `split-release/release-b-held-items.md`.

## 4. Test results

| Suite | Production | Release A |
|---|---|---|
| Unit tests (re-run 17 Dec) | 315 | **346/346** |
| Data guard (re-run 17 Dec) | pass | pass |
| P0 safety (controls 70/70) | 172/176 | 172/176 |
| Prescription status | 123/127 | 123/127 |
| Eye/ear/nose rule (NOTE 2) | 56/56 | 56/56 |
| Release type | 181/182 | 181/182 |
| Identification | 158/162 | 158/162 |
| Stage 2 search sets | 60/60, 40/40, 42/50 | same |
| Search-safety typos | 41/60 | 56/60 |
| Browser suite | 486/488 | 488/488 |
| Offline scenarios | 16/18 | 18/18 |
| Live-lookup safety (on the preview) | 1/4 | 4/4 |
| Journeys | 98/100 | 99/100 (D2-03 is the failure, see 5) |

No suite regressed. Automated tests show the app does what its rules say. They are not evidence that the rules are legally correct.

## 5. Regulatory limitations

The 30 single-drug rules, in the four classes the reviewers asked for:

| Class | Rules | App behaviour | Products held |
|---|---|---|---|
| A. Gazette-verified restriction (gazette text read) | 7 (group A, `evidence: gazette`) | "banned" warning, no comparison | 452 |
| B. CDSCO consolidated-list-only entry | 17 (group A, `evidence: consolidated-list`) | "banned" warning, no comparison | 128 |
| C. Needs clarification (form, strength, route or identity) | 3 (group B: chloral hydrate, gatifloxacin oral drops, penicillin cream/eye drops) | neutral review notice, no comparison | none as "banned" |
| D. Needs legal interpretation | 3 (group C: nimesulide dispersible, nimesulide mouth-dissolving, placental extract) | neutral review notice, no comparison | none as "banned" |

The evidence status of every rule is recorded in `data/curated/banned-singles.json` (`group`, `evidence`), `split-release/rule-classification.md`, `regulatory-review/evidence-register.md` and `pre-merge/rule-audit.md`.

**The 128 CDSCO-list-only products** (rofecoxib 107, rimonabant 9, astemizole 6, terfenadine 5, fenfluramine 1) stay held, with no route back into comparisons. Their basis is CDSCO's published consolidated list of banned drugs. The gazette notifications that list cites were not located and read, so they are **not** independently verified gazette prohibitions, and no document in this package describes them as such.

**Open wording decision (not a hold issue).** In the app, classes A and B show the same text: "The Government of India has prohibited it (notification, date: wording)", with the notification number and date taken from the CDSCO list, plus a link to CDSCO's banned-drugs page. That text attributes the prohibition to the notification CDSCO lists and claims no independent check by StripWise. It does not tell users which rules were gazette-read, though. Classes C and D are separated from A and B in the app (review notice instead of a ban). Adding a "(as listed by CDSCO)" variant for class B would change code and translations, so it would need a rebuild, a new preview and re-validation. I did not make that change, to keep the validated build intact. **Reviewer to decide:** release with the current wording, or change it first.

Other limitations:

- **D2-03.** S.O. 2394(E) names dispersible tablets only. The journey expects a plain tablet to be banned; the app follows the wording. Expectation unchanged and awaiting a reviewer decision.
- **Rule matching.** Rules are matched to official entries by substring (risk register D11). A rule that fails to match fails safe: its products are not compared, and the data guard reports it.
- **Nimesulide 200 mg sustained-release.** 3 products stay comparable, because S.O. 6091(E) covers "immediate release" only. A reviewer should confirm.
- **Combinations under R26.** Held under "all oral formulations containing"; a reviewer should confirm.

## 6. Release B and nimesulide holds (re-checked 17 Dec)

- **Release B (13 names, 15 rows):** 0 of 13 names in any name file and 0 of 15 rows in any shard (local data, digest `0bec690c`, identical to the preview).
- **Nimesulide:** no single-ingredient immediate-release, dispersible or mouth-dissolving product above 100 mg exists anywhere in the shards. The 6 unresolved products (R27 dispersible: 4, R28 mouth-dissolving: 2) are among the Release B rows and are held with the neutral `HELD_PENDING_VERIFICATION` reason. They are not labelled as banned.

| Surface | Result | Where checked |
|---|---|---|
| Search and typo search | 0 of 13 shown | preview, pre-merge C |
| Alternatives | impossible: no shard group holds them, so none can be offered | data check 17 Dec |
| Photo matching | no brand offered (Ladex, Nam Safe, Zextra; nimesulide 150 mg leads to the ban warning) | preview, pre-merge C and G |
| Check page | review or ban notice only, 0 matches | preview, pre-merge C |
| Live lookup | Ladex DT gives the review notice, not compared | preview, fixture responses, pre-merge B |
| Old product links | 13 of 13 "That medicine doesn't exist" | preview, pre-merge C |
| Offline search | the same shard and name files (absent), so not reachable; offline suite 18/18 locally | **not testable in the preview pane** (service workers are blocked there) |

No legal prohibition was added or widened: Release B items use the neutral hold, not a ban.

## 7. Outstanding pharmacist and regulatory reviews

- All decisions in `regulatory-review/reviewer-decision-sheet.md` are still PENDING.
- Group B (3 rules) and Group C (3 rules): clarification or legal interpretation.
- Release B products: 13 names, 15 rows, awaiting label or identity checks (Nam Safe and Nano strength swap, Zextra, N Clomi and others).
- D2-03 scope; nimesulide sustained-release and combination scope.
- The gazettes behind the 17 CDSCO-list-only rules, if independent confirmation is wanted.
- The uncertainty report items U1–U11.

No pharmacist or regulatory approval has been given or is claimed.

## 8. Outstanding native-language reviews

The Hindi and Marathi strings (585 strings, 117 marked SAFETY) are in `review-package/language-review-package.csv`. None has been reviewed by a native speaker, and the release does not claim language approval.

## 9. Photo recognition limitations

The result of 16 correct, 0 wrong and 5 with no brand comes from a development set: 18 synthetic images, plus 1 real photo and 13 edited versions of it. It is **not** a real-world accuracy figure. Real-photo collection (`real-photo-set/`) has not started. A rofecoxib photo reads as "couldn't read" with no ban warning, though it is also never compared; this is a Stage 4 item.

## 10. Rollback

| Item | State on 17 Dec |
|---|---|
| Rollback deployment | `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx`: READY, target production, commit `2e9399c`, aliases include `stripwise-info.vercel.app` |
| Live site | HTTP 200; manifest digest `540e8fec` |
| Tag | `prod-before-stage3` created **locally** (annotated) on `2e9399c`; it did not exist before, and no existing tag was overwritten. Not pushed. |
| Earlier tags | `prod-before-stage1` and `prod-before-stage2` unchanged |
| Fresh backup | `C:\Users\Admin\Documents\stripwise-backups\stripwise-2026-12-17-pre-stage3.bundle`: `git bundle --all`, 20,500,410 bytes, SHA-256 starts `7c98daf85ebdf389`, verified with `git bundle verify`. Production data is committed (3,886 files under `public/data` at `2e9399c`), so the bundle contains it. |

**Procedure (not executed):** in Vercel, promote `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx` (Instant Rollback). That restores code and data together. Then confirm the manifest digest is `540e8fec`, the product count is 174,029. Fuller steps: `split-release/rollback.md`.

**No migration and no user-data change.** Release A changes no service-worker code, `vercel.json`, packages, `api/`, environment variables or localStorage code. Data is static files replaced as a set. Users' saved items keep working, and a saved held product opens the "doesn't exist" page.

## Remaining blockers before approval

- None technical.
- One reviewer choice: the class A/B wording in section 5.

## Next steps on approval

1. Optionally push the tag and the documentation commits (`git push origin prod-before-stage3`, then push the branch). Pushing the branch builds one more protected preview, not production.
2. Merge into `main` and push. This deploys to production.
3. Check production: digest `0bec690c`, 173,434 products, the four live-lookup fixtures, and a held-product link.
