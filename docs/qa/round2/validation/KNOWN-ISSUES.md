# Known issues in the frozen validation sets

The sets were frozen in commit f76be5a, before any fix, and are not edited afterwards. Errors found in them are
recorded here instead, and each report states them.

## banned-variations.json: 4 invalid positive cases (test-construction error)

The generator removed every bracketed qualifier from the notification's ingredient text
(`re.sub(r"\s*\(.*?\)", "", i)`). For two bans, that qualifier is what the ban is about:

| Notification | Official text | What the test case lost | Correct expectation |
|---|---|---|---|
| S.O. 4487(E) | "Metformin **(SR)** 500mg + Pioglitazone5mg" | "(SR)": the input became the immediate-release product | not banned (the ban is SR only) |
| S.O. 4412(E) | "Combi **kit** of 3 tablets of Serratiopeptidase (enteric coated 20000 units) + Diclofenac Potassium & 2 tablets of Doxycycline" | the kit and the enteric coating: the input became a single tablet with all three | not this ban (a kit of separate tablets) |

The affected cases are 2 per notification ("as notified" and "reversed order"), 4 in all. They are reported as
invalid, and the detection rate is given both with and without them.

## banned-variations.json: not fully blind

The first final run found two real matcher bugs: vitamin names with a number ("Vitamin D3", "K1") read as
strengths, and a leading "calcium" dropped from "calcium carbonate". Both were fixed, regression tests were added
(tests/round2-p0.test.ts), and the set was run again. The second run is therefore not a blind result for these
6 cases.
