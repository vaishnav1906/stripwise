# Hindi and Marathi review package (Stage 3)

**No native-language reviewer has approved any of this text.** Every Hindi and Marathi string in StripWise was
written by the developer and is shown in the app with that status. This package is for a native speaker of each
language (ideally one with pharmacy or health-communication experience) to check.

File: `language-review-package.csv` (UTF-8; opens in Excel or Google Sheets).

| | Count |
|---|---:|
| Rows in the full translation sheet (`language-review.csv`) | 587 |
| of which internal metadata the app never shows (`_language`, `_reviewNeeded`): excluded here | 2 |
| **User-visible strings to review** | **585** |
| of which **SAFETY** (bans, prescription status, cautions, prices being old or unverified, interchangeability, medical advice) | **117** |
| added in Stage 3 (photo, price labels, offline note, shared names, single-drug bans, About/Coverage/print/live pages…) | 150 |

The rows are sorted with all 117 SAFETY strings first, grouped by screen. Each row has the English source, the
current Hindi and Marathi text exactly as the app shows it today (regenerated from `src/locales/*.json` on
13 Dec 2026), and empty columns for the reviewers.

## How to review

1. Read the English, then the translation, as a patient would see it on a phone in a pharmacy.
2. Write `OK`, or the corrected text, in your language's column.
3. For SAFETY rows, the meaning must be exactly the same as the English: a ban stays a ban, "not interchangeable"
   stays absolute, "prescription only" stays prescription only, a historical price must not read as today's price,
   and nothing may sound like medical advice. Mark `meaning changed? = Y` if the current translation weakens,
   strengthens or changes the meaning.
4. Keep `{placeholders}` (for example `{notification}`, `{month}`, `{name}`) exactly as they are; they are filled in by
   the app. Keep medicine names, strengths, "MRP", "PMBI", "CDSCO", "NPPA" and "StripWise" in English.
5. Return the sheet with the reviewer's name (or role), language and date.

Until a review comes back, the app keeps showing the developer-written text and these strings stay listed as
unreviewed in the scorecard.
