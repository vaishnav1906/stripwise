# Release A: Class A / Class B ban-wording correction

Date: 17 December 2026. This implements the reviewers' decision that gazette-verified rules (Class A) and rules supported only by CDSCO's consolidated list (Class B) must not be worded the same way. It changes user-facing wording only. No rule, hold, product or data shard changed.

**Not done:** nothing was merged, pushed to `main`, deployed to production or promoted. Production is unchanged: `2e9399c`, data `540e8fec`, `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx`.

## Deployment

| Item | Value |
|---|---|
| Branch | `round2-stage3-release-a` |
| Commit | `2993163` (pushed to the branch only) |
| New protected preview | `dpl_6mBGUDfVwCizWqUZagN3bDANGveL`, `stripwise-i1eh6bzn7-vaishnav19naik-9484s-projects.vercel.app`, READY, target preview |
| Bundle | `index-CJVVS2ZH.js` |
| Data digest (served) | `0bec690c`, unchanged |
| Products (served) | 173,434 (170,537 brands, 906 chain, 1,991 official), unchanged |
| Data change | only `public/data/banned.json`: each single-drug rule now carries its `evidence` field. No shard or name file changed (`git diff ed76586 2993163` touches no other data file). |

The rule counts served by the preview are 7 banned/gazette, 17 banned/consolidated-list and 6 review, the same rules as before. This report is committed locally after `2993163` and is not pushed.

## Wording before and after

Class A (7 rules, gazette text read):

| | Before | After |
|---|---|---|
| EN title | This medicine is banned in India. | **Government notification prohibits this medicine.** |
| EN text | The Government of India has prohibited it ({notification}, {date}: "{wording}"), so it shouldn't be sold, and StripWise lists no alternatives or savings for it. Don't stop a medicine suddenly: ask your doctor what to take instead. | ({notification}, {date}: "{wording}") It shouldn't be sold, and StripWise lists no alternatives or savings for it. Don't stop a medicine suddenly: ask your doctor what to take instead. |
| HI title | यह दवा भारत में प्रतिबंधित है। | सरकारी अधिसूचना इस दवा पर प्रतिबंध लगाती है। |
| HI text | भारत सरकार ने इस पर प्रतिबंध लगाया है ({notification}, {date}: "{wording}"), इसलिए यह नहीं बिकनी चाहिए, … | ({notification}, {date}: "{wording}") इसलिए यह नहीं बिकनी चाहिए, और StripWise इसके विकल्प या बचत नहीं दिखाता। … |
| MR title | हे औषध भारतात प्रतिबंधित आहे. | सरकारी अधिसूचनेनुसार या औषधावर बंदी आहे. |
| MR text | भारत सरकारने यावर बंदी घातली आहे ({notification}, {date}: "{wording}"), त्यामुळे ते विकले जाऊ नये, … | ({notification}, {date}: "{wording}") त्यामुळे ते विकले जाऊ नये, आणि StripWise त्याचे पर्याय किंवा बचत दाखवत नाही. … |

Class B (17 rules, CDSCO consolidated list only). Before, these showed the Class A text above; the keys below are new:

| | After |
|---|---|
| EN title | **This medicine is listed by CDSCO as a banned drug.** |
| EN text | CDSCO's consolidated list of banned drugs cites {notification}, {date}: "{wording}". StripWise has not itself examined that notification. StripWise lists no alternatives or savings for it. Don't stop a medicine suddenly: ask your doctor or pharmacist. |
| HI title | CDSCO ने इस दवा को प्रतिबंधित दवाओं की सूची में रखा है। |
| HI text | CDSCO की प्रतिबंधित दवाओं की समेकित सूची में इसके लिए {notification}, {date}: "{wording}" का हवाला है। StripWise ने वह अधिसूचना स्वयं नहीं जाँची है। StripWise इसके विकल्प या बचत नहीं दिखाता। कोई दवा अचानक बंद न करें: अपने डॉक्टर या फ़ार्मासिस्ट से पूछें। |
| MR title | CDSCO ने या औषधाचा समावेश प्रतिबंधित औषधांच्या यादीत केला आहे. |
| MR text | CDSCO च्या प्रतिबंधित औषधांच्या एकत्रित यादीत यासाठी {notification}, {date}: "{wording}" असा संदर्भ दिला आहे. StripWise ने ती अधिसूचना स्वतः तपासलेली नाही. StripWise त्याचे पर्याय किंवा बचत दाखवत नाही. कोणतेही औषध अचानक बंद करू नका: तुमच्या डॉक्टरांना किंवा फार्मासिस्टना विचारा. |

Classes C and D (6 review rules) keep the existing neutral notice, unchanged ("Not compared while under review. This medicine may fall under a prohibition in India ({notification}) …").

Banned combinations (FDCs) keep their existing text, unchanged. They are outside the A/B single-drug split.

The notification number, the date and the CDSCO source link stay visible on Class A and Class B. The review notice shows the notification and date but never had a link; that is unchanged.

**Design choices:**

- The Class B text drops "so it shouldn't be sold" and says plainly that StripWise has not examined the notification. That way it states only what the list itself supports.
- The component uses the gazette wording only when a rule's evidence is exactly `gazette`. A single-drug rule with no evidence recorded gets the weaker CDSCO-list wording, so a missing field can never overclaim. A test covers this.

## Translation notes

The Hindi and Marathi strings were written by the developer, not literal translations, to keep three meanings apart:

1. **Prohibited under a government notification:** "सरकारी अधिसूचना … प्रतिबंध लगाती है" / "सरकारी अधिसूचनेनुसार … बंदी आहे". The notification is the subject.
2. **Listed by CDSCO as banned:** "CDSCO ने … प्रतिबंधित दवाओं की सूची में रखा है" / "CDSCO ने … प्रतिबंधित औषधांच्या यादीत समावेश केला आहे". CDSCO's list is the subject, plus an explicit sentence that StripWise did not examine the notification.
3. **Under regulatory review:** the existing "… में आ सकती है" / "… येऊ शकते" ("may fall under") text, unchanged.

All four changed or new keys in each language are marked **AWAITING NATIVE-SPEAKER REVIEW** in `review-package/language-review-package.csv`, priority SAFETY. The reviewer note asks the reviewer to check that the three meanings stay distinct. No native-speaker approval is claimed.

## Tests

| Suite | Before (Release A, `1fbe39a`) | After (`2993163`) |
|---|---|---|
| Unit tests | 346 | **378/378** (346 existing, all passing, plus 32 new in `tests/evidence-wording.test.tsx`) |
| Data guard | pass, `0bec690c` | pass, `0bec690c` |
| P0 banned variations (controls 70/70) | 172/176 | 172/176 |
| Stage 2 (prescription status 123/127, release type and others) | as before | identical |
| Browser suite | 488/488 | 488/488 |
| Live-lookup safety | 4/4 | 4/4 |
| Offline scenarios | 18/18 | 18/18 |
| Search safety (typos 56/60, Hindi 20/20, Marathi 20/20) | as before | identical |
| Search 150-set | as before | identical |
| Journeys | 99/100 | 99/100 (D2-03 still fails; expectation unchanged) |

The browser suites ran against a local build of `2993163`; evidence is in `docs/qa/evidence/RW-*.txt`. The summary lines of p0, stage2, offline, search-safety and search150 are line-for-line identical to the `RA-*` runs.

The 32 new tests check:

- the served rules carry 7 gazette and 17 consolidated-list banned rules and 6 review rules, matching the curated file rule for rule;
- in EN, HI and MR, every Class A rule renders the government-notification wording with its notification, date and CDSCO link;
- every Class B rule renders the CDSCO-list wording and never the Class A title;
- every Class C and D rule renders the review notice and no ban;
- a rule with no evidence falls back to the CDSCO-list wording;
- FDC bans keep their wording;
- all 128 Class B products are still under a banned Class B rule, and none of their names is in any served name file (with a positive control, so the check is not vacuous);
- 8 ordinary medicines, including nimesulide 100 mg, are not banned.

## Checks on the new preview

| Check | Result |
|---|---|
| Branch and commit | `dpl_6mBGUDfVwCizWqUZagN3bDANGveL`, built from `2993163` on `round2-stage3-release-a`, target preview |
| Digest and count | `0bec690c`, 173,434 |
| EN, HI, MR on the Check page | Valdecoxib (A): gazette wording with link. Rofecoxib (B): CDSCO-list wording with link. Chloral hydrate (C) and nimesulide 200 mg dispersible (D): review notice. Paracetamol 650: no warning. All three languages. |
| Live lookup (fixture pharmacy responses; no third party called) | Rofica (B): CDSCO-list ban. Valdecoxib brand (A): gazette ban. Ladex 200 mg DT (held): review notice. Nimesulide + paracetamol DT (FDC): ban. None of these compared. Calpol 650: compared. |
| Held names in served data | All 2,141 served name files fetched (0 failed): 0 of the 128 Class B names and 0 of the 13 Release B names present; positive control "Dolo 650 Tablet" present. |
| Search | "rofica" shows no product (only "Did you mean"); "ladex" shows other, unheld Ladex products only. |
| Console and network | A clean 11-page flow showed only the service-worker registration error, which production shows the same way in this pane (the pane blocks service workers). The 404s seen earlier came from my own probe for typo-index files that don't exist, not from the app. |
| Offline | Not testable in the pane (service workers blocked). The offline data is the same served files checked above; offline suite 18/18 locally. |

## Confirmation: nothing safety-related changed

- All 128 Class B products remain held (BANNED_SINGLE; the shards are byte-for-byte the same set, digest `0bec690c`) and appear on no comparison surface.
- No banned-single or banned-combination rule, no nimesulide restriction, no Release B hold, no D2-03 expectation and no matching logic was changed.
- `banned-singles.json` is untouched. The only rule-file change is that the build copies its existing `evidence` field into `banned.json`.

## Outstanding issues

- Hindi and Marathi wording awaits native-speaker review.
- **Date shown for S.O. 6091(E)** (nimesulide review notice): 29.12.2025, taken from the CDSCO list. The gazette copy read for the evidence register is dated 30.12.2025. This is pre-existing and appears only in the review notice; a reviewer should say which date to show.
- The review notice (Classes C and D) has no source link, as before.
- D2-03, the reviewer decision sheet (all PENDING), photo recognition limits and real-photo collection are unchanged from `final-merge-checklist.md`.
- The branch now has a new tip. If you approve merging, `final-merge-checklist.md` section 1 should read `2993163` (app) instead of `1fbe39a`, and preview `dpl_6mBGUDfVwCizWqUZagN3bDANGveL` instead of `dpl_AqQUek…`. Everything else in that checklist (tag, backup, rollback) still holds.
