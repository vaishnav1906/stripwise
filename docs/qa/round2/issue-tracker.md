# StripWise Round 2: master issue tracker

**Baseline, checked 12 Dec 2026**

- Git: `main` = `e3b7751`. The working tree holds only the uncommitted Round 1 QA documents.
- Deployment: unchanged since Round 1. The live bundle `index-Ddzgvq40.js` and the live data digest `66f86d69` both match local.
- Fixes: none have been implemented.
- Every ID below was re-reproduced today, not assumed. Evidence:
  - `docs/qa/evidence/R2-reverify-code.txt` (script `docs/qa/scripts/r2-reverify.ts`)
  - `docs/qa/evidence/R2-reverify-live.txt`

Stage 1 (P0) results: `p0-stage-report.md`. Stage 2 (P1) results: `stage2-report.md` (not yet merged).

Status values: **OPEN** (reproduced, not fixed) · FIXED (fixed and verified) · NEEDS REVIEW (needs a pharmacist or regulatory opinion) · BLOCKED (needs something only the owner can supply).

| ID | Sev | Area | Re-check today | Status | Blocked on / needs |
|---|---|---|---|---|---|
| F-01 | P0 | Route equivalence | Denicol **ear** drop still grouped with Opticol, Bentocin, Andrecin and Ocuchlor **eye** drops. "Ciprofloxacin 0.3% Ear Drops" and "... Eye Drops" give the identical descriptor. | FIXED (stage 1) | |
| F-02 | P0 | Truncated combinations | A Rosutor Gold (20/150) group still has 2 ingredients (aspirin + rosuvastatin; clopidogrel missing) | FIXED (stage 1); Telmispa H in review package | Independent composition source for verification |
| F-03 | P0 | Specific bans | Syrup, infusion and "Chlorphenamine" variants all miss. 26 ofloxacin + ornidazole infusion products are live. | FIXED (stage 1) | |
| F-04 | P0 | Category bans | 13 haloperidol + trihexyphenidyl products are live and no rule matches | FIXED (stage 1); uncertain categories NEEDS REVIEW | Status of flupentixol + melitracen, B1+B6+B12 injection, and cinnarizine + dimenhydrinate: **NEEDS REVIEW** |
| F-05 | P0 | Schedule H Note 2 | Loteprednol and amikacin drops → "external-exempt" | FIXED (stage 1); wording NEEDS REVIEW | Rule wording for pharmacist sign-off |
| F-06 | P1 | Schedules | Hydroquinone cream → "unlisted" | FIXED (stage 1) | |
| F-07 | P1 | Schedules | Metoprolol succinate, isosorbide mononitrate and mycophenolate sodium → "unlisted". The montelukast key itself resolves to H, but the live journey D3-08 still shows "not listed", so the root cause needs re-diagnosing. Fluorouracil injection shows "injection"; topical fluorouracil still to check. | FIXED (stage 2); salt variants NEEDS REVIEW | |
| F-08 | P1 | Combination suffixes | Telmispa H is still in the single-ingredient telmisartan group | OPEN | Independent composition evidence for each suffixed product |
| F-09 | P1 | Release type | 126 products named "DR" or "delayed-release" are grouped as immediate (a broader pattern than Round 1's count of 114) | FIXED (stage 2); rules NEEDS REVIEW | |
| F-10 | P1 | Price outliers | A solvent-only vial is still in the docetaxel group. Merocare 250 is read as 250 units per vial. | FIXED (stage 2) | |
| F-11 | P1 | Devanagari search | "पैन 40" → Febuxostat Tablets 40mg | FIXED (stage 2) | |
| F-12 | P1 | Alias search | "ORS" → Orsacot 6mg (deflazacort) first | FIXED (stage 2) | |
| F-13 | P2 | Typos | "Relide" → Relidep first | FIXED (stage 2) | |
| F-14 | P2 | Translations | The Check page in Hindi is still English | FIXED for interface pages (stage 2); wording NEEDS REVIEW | Hindi and Marathi wording needs native-speaker or pharmacist review |
| F-15 | P2 | Offline | A new search offline still shows "Searching…" after 20 s | FIXED (stage 2) | |
| F-16 | P2 | Held-back coverage | 39,377 rows held back only as UNVERIFIED_COMBINATION | OPEN | |
| F-17 | P2 | Bad descriptors | 65 descriptors ≥10,000 mg. Unipuff SF shows salmeterol 50 mg. | OPEN | |
| F-18 | P2 | External-use over-warning | Mupirocin and fusidic acid → H | OPEN | Pharmacist sign-off |
| F-19 | P2 | Dependencies | 5 high, 4 moderate (`@vercel/node` chain) | OPEN | |
| F-20 | P2 | Condition wording | "take after food", "use for a few days only", "not in pregnancy" and "weekly or monthly" are still in conditions.ts | OPEN | **Pharmacist review** |
| F-21 | P2 | Photo brand confirmation | The Dolo 650 mock-up is still not offered for confirmation | PARTLY: fallback added; brand confirmation unchanged 9/20 | |
| F-22 | P3 | Rounding | The percentage is still computed from the rounded per-unit saving | FIXED (stage 2) | |
| F-23 | P3 | CSP | No Content-Security-Policy header | OPEN | |
| F-24 | P3 | Duplicates / no price | 83 duplicate rows, 285 products with no price | FIXED (stage 2) | |
| F-25 | P2 | Stale MRPs | The brand dataset is dated 2022-11 | OPEN | **Owner decision:** a newer licensed price source, or an explicit label |
| OCR-V | — | Real-photo validation | 1 real photograph | BLOCKED | **100+ genuine strip photos from the owner** |
| PHARM | — | Professional validation | No reviewer | BLOCKED | **A qualified pharmacist and a regulatory reviewer** |

## Stage 3 status (13 Dec 2026, branch `round2-stage3`, not merged)

| ID | Status after Stage 3 | Evidence |
|---|---|---|
| F-21 | Brand found from any word read among exact-composition products; price fallback removed; 0 wrong offers on development images. **Open**: no real-photo measurement (needs ≥ 100 photos); stylised "Dolo-650" heading still unread | stage3-report.md §2 |
| F-10 | Every price labelled official / checked / historical / unavailable; mixed-date savings say so; badge only within one kind. **Open (F-25)**: no current price source; NPPA lists approved, not yet used | R2S3-prices-200.txt |
| F-13 | Typo index: p95 7.3 s → 1.5 s (local, emulated mobile). First-letter slips not covered. Vercel measurement pending (protected preview) | R2S3-latency.txt |
| F-24 | 2 same-maker name contradictions held (4 rows), 67 homonyms marked; conflicting-price duplicates shown as a range, none deleted. **Open**: 300 duplicate pairs need an independent adjudicator | R2S3-same-name-adjudication.txt |
| F-15 | 18/18 offline scenario runs settle within 10 s; offline note on every page | R2S3-offline-local.txt |
| F-14 | All remaining UI text translated (147 strings, 43 SAFETY). **Open**: native review of all 584 strings | review-package/language-review.csv |
