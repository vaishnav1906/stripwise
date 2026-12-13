# Stage 3 risk register (updated 13 Dec 2026, branch `round2-stage3` at `6dc4b4c`; production unchanged)

Severity: **High** = could lead a person to a wrong or banned medicine, or a misleading price claim; **Medium** =
misleading or confusing, with a safe fallback; **Low** = inconvenience. Status shows who or what must act.

| # | Risk | Severity | Current mitigation | Open action | Owner |
|---|---|---|---|---|---|
| R1 | The 29 single-drug rules were applied by the developer from official text; none has been checked by a qualified regulatory professional | High | each rule tied to its official entry; conservative "review" where wording is unclear; nothing deleted | reviewer decision on every rule (decision sheet) | regulatory reviewer |
| R2 | Some of the 584 held products may be held outside the notification because their source listing is wrong (Gatilox DF, Gatisafe "infusions" at an eye-drop strength; Nam Safe possibly swapped strengths) | Medium | flagged in the audit; still held (safe direction: not compared, not deleted) | pack-label checks | reviewer / data checker |
| R3 | Nimesulide: whether S.O. 6091(E) covers dispersible and mouth-dissolving tablets above 100 mg; whether S.O. 2394(E) covers plain nimesulide + paracetamol tablets; how to show the under-12 restriction | Medium | DT/MD 200 mg listed but not compared; plain combination compared; no under-12 note shown | legal interpretation (uncertainty report U1–U4) | regulatory reviewer |
| R4 | A photo of a banned single drug that is not in the official salt vocabulary reads as "couldn't read", not "banned" | Medium | typing it on the Check page shows the ban; banned products are not offered by search | extend the photo reader's vocabulary to restricted substances (Stage 4) | developer |
| R5 | No real-world photo accuracy: every photo figure is synthetic and exposed | High | photo results always ask the person to confirm; composition must match exactly; price never identifies | collect and label ≥100 real photos (workflow ready) | you / collectors |
| R6 | Brand prices are 2022 historical values; no current price is verified | High | every price labelled (official / checked / historical / unavailable); mixed-date savings say so; badge only within one kind | F-25: printed MRPs from real photos; NPPA ceilings only as a "check" flag | developer + data |
| R7 | Hindi and Marathi text (585 visible strings, 117 safety) is developer-written | Medium | English medicine names kept; package ready | native review | native reviewers |
| R8 | 4 held rows (Zextra 600mg, N Clomi 100mg) unverified | Low | held, not deleted | pack labels | reviewer |
| R9 | First-letter typos and Devanagari brand names are not found | Low | safe failure ("not in our list" / did-you-mean); never an unrelated medicine first | Stage 4 | developer |
| R10 | Offline behaviour and cold-load speed were verified only on a local build of the same code, not on Vercel itself (the protected preview can't be reached by the test browser) | Low | identical build; 18/18 offline scenarios locally | optional: a short unprotected test window, or test after merge | you |
| R11 | Stage 2 open items still awaiting the pharmacist: skin-antibiotic exemption (F-18), condition wording (F-20), disputed pairs | Medium | held conservatively as in Stage 2 | pharmacist review package | pharmacist |
| R13 | The data file copied from CDSCO's consolidated list differs from the gazettes in places (register D1–D13); 11 older gazettes (1983–2004) could not be found online, so those rules rest on the consolidated list alone | Medium | discrepancies documented; none changes a held product today | reviewer to accept the consolidated list or supply the gazettes; correct the data file after review | reviewer / developer |
| R14 | The rule loader picks each rule's official entry by the first substring match (e.g. 'fenfluramine' also occurs in 'Dexfenfluramine'); correct today only because of file order (register D11) | Low | verified by the review document's mapping | make the match exact (Stage 4; no code change in this review) | developer |
| R12 | Data source licences and attribution (Kaggle CC BY-SA) | Low | credited and share-alike notice in place | none | — |

Closed in Stage 3 (kept for the record): price used to identify photos (removed); wrong-brand photo offers
(Etformin, Etorvas CV: fixed and tested); part-word search answers (clomipramine for "N Clomi": fixed); single-drug
prohibitions not applied (applied; R1–R3 remain open on interpretation); typo search taking 7 s (now ≤1.5 s locally).
