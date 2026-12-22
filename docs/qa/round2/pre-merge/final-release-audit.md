# Release A: final pre-merge audit

Date: 22 December 2026. This audit is a check only. Nothing was merged, deployed, promoted or pushed, and no production setting or data was changed. The only commit is a local documentation commit.

**Conclusion (revised 22 Dec, after the offline investigation in section 6a): READY FOR MERGE REVIEW**, with one disclosed open point.

- The offline suite failures seen between 10:27 and 10:48 did not recur. The same build passed 18/18 in 32 full runs afterwards, including runs under heavy CPU load and with the API server running.
- Their exact cause was not identified, and that is recorded as UNRESOLVED.
- Technical readiness is not regulatory, clinical or language approval (section 9).

*First conclusion, before the investigation (kept as written):* NOT READY. Every safety check passed, but the offline suite, expected 18/18, failed intermittently on the release build and the cause was not established.

Status labels: **PASS** means checked in this audit, today. **FAIL**, **BLOCKED**, **UNRESOLVED** and **NOT TESTED** mean what they say. Nothing is marked PASS on the strength of an earlier run.

## 1. Release identity

| Item | Expected | Found 22 Dec | Status |
|---|---|---|---|
| Branch | `round2-stage3-release-a` | checked out; working tree clean | PASS |
| Application commit | `2993163` | `origin/round2-stage3-release-a` = `2993163`; local tip `91d2897` adds documentation only (`git diff 2993163 HEAD` outside `docs/` is empty) | PASS |
| Protected preview | `dpl_6mBGUDfVwCizWqUZagN3bDANGveL` | READY, target preview, commit `2993163` (Vercel API) | PASS |
| Preview bundle | (none) | `index-CJVVS2ZH.js`, byte-for-byte the same name as a fresh local build of `2993163` | PASS |
| Data digest | `0bec690c` | preview manifest `0bec690c`; local `guard-data` `0bec690c` | PASS |
| Product count | 173,434 | preview manifest 173,434 | PASS |
| Preview `banned.json` | (none) | identical to `2993163`'s file (`cmp`) | PASS |

## 2. Changes since the previous checklist (17 Dec)

| Commit | Content |
|---|---|
| `2993163` | Class A/B ban wording, in EN, HI and MR; `evidence` copied into `banned.json`; 32 new unit tests. No rule, hold or shard change. |
| `91d2897` | `wording-correction-report.md` (documentation) |
| this audit | `final-merge-checklist.md` updated; this file; evidence `RF-*`, `RF-offline-rerun1..6`, `PROD-offline-rerun1..3` |

## 3. Updated checklist references

`final-merge-checklist.md` now opens with a "Current release candidate (updated 22 Dec)" table. It shows commit `2993163`, preview `dpl_6mBGUDfVwCizWqUZagN3bDANGveL`, digest `0bec690c` and 173,434 products, and gives the merge plan.

The 17 Dec content is kept and labelled as the 17 Dec record. That includes section 1, which still reads `1fbe39a` and `ed76586` because that was true on 17 Dec. The reviewer decisions, backup, tag and rollback sections are unchanged. **PASS**

## 4. Regulatory date investigation: S.O. 6091(E)

There are two sources, both re-read today:

1. **CDSCO.** The data cites the notification as "S.O. 6091(E) dated 29.12.2025". The source is CDSCO's gazette-notification listing, whose file name is `2025.12.29_ S.O. 6091(E)_Notification regarding Nimesulide…pdf`. The evidence register records that CDSCO's index shows a release date of 2025-Dec-30. The 1 Feb 2024 consolidated list predates this notification and does not include it.
2. **The gazette PDF.** This is the copy CDSCO hosts at that address, downloaded on 17 Dec with approval; SHA-256 begins `92a16948b9b61de7`. Its text reads:
   - Masthead: "THE GAZETTE OF INDIA : EXTRAORDINARY … PART II—SEC. 3(ii) … No. 5891 … NEW DELHI, TUESDAY, DECEMBER 30, 2025/PAUSHA 9, 1947"; publication ID `CG-DL-E-30122025-268922`.
   - Notification heading: "New Delhi, the 29th December, 2025. S.O. 6091(E).—Whereas the Central Government is satisfied …"; file reference `F. No. X.11035/100/2024-DRS`.
   - Digital signature of the Controller of Publications: "Date: 2025.12.30 19:46:32 +05'30'".

**Finding.** The two dates refer to different events. 29 December 2025 is the date of the notification itself. 30 December 2025 is the date the Gazette Extraordinary was published. The notification prohibits sale "with immediate effect". It does not say whether that runs from signature or from publication, and I make no interpretation of when it took legal effect. Classification: **resolved as a citation question (two events). The legal-effect question is not answered and is for the reviewer.**

**Recommendation for the user-facing notice.** Keep 29.12.2025. The notice cites the notification ("S.O. 6091(E), date"), and every other rule in the app is cited by its notification date in the same way (for example G.S.R. 510(E), 28.07.2005). If the reviewer wants both shown, a possible wording is "S.O. 6091(E) dated 29.12.2025, published in the Gazette on 30.12.2025". Nothing was changed; any change needs your approval.

The 17 Dec wording report called this a "discrepancy". It is not one: both dates are correct for what they describe.

## 5. Hindi and Marathi review status

Checked today against `src/locales/*.json` and `review-package/language-review-package.csv`:

| Check | Result |
|---|---|
| All changed safety strings listed (`banned.singleTitle`, `banned.singleText`, `banned.listTitle`, `banned.listText`) | Yes. All four, priority SAFETY, with HI and MR text identical to the shipped files. **PASS** |
| Each marked awaiting native-speaker review | Yes ("AWAITING NATIVE-SPEAKER REVIEW"); reviewer columns empty. **PASS** |
| Any string marked approved | None. **PASS** (no approval claimed) |
| Class A, B and C/D distinct | A: the government notification is the subject ("सरकारी अधिसूचना … प्रतिबंध लगाती है" / "सरकारी अधिसूचनेनुसार … बंदी आहे"). B: CDSCO's list is the subject, and the text says StripWise did not examine the notification. C/D: "may fall under" ("में आ सकती है" / "येऊ शकते"). On the preview, each class rendered its own title in all three languages. **PASS** (developer check; not a native-speaker review) |
| No stronger certainty than the English | B in HI and MR keeps "listed" and adds the "not examined" sentence. C/D keep "may". A matches the English. **PASS** (developer check) |
| "Don't stop a medicine suddenly" kept | Present in the A, B and C/D texts in EN, HI and MR. On the preview, every warning shown contained it. **PASS** |
| Native-speaker approval | Not obtained. **UNRESOLVED** |

**Checklist for the language reviewer**, for each of the four keys in Hindi and in Marathi:

1. Does the Class A title say the *government notification* prohibits the medicine, and nothing stronger?
2. Does the Class B title say only that *CDSCO lists* it as banned, without implying StripWise or a gazette confirmed it?
3. Does the Class B text clearly say StripWise has *not itself examined* the notification?
4. Does the review notice (C/D) still read as "may fall under; not decided"?
5. Can a reader tell the three apart without the English?
6. Is the "don't stop suddenly; ask your doctor or pharmacist" instruction clear and complete?
7. Are notification numbers, dates and quoted wording left exactly as they are?

Record OK or a correction, and whether the meaning changed, in the CSV columns.

## 6. Regression results (22 Dec, fresh build of `2993163`)

The suites ran against a local build of `2993163`. Its bundle matches the preview's bundle, and the preview serves the same data files. Playwright can't open the protected preview without a bypass token, which I don't use, so the preview itself was checked separately in the browser pane (section 7).

| Suite | Expected | 22 Dec result | Status |
|---|---|---|---|
| Unit tests | 378/378 | 378/378 | PASS |
| Type check, build | (none) | clean | PASS |
| Data guard | `0bec690c` | `0bec690c`, 173,434 | PASS |
| Browser suite | 488/488 | 488/488 | PASS |
| Live-lookup safety | 4/4 | 4/4 | PASS |
| P0 banned variations | 172/176, controls 70/70 | 172/176, 70/70 (identical lines to 17 Dec) | PASS |
| Stage 2 (prescription status 123/127, release type, eye/ear/nose rule) | as validated | identical | PASS |
| Search safety | typos 56/60, Hindi 20/20, Marathi 20/20 | identical | PASS |
| Search 150-set | as validated | identical | PASS |
| Journeys | 99/100, D2-03 failing | 99/100; D2-03 fails, expectation unchanged | PASS (D2-03 itself UNRESOLVED) |
| **Offline scenarios** | **18/18** | 18/18 in only 2 of 7 runs between 10:27 and 10:48; then **18/18 in 32 of 32 full runs** (section 6a) | **PASS** now; the 10:27–10:48 failures are UNRESOLVED |

### Offline: what happened

The first run gave 17/18. I re-ran it unchanged six more times, and ran it three times against the production build (`2e9399c`, served locally) for comparison:

| Build | Runs | Results | Failing scenarios |
|---|---|---|---|
| Release A `2993163` | 7 | 17, 17, 17, 18, 17, 18, 16 | **4 "network back"** in 3 runs (stuck more than 10 s, or "We couldn't load the medicine list" after the network returned); 8 "repeated searches offline" in 2 runs; 9 "switching online/offline" in 1 run |
| Production `2e9399c` | 3 | 16, 15, 16 | 2 "saved data offline: no offline note" every run (the known production gap that Release A fixes); 8 in 1 run |
| Release A, 17 Dec (`RA-offline`, `RW-offline`) | 2 | 18, 18 | none |

**What this shows.**

- Scenario 8 also fails intermittently on production, so it looks like timing flakiness in the test or environment rather than a Release A change.
- Scenario 4 failed only on Release A (3 of 7 runs today, 0 of 2 on 17 Dec) and never on production (0 of 3). Those samples are too small to prove a regression. But Release A does change the offline data path: `src/lib/shards.ts`, `src/lib/search.ts`, `src/pages/Search.tsx` and the new `OfflineNote`. So a real intermittent failure to recover once the network is back cannot be ruled out.
- The failure mode is a stuck spinner or a "couldn't load" message. No wrong medicine, price or missing warning was shown.

**Exact cause: not established.** I did not change the test or its expectations. **Blocker:** find the cause of the scenario 4 failures. Either it is a test-timing artefact, which can be shown by repeated runs with diagnostics, or it is a recovery bug in the Stage 3 loader changes, which would need a fix, a new preview and re-validation.

## 6a. Offline investigation (22 Dec, after the audit)

The full log is in `docs/qa/evidence/RF-offline-investigation.txt`. The scripts are `docs/qa/scripts/offline-diag.py`, `offline-scenario4-replay.py` and `reconnect-probe.py`. The diagnostic script is a copy of `e2e/offline.py` that adds request and console logging. The test itself, its scenarios and its pass criteria were **not** changed.

| Run | Build | Result |
|---|---|---|
| Scenario 2→5→8→4 replay, mobile, run in isolation | Release A | 8/8 pass (0.1 s each) |
| Instrumented full suite (logs dumped on any failure) | Release A | 17/17 runs at 18/18; no failure to log |
| Unmodified `e2e/offline.py` | Release A | 6/6 runs at 18/18 |
| Under heavy CPU load (16 busy processes, 16 cores) | Release A | 4/4 runs at 18/18 |
| Same load | Production | known scenario 2 gap only; 3 runs crashed in scenario 3 (see below) |
| With the local API server running, as during the failing window | Release A | 5/5 runs at 18/18 |
| A data file fetched the instant the network returns, through the service worker | Release A, production | 60/60 and 60/60 succeeded |

**What is known**

- The failures were confined to one 21-minute window (10:27–10:48). Over the rest of the day, the identical build (same bundle `index-CJVVS2ZH.js`, same data) passed 32 full runs in a row.
- In the same window, production also had a failure outside its known gap (scenario 8, "4/5 settled").
- Nothing I could vary reproduced the failures: CPU load, the API server, isolation, or the moment of reconnection.
- Release A's offline code paths (`shards.ts` loader, `Search.tsx`, service worker) behaved correctly in every run since.

**What is not known**

- What was different during that window. Candidates are other activity on this machine or in the browser at the time. I could not confirm any of them.
- **Exact cause: UNRESOLVED.** A rare Release A timing bug that shows up only under conditions I couldn't recreate is not ruled out. The evidence (32/32 afterwards, a production failure in the same window) points away from a code regression.

**Found along the way (test harness, not the app).** Under CPU load, scenario 3 can crash with Playwright's "Route.abort: Route is already handled!". This happens because the route handler calls `ctx.set_offline` itself. It is a pre-existing race in `e2e/offline.py`, seen here on the production build, and should be fixed in a later test-maintenance change. I did not change it.

## 7. Product isolation and live lookup, on the hosted preview (22 Dec)

| Check | Result | Status |
|---|---|---|
| Class A wording (valdecoxib) | EN, HI and MR show the government-notification title, notification, date, CDSCO link and "don't stop" line; `data-evidence=gazette` | PASS |
| Class B wording (rofecoxib) | EN, HI and MR show the CDSCO-list title, link and "don't stop" line; `data-evidence=consolidated-list` | PASS |
| Class C/D (chloral hydrate; nimesulide 200 mg dispersible) | EN, HI and MR show the review notice, no ban | PASS |
| Ordinary medicines (paracetamol 650, metformin 500, nimesulide 100) | no warning in any language | PASS |
| Class B held products (128) | names checked against the preview's served name files: the 78 files that could hold them are byte-identical to `2993163`'s files, and the local check (unit test) finds none of the 128 | PASS |
| Release B held products (13) | the same check; none present | PASS |
| Live lookup (fixture pharmacy responses; no third party called) | Rofica (B): ban, CDSCO wording. Valdecoxib brand (A): ban, gazette wording. Ladex 200 mg DT (held): review notice. Nimesulide + paracetamol DT (combination): ban. None of those compared. Calpol 650: compared. | PASS |
| Banned combinations | P0 suite 172/176 with controls 70/70, identical to before; live-lookup combination blocked; combination wording unchanged (unit test) | PASS |
| Search, photo, Check, alternatives | Held names are absent from the served name files, and the browser suite and journeys pass. The photo development set was not re-run today. | PASS (photo: NOT TESTED today) |
| Offline on the hosted preview | Service workers are blocked in the browser pane | NOT TESTED |
| Console | Only the service-worker registration error, which production shows the same way in this pane | PASS |

## 8. Production isolation and rollback (22 Dec)

| Check | Result | Status |
|---|---|---|
| `main` and `origin/main` | `2e9399c` | PASS |
| Production alias `stripwise-info.vercel.app` | `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx`, READY, commit `2e9399c` | PASS |
| Production data | manifest `540e8fec`, 174,029 products | PASS |
| Rollback deployment | the same deployment, READY | PASS |
| Tag `prod-before-stage3` | local, points to `2e9399c`; earlier tags unchanged | PASS |
| Backup bundle `stripwise-2026-12-17-pre-stage3.bundle` | `git bundle verify`: complete history; SHA-256 begins `7c98daf85ebdf389`, the same as 17 Dec | PASS |
| No migration or contract change | `git diff 2e9399c 2993163` touches no `vercel.json`, `package*.json`, `api/`, environment, service-worker or storage file, and no `localStorage`, `indexedDB`, `caches` or `/api/` code line | PASS |
| New production deployment | none created | PASS |

## 9. Remaining risks and unresolved decisions

- **Offline failures 10:27–10:48:** failures on both builds in one window that have not recurred in 32 runs since; cause not identified (section 6a). **UNRESOLVED (disclosed; not reproducible)**
- **Offline test harness race** in scenario 3 (section 6a): pre-existing; test-maintenance item.
- **No pharmacist or regulatory approval** has been obtained for the outstanding rule interpretations. The decision sheet is all PENDING; Groups B and C are under review; Release B has 13 names (15 rows); the scope of nimesulide sustained-release and combinations is open. **UNRESOLVED**
- **D2-03** (S.O. 2394(E) names dispersible tablets only; the journey expects a plain tablet to be banned): the expectation is unchanged and needs a reviewer decision. **UNRESOLVED**
- **Hindi and Marathi** need native-speaker review (section 5). **UNRESOLVED**
- **S.O. 6091(E) dates:** the citation question is resolved (notification 29.12.2025, publication 30.12.2025). When "immediate effect" begins is for the reviewer. **UNRESOLVED (legal effect only)**
- **OCR:** real-world accuracy has not been established. The photo set (18 synthetic images, plus 1 real photo and 13 edits of it) is a development set and cannot support a real-world accuracy claim. Real-photo collection has not started. **UNRESOLVED**
- **Prices:** independent verification of current retail prices is incomplete. Brand prices are 2022 listed MRPs and must not be shown or described as current prices. **UNRESOLVED**
- **Duplicate prices and held products:** the conflicting-price and held-product adjudication documented earlier is still outstanding. **UNRESOLVED**
- **Offline on the hosted preview** can't be tested in the browser pane (service workers blocked). **NOT TESTED**
- **The review notice** (C/D) has no source link (pre-existing).

No overall accuracy figure is claimed, and none of the suite percentages is one.

## 10. Recommendation

**READY FOR MERGE REVIEW** (revised after section 6a). Every technical and safety check passes in runs made today:

- the release identity matches;
- the wording is correct in three languages on the preview;
- all 128 Class B and 13 Release B products are excluded;
- live lookup blocks banned, held and combination products;
- banned-combination protection is unchanged;
- ordinary medicines are not flagged;
- offline passes 18/18 consistently (32/32 runs);
- production is untouched, and rollback and backup are verified.

**Disclosed for the release decision:** the cluster of offline failures between 10:27 and 10:48, with its cause not identified (section 6a).

**Technical readiness is not approval.** Regulatory and pharmacist review, the D2-03 decision, native-speaker review of Hindi and Marathi, real-world OCR accuracy and current-price verification all remain outstanding (section 9). Those are separate human decisions.

*First recommendation, before section 6a (kept as written):* NOT READY, because the offline suite had not reproduced 18/18 and the cause was unknown.
