# Held rows: verification status (Round 2, Stage 3)

Four catalogue rows are **held back** (not searchable, not compared, not deleted) with reason
`NAME_COMPOSITION_CONFLICT`: the same maker lists the same brand name with two different active ingredients, so at
least one row's composition is wrong and the data can't say which. They stay held until a label is checked. They are
**not** restored to improve coverage, and nothing is merged or deleted automatically.

Source of all four rows: the A-Z Medicine Dataset of India (Kaggle, CC BY-SA 4.0, prices recorded about Nov 2022),
file `data/raw/indian_brands_catalog.csv`. Independent check: neither name appears in the two third-party
ground-truth datasets used for the Round 1–2 cross-checks, so **no independent source confirms either composition**.

| Product name | Manufacturer | Catalogue row (id) | Pack | Listed price (2022) | Composition in that row | Conflicts with | Source evidence | Required label verification | Final decision |
|---|---|---|---|---|---|---|---|---|---|
| Zextra 600mg Tablet | Dr Reddy's Laboratories Ltd | 249943 (id 249942) | strip of 10 tablets | ₹200 | Tolmetin 600 mg | row 251529: Amtolmetin Guacil 600 mg | catalogue only; no independent record | Composition panel of a Zextra 600 strip (photo of the actual pack), or Dr Reddy's product information | **Held** until verified |
| Zextra 600mg Tablet | Dr Reddy's Laboratories Ltd | 251529 (id 251528) | strip of 15 tablets | ₹200 | Amtolmetin Guacil 600 mg | row 249943: Tolmetin 600 mg | catalogue only | as above | **Held** until verified |
| N Clomi 100mg Tablet | Suremed Lifecare Pvt Ltd | 157976 (id 157975) | strip of 5 tablets | ₹225 | Enclomiphene 100 mg | row 159608: Clomiphene 100 mg | catalogue only | Composition panel of an N Clomi 100 strip, or the maker's product information | **Held** until verified |
| N Clomi 100mg Tablet | Suremed Lifecare Pvt Ltd | 159608 (id 159607) | strip of 10 tablets | ₹130 | Clomiphene 100 mg | row 157976: Enclomiphene 100 mg | catalogue only | as above | **Held** until verified |

## Why these are not simply two products

- **Amtolmetin guacil and tolmetin** are different substances (amtolmetin guacil is a prodrug of tolmetin), at the
  same stated strength, same name, same maker and the same price. One row is very likely a data-entry error, but which
  one can't be told from the data.
- **Enclomiphene and clomiphene** are different substances (clomiphene is a mixture of two isomers, one of which is
  enclomiphene). Same name, same maker, different pack sizes and prices: either two genuine products under one name
  (unusual) or one composition error.

Showing either as "the same medicine as" other products of its stated composition could compare a person's medicine
with a different substance, which is why they are held rather than shown.

## What happens after verification

For each name, the verifier records the composition printed on the actual pack (photo kept as evidence) and the date.

| Outcome | Action (needs your approval, documented with the evidence) |
|---|---|
| The label matches one row | That row is released; the other stays held, marked "composition contradicted by label" |
| The maker sells both (two genuine products) | Both rows released, each with its own composition; the search warning for shared names applies |
| The label matches neither | Both stay held; reported as a data error |
| No label can be obtained | Both stay held |

Status on 13 Dec 2026: **all four held; no label verification done yet.** Evidence: `docs/qa/evidence/R2S3-same-name-adjudication.txt`,
`docs/qa/evidence/R2S3-coverage-diff.txt`.
