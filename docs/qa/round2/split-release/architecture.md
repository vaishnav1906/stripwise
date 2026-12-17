# Architectural separation assessment

**Question:** can the verified Stage 3 improvements be released without the unresolved regulatory decisions, and can
the unresolved cases be kept out of every comparison route?

**Answer:** yes, but **not by separating commits**. Splitting by configuration and data on top of the full Stage 3
code is clean. Cherry-picking a subset of Stage 3 commits onto `main` is not, for the reasons below.

## Why commit-level separation is not clean

| Coupling | Detail |
|---|---|
| Shared files | `src/locales/en.json`, `hi.json`, `mr.json` are changed by 5 of the 10 Stage 3 code commits; `src/lib/stripText.ts` by 3; `src/pages/Photo.tsx` and `src/lib/shards.ts` by 2 each; `scripts/ingest/pipeline.ts` also carries the same-maker hold. Picking some commits would need hand-merged locale files that were never tested. |
| One data artifact | `public/data/` (shards, name files, typo index, banned rules, manifest digest) is generated in one build from every rule and every gate reason. It cannot be "partly" Stage 3; it must be rebuilt for whatever code is released. |
| Shared matching functions | `banFor` / `matchOne` (`src/lib/banned.ts`) serve combination bans, category reviews and single-drug rules; the gate (`scripts/ingest/gate.ts`) quarantines by all of them; the Check page, product page, photo page and (now) live lookup all call the same matcher. |
| Search and comparison | the typo index is built from the name files after the gate; photo brand matching (`isBrandWord`) reads the same index; comparison (`compareGroup`) depends on the group's `review` flag set by the gate. |
| Photo and price-status code | brand matching reads the price-status labels in the confirm card; the photo flow reads `group.review` to refuse brands for compositions under review. |
| Tests | `tests/round2-stage3.test.ts` covers several commits at once; the e2e suite expects the photo brand read (Stage 3 behaviour). |

Leaving the single-drug commit (`5e1aa5a`) out would also remove changes made in the same commit to `banned.ts`
(the one-ingredient rule path and route guard), `BannedWarning.tsx` (single-drug wording) and the locales, which later
commits build on. And it would leave production still listing rofecoxib, cisapride and the other banned drugs.

## The separation used instead

1. **All Stage 3 code ships** (it was regression-tested as a whole at `6dc4b4c`; Release A adds one commit).
2. **Regulatory scope is configuration:**
   - only rules labelled **group A** in `banned-singles.json` are `banned`;
   - groups B and C are `review`: never compared, neutral wording, no "banned" claim.
3. **Unresolved products are held by name and manufacturer** in `held-pending-verification.json`, ahead of any rule.
   They are not in any data file the app reads.
4. **Releasing or tightening a single rule or product later is a one-line data change plus a rebuild**, with tests
   pinning the current state (`tests/release-a.test.ts`).

## Isolation of Release B: every route checked

| Route into a comparison | How a Release B item is kept out | Verified by |
|---|---|---|
| Brand search (exact and prefix) | row quarantined → absent from name files | absence scan: 0 of 13 names in shards or name index |
| Typo / "did you mean" | typo index built from name files after the gate; it can only point to files that don't contain them | same scan |
| Generic search | generics come from the official Jan Aushadhi list only (no Release B item is a Jan Aushadhi product) | — |
| Product page and comparison tiers | not in any shard → no product page, never an alternative in another group | absence scan; coverage diff (0 joined) |
| Photo brand matching | brands are looked up in the composition's group (shards) → not present; `group.review` blocks brands for review compositions | photo development set |
| Check page (typed composition) | a banned or review composition shows only the notice, never matches | preview test (Stage 3), e2e |
| **Live lookup (pharmacy listings)** | **was not gated anywhere** (pre-existing). Now shows the ban or review notice instead of the official generic and saving | `e2e/live-lookup-bans.py`: 4/4 on Release A; production 1/4 |
| My medicines / print list | items are added from product pages, which they no longer have; already-saved items keep the name the person saved (no comparison is computed for an item without data) | — |
| Old cached data offline | the service worker fetches data network-first; a phone offline since before the release could still show its cached copy until it next goes online | known, low; same as any data release |

## Data-generation and build dependencies

- `npm run data -- --as-of=2026-12-09 --brands-as-of=2022-11` reads both curated files; `scripts/guard-data.ts` checks
  the result. Data digest for Release A: `0bec690c`.
- No new runtime dependency, no environment variable, no API change. The client code is the same for Release A and
  Stage 3 except `LiveResults.tsx`.
