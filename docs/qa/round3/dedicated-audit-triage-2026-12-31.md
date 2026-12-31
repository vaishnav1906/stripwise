# Triage of the dedicated audit of 31 December 2026

Source: `external-dedicated-audit-2026-12-31.md`. Checked on the live site (batch 10A, `d9c9998`) and in the data. Nothing is fixed yet.

## Found while checking, and worse than anything in the audit

**Insulin mixtures of 40 IU/ml and 100 IU/ml are listed together as "exactly the same composition".** The source gives a mixture only
its proportions ("30 % + 70 %"), so the strength per ml is not in the composition the app compares. The page of Recosulin M 30
100IU/ml lists Mixulin 30/70 40IU/ml first, "₹27.12 less per millilitre (74%)", and the pharmacist's card offers it. The two differ
2.5 times in strength and need different syringes. The caution "Ask your doctor before switching brands" is shown, but the claim
beside it is false.

- 4 groups hold both strengths: 29 products. In two of them, 4 products state no strength in their names.
- 5 more groups of mixtures state no IU in the composition, though all their names agree.
- No other single-ingredient group whose names give a strength per ml mixes strengths (paclitaxel differs only by rounding).

## The audit's points

| Point | Finding |
|---|---|
| P0: Thyronorm and Januvia "not on the schedules by name" | The sentence is true for our transcription of the schedules. But as a headline under "Can I buy it myself?" it can read as permission, and it covers 35,092 products (itraconazole, rosuvastatin, escitalopram too). Whether each needs a prescription is for a reviewer; the headline can be made cautious without deciding that |
| P0: Asthalin inhaler | **Confirmed.** "asthalin inhaler" says "No exact match", offers acebrophylline and loratadine first, and shows Asthalin last. "budecort inhaler" fails the same way. Check my strip has no inhaler in its list, though it understands the word when typed |
| P1: insulin pens, needles, syringes shown as tablets | **Confirmed, and wider.** The form is "tablet" whenever none is recognised: about 100 products, among them the Biosulin 30/70 cartridge, the Byetta and Folisurge pens, Jan Aushadhi's glargine pen, needles, a blood pressure instrument, soap, honey and an intrauterine device. Byetta, an injection, gets "check the label" instead of "Needs a doctor", and shop links |
| P1: "Save 79/83%" compares 2022 with 2026 | **Not so on these pages.** Dolo 650 with Anglopar and Januvia with Sitason are both Nov 2022 prices, and the page says so below the figure. The large figure itself has no date |
| P1: "dol" 9 against 39 | Dolo comes third since batch 9A |
| P1: Dolo 500 before 650 | Deliberate: strengths run from low to high |
| P1: 100 a day, once confirmed | It brings back the cost only, never a saving (batch 6A; `amounts.py` 46/46) |
| P2: combinations after "metformin sr" | Plain metformin comes first, then combinations |
| P2: "डोलो" | Not searched, and the page says so. Owner's decision |
| P2: "Opthalmic", outliers, duplicates; regression 8/14 | Known: the source data, and the live lookup being off on purpose |
| Monthly cost on product pages | Not there; it is in My medicines and on official medicines' pages. A feature, not a fault |

**Offline.** While finishing the live suites, one offline check failed once (`batch10a-report.md`, last section). A saved file can be lost when
the signal drops while it is fetched again: to fix in the next batch.
