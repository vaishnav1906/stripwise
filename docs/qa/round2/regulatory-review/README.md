# Stage 3 regulatory review package (13 Dec 2026)

Prepared as **evidence for a qualified Indian pharmaceutical regulatory professional**. StripWise does not claim
regulatory or pharmacist approval, and no decision in this package has been made by such a person. Branch
`round2-stage3` at `6dc4b4c` (preview data `b4a0f70a`); **production unchanged** (`2e9399c`, data `540e8fec`). Nothing has
been merged, deployed, released or deleted.

| # | Deliverable | File |
|---|---|---|
| 1 | Complete 29-rule regulatory review | `single-drug-rules-review.md` |
| 2 | Uncertainty report (the 4 "review" rules covering 7 products, plus nimesulide, Nano/Nam Safe, letrozole, mepacrine and other cases) | `uncertainty-report.md` |
| 3 | Impact spreadsheet (584 held + 7 under review) and its audit | `held-products-impact.csv`, `held-products-audit.md` |
| 4 | Official-source evidence register (37 entries, 18 sources, 13 discrepancies) | `evidence-register.md` |
| 5 | Reviewer decision sheet (all PENDING) | `reviewer-decision-sheet.md` |
| 6 | Hindi/Marathi review package (585 visible strings, 117 SAFETY) | `../review-package/language-review-package.csv` + `-README.md` |
| 7 | Real-photo collection package (workflow, 32-field template, freeze/split script) | `../real-photo-set/`, `../../scripts/real-photo-freeze.py` |
| 8 | Updated Stage 3 risk register | `stage3-risk-register.md` |

Evidence levels: 15 entries verified against the gazette text, 22 against CDSCO's consolidated list only (their
gazettes, 1983–2004 and G.S.R. 884(E), could not be located online), 0 unconfirmed. The audit script is
`docs/qa/scripts/r2s3-single-bans-audit.ts` (re-run it to regenerate the spreadsheet).
