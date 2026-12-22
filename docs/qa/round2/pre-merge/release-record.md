# Release A: production release record

Date: 22 December 2026. Merged and deployed on the user's explicit approval ("Approve merge"), given after the final pre-merge audit (`final-release-audit.md`, READY FOR MERGE REVIEW).

## What was released

| Item | Value |
|---|---|
| Merge | `round2-stage3-release-a` fast-forwarded into `main`, the same way as Stages 1 and 2 |
| `main` | `2e9399c` → **`62e9600`** |
| Application code | identical to `2993163`, the reviewed commit; later commits are documentation only (`git diff 2993163 62e9600` outside `docs/` is empty) |
| Production deployment | **`dpl_GdTrrUpAkWwLsytAn2rPHQHGPpBw`**, READY, alias `stripwise-info.vercel.app` |
| Bundle | `index-CJVVS2ZH.js`, the same as the validated preview `dpl_6mBGUDfVwCizWqUZagN3bDANGveL` |
| Data | digest **`0bec690c`**, **173,434** products (previously `540e8fec`, 174,029) |

Before the merge, on the merge result: unit tests 378/378, data guard passed.

The tag `prod-before-stage3` → `2e9399c` and the documentation commits were pushed before `main`.

## Checks on the live site after deployment

| Check | Result |
|---|---|
| Manifest | `0bec690c`, 173,434 |
| `banned.json` | byte-identical to the reviewed build |
| Name files that could hold the 128 Class B and 13 Release B names (78 files) | byte-identical to the reviewed build, which contains none of those names |
| Browser suite (`e2e/live.py`) | 488/488 |
| Live-lookup safety (fixture pharmacy responses, no third party called) | 4/4 |
| Offline suite (`e2e/offline.py`), with the real service worker on the hosted site | 18/18 |
| Ban wording, EN/HI/MR, Check page | Class A (valdecoxib): government-notification wording with link. Class B (rofecoxib): CDSCO-list wording with link. Class C/D (chloral hydrate; nimesulide 200 mg dispersible): review notice. Paracetamol 650: no warning. "Don't stop suddenly" shown on every warning. |

Evidence: `docs/qa/evidence/LIVE-A-*.txt`.

## Rollback

The previous production deployment `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx` (`2e9399c`, data `540e8fec`) is still READY.

To roll back, promote it in Vercel (Instant Rollback). Then confirm the manifest shows `540e8fec` with 174,029 products. Details are in `split-release/rollback.md`.

Other recovery points:
- the tag `prod-before-stage3` (pushed);
- the bundle `stripwise-backups/stripwise-2026-12-17-pre-stage3.bundle` (verified 22 Dec).

No migration, environment-variable, API, service-worker or storage change was involved.

## Still outstanding (not changed by this release)

- Pharmacist and regulatory decisions: the decision sheet is all PENDING; Groups B and C are under review; the 13 Release B products are held; the nimesulide sustained-release and combination scope is open; S.O. 6091(E) legal effect (notification dated 29.12.2025, Gazette published 30.12.2025).
- D2-03: expectation unchanged; needs a reviewer decision.
- Native-speaker review of the Hindi and Marathi strings, including the four new ban strings per language.
- Real-world OCR accuracy has not been established; the photo set is development-only. Real-photo collection has not started.
- Current retail prices have not been independently verified. 2022 listed MRPs must not be presented as current prices. Duplicate-price and held-product adjudication is still outstanding.
- The offline failures seen between 10:27 and 10:48 on 22 Dec: cause unresolved and not reproduced since. The test-harness race in scenario 3 still needs fixing.
