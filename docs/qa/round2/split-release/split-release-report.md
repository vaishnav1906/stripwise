# Stage 3 split-release plan: report for your approval

**Status: PLAN ONLY. Nothing merged, deployed or cherry-picked into `main`; production unchanged** (`2e9399c`, data
`540e8fec`). Release A is branch `round2-stage3-release-a` (release commit `1fbe39a`, data `0bec690c`). No qualified
regulatory, pharmacist or native-language reviewer has reviewed anything in it.

Legend: **Verified** (tested, evidence attached) · **Partially verified** (tested with stated limits) · **Not tested**
· **Requires external review**.

## 1. Release A change list

Full table with commits, files, dependencies, tests, regulatory dependence and separability:
`release-a-changes.md`. In short, Release A ships every Stage 3 improvement:

- search speed and safety;
- photo segmentation, no price-based brand confirmation, and the wrong-brand safeguards;
- historical-price labels and duplicate-price warnings;
- shared-name warnings;
- offline note;
- translations;

plus:

- **single-drug prohibitions limited to group A rules**;
- **Release B products isolated** by an explicit hold list;
- **a fix for a pre-existing gap found during this work:** the live lookup showed banned compositions without any
  warning. Production does this today; Release A shows the notice instead.

## 2. Release B held-item list

`release-b-held-items.md`:

- **13 products (15 catalogue rows) held pending a label check or a reviewer:**
  - nimesulide 200 mg DT × 4 and MD × 2;
  - Biogat Oral Drops;
  - Gatilox DF and Gatisafe "infusions";
  - Nam Safe 200/100;
  - Nano 500/250;
  - Zextra 600mg × 2;
  - N Clomi 100mg × 2.
- **6 rules kept "under review"** (no product is called banned under them): R07, R25, R27, R28, R29, R30.

They are absent from every data file the app reads; isolation of each route is in `architecture.md`.

## 3. Regulatory evidence classification (all rules)

`rule-classification.md`. The 29 rules became 30: R23 (penicillin) was split so that only the ointment named in the
notification is banned, and creams and eye drops are under review (R30).

| Group | Rules | Products held in Release A |
|---|---|---:|
| **A**, gazette text read | R14 valdecoxib, R16 rosiglitazone, R17 cisapride, R18 sibutramine, R19 tegaserod, R24 gatifloxacin (systemic), R26 nimesulide >100 mg IR | **452** |
| **A (list)**, CDSCO consolidated list only (gazette not found online) | R01–R06, R08–R13, R15, R20–R23 | **128** (R13 rofecoxib 107, R15 rimonabant 9, R10 astemizole 6, R11 terfenadine 5, R08 fenfluramine 1) |
| **B**, clarification of form, route or identity | R07 chloral hydrate "as a drug", R25 gatifloxacin oral-route liquids, R30 penicillin creams / eye drops | 0 (under review) |
| **C**, legal interpretation | R27 nimesulide DT, R28 nimesulide MD, R29 human placental extract | 0 (under review; their products are in Release B) |

**Requires your decision:** whether "A (list)" evidence is enough to hold those 128 products in Release A. If not,
the alternative is to label those rules "review" in the configuration (one field each). Their products would then be
listed but never compared, rather than held.

## 4. Product coverage impact

| Compared with | Products | Left | Joined |
|---|---:|---:|---:|
| Production `2e9399c` (174,029) | 173,434 | **595** = 580 held by group A rules + 4 held by group A rules and the hold list + 11 held by the hold list only | **0** |
| Stage 3 `6dc4b4c` (173,441) | 173,434 | **7** (the 7 formerly "under review" products, now held) | **0** |

- **Held products absent from every data route:** of the 591 products in the regulatory impact sheet and the 13
  Release B names, **0** appear in any shard or name file. Absence scan done after the rebuild.
- **No held product reappears** and **none joins**.

## 5. Test results (Release A, local production build of `1fbe39a`; data `0bec690c`)

Every suite was run in full, and no failure is excluded. Evidence files are `docs/qa/evidence/RA-*.txt`.

| Check | Release A | Production / Stage 3 for comparison | Status |
|---|---|---|---|
| Unit tests | **346/346** (339 Stage 3 + 7 new in `tests/release-a.test.ts`) | 339/339 at `6dc4b4c` | Verified |
| P0 banned-combination frozen set | 172/176 (4 invalid cases), controls 70/70 | identical | Verified |
| Route-equivalence frozen pairs | 122/122, 28/28, 100/100, 21/21 | identical; one more pair has a member held back (Biogat Oral Drops, now Release B): 4 instead of 3 | Verified (coverage note) |
| NOTE 2 (eye/ear/nose prescription) | 56/56 | identical | Verified |
| Prescription classification (frozen) | 123/127 (3 invalid entries, 1 known miss) | identical | Verified |
| Release type (frozen) | 181/182 | identical | Verified |
| Banned combinations | as P0 above | identical | Verified |
| Single-drug rules included (group A) | unit tests: rofecoxib, gatifloxacin tablets, nimesulide 200 mg IR banned; DT under review; 100 mg, letrozole not; penicillin ointment banned, cream under review; chloral hydrate under review | — | Verified (rules themselves require external review) |
| Live lookup never compares a banned / under-review listing | **4/4** | production **1/4** (no warning shown) | Verified (fixture) |
| Browser regression suite | **488/488** | 488/488 at Stage 3 | Verified |
| 100 end-to-end journeys | **99/100**: the one failure is D2-03, the open regulatory question | 99/100 at Stage 3; production 98/100 | Verified |
| Offline scenarios (9 × desktop and mobile) | **18/18** | 18/18 | Verified |
| Search safety, frozen 100 | typo 56/60, Hindi 20/20, Marathi 20/20; no unrelated medicine first | identical | Verified |
| Stage 2 search set and held-out identification | Hinglish 60/60, abbreviations 40/40, typo 42/50 raw (35/35 in-data), identification 158/162 raw (162/162 adjudicated), coverage 162/250 | identical | Verified |
| Photo development set (synthetic + 1 real photo; not blind) | 16 correct, **0 wrong**, 5 none; no brand on any of 11 other images; 0 console errors | identical | Partially verified (not real-world) |
| Product coverage vs production | 595 left, 0 joined; every product that left is explained (section 4) | — | Verified |
| No held product reappears | 0 of 591 audited IDs and 0 of 13 Release B names in any data file | — | Verified |
| On Vercel itself | **Not tested** for Release A (the preview is protected; can be checked by hand with your sign-in, as for Stage 3) | — | Not tested |

**Disclosure:** the first journeys run scored 95/100. Four photo journeys failed with "file not found", because a
temporary-folder clean-up had deleted 26 of the 32 synthetic test images. The images were regenerated from their
seeded generator script; the checksum matches the original byte for byte. All 100 journeys were then re-run in full:
99/100. The images are now also kept in `stripwise-backups/qa-test-images` (outside the repo, since the set includes
your own Storvas photo).

## 6. Known risks

`../regulatory-review/stage3-risk-register.md` (R1–R14), plus these split-release specifics:

| Risk | Severity | Note |
|---|---|---|
| 128 products held on rules supported only by CDSCO's consolidated list | Medium | your decision (section 3) |
| The live-lookup fix changes what production shows for banned listings (adds a notice) | Low | tested with a fixture; the pharmacy text itself is unchanged |
| The release was not tested on Vercel itself by the automated suites (the preview is protected) | Low | as in Stage 3; the same build is tested locally; a manual preview check is possible with your sign-in |
| Offline phones keep cached data until next online | Low | same as any data release |
| Everything that needs external review is unchanged | — | 30 rule decisions, 13 product checks, 585 translations, real photos |

## 7. Architectural separation

`architecture.md`. Commit-level separation is **not clean**:

- locale files are shared by half the code commits;
- the data is one generated artifact;
- every route uses one ban matcher.

The plan therefore ships all Stage 3 code and separates the regulatory scope by **configuration**: rule groups, plus a
product hold list. This is testable, reversible by a one-field change, and isolates Release B on every route.

## 8. Rollback procedure

`rollback.md`:

- **Instant rollback:** promote `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx`. This restores code **and** data together, since
  the data is built into each deployment.
- **No migrations or environment variables** are involved.
- **Service worker:** unchanged, and fetches network-first.
- **Saved user data:** local-storage formats are unchanged.

## 9. Recommendation

**Ready for your decision once you've answered one question; I recommend approving Release A.**

1. **Decide the "A (list)" question (section 3).** My recommendation is to keep those 128 products held. The
   evidence is CDSCO's own published list of prohibited drugs and their current status, and holding a product removes
   it from comparison without deleting anything. A rule can be moved to "review" later with a one-field change if a
   reviewer disagrees. If you'd rather hold only gazette-verified rules, tell me and I'll switch the 17 "A (list)"
   rules to review and re-run the checks (5 of them affect products).
2. **Before merging:**
   - tag `2e9399c` as `prod-before-stage3`;
   - write a fresh repository bundle;
   - with your sign-in, open the Release A preview once for a short manual check (search, a banned check, a photo).
3. **Merge `round2-stage3-release-a`** (not `round2-stage3`) into `main` only on your explicit approval; then verify
   production (`0bec690c`, the 488 browser checks, live lookup).
4. **In parallel:** send `reviewer-decision-sheet.md` to a regulatory reviewer, and arrange the label checks. Release B
   items stay held until those come back; releasing any of them is a documented one-line data change.

This delivers the safety fixes now:

- the outright-banned drugs taken out of comparison;
- the live-lookup gap closed;
- the wrong-brand photo safeguards;
- price-age labels.

None of it decides the open legal questions (nimesulide DT/MD, the gatifloxacin products of uncertain route, the
placental-extract exceptions, chloral hydrate, penicillin creams).

### Still requires an external reviewer

- **Regulatory reviewer:** all 30 rule decisions, the 13 Release B products and the 10 related questions
  (`../regulatory-review/reviewer-decision-sheet.md`).
- **Pack-label checks:** the 9 identity questions (Gatilox DF, Gatisafe, Biogat, Nam Safe, Nano, Zextra × 2,
  N Clomi × 2) and the anomaly-flagged group A products.
- **Native speakers:** the Hindi and Marathi wording (585 strings, 117 safety).
- **Real photos:** for any real-world photo figure.
