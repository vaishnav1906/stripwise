# Release A: change list

Release A is branch `round2-stage3-release-a` (cut from `round2-stage3` at `6704d3f`, which contains `6dc4b4c` plus
documentation only), with one release commit on top. Production (`2e9399c`, data `540e8fec`) is unchanged.

**How the split is made.** Release A contains **all Stage 3 code**. The regulatory split is made in **configuration
and data**, not by leaving commits out:

- `data/curated/banned-singles.json`: each rule labelled group A/B/C and evidence level; only group A says "banned";
- `data/curated/held-pending-verification.json`: the Release B product hold list.

`architecture.md` explains why this is the safer way.

| # | Change | Commits | Main files | Depends on | Regression tests | Depends on an unresolved regulatory rule? | Separable? |
|---|---|---|---|---|---|---|---|
| 1 | Typo search via a per-letter index; parallel fetches; skipped when a generic answers; 4 s budget | `1479004` | `scripts/ingest/shards.ts`, `src/lib/shards.ts`, `src/lib/shardTypes.ts`, `src/lib/searchIntent.ts`, `src/pages/Search.tsx` | the data build (typo-*.json files) | `round2-stage3.test.ts` S3-2; frozen search-safety 100; Stage 2 search 150; latency set | no | code yes; needs the rebuilt data |
| 2 | Part-word fallback rule ("N Clomi 100" no longer lists clomipramine) | `6dc4b4c` | `src/lib/search.ts` | none | `round2-stage3.test.ts` (part-word) | no | yes |
| 3 | Shared-name warning with maker; same-maker name conflicts held | `1479004` | `scripts/ingest/pipeline.ts`, `shards.ts`, `src/pages/Search.tsx`, locales | data build | S3-1 tests; held-row check | no (data identity, not law) | needs data |
| 4 | Price status on every price; mixed-date note; badge only within one kind; spoken caveat | `275c39d`, `6ebaf0e` | `src/lib/priceStatus.ts`, `compare.ts`, `speech.ts`, `components/TierView.tsx`, locales | none | S3-3 tests; frozen prices-200; `phase2`/`speech` tests | no | yes |
| 5 | Duplicate-price range warning (no rows deleted) | `275c39d` | `src/lib/priceStatus.ts`, `compare.ts`, `TierView.tsx` | 4 | S3-4 tests | no | with 4 |
| 6 | Photo: brand found among exact-composition products from any word; **price-based confirmation removed**; extra passes; choose-from-few; unclear-photo tips | `a16b809` | `src/lib/stripText.ts`, `src/pages/Photo.tsx`, `src/lib/readPhoto.ts` | name index (`isBrandWord`, item 1) | S3-5 tests; photo development set; e2e photo checks; journeys D7 | no | with 1 |
| 7 | Photo: sparse-text pass for big brand headings (D7-02); engine notices silenced | `36091c0`, `4d826a9` | `src/lib/readPhoto.ts` | 6 | e2e photo checks; journey D7-02 | no | with 6 |
| 8 | Wrong-brand safeguards: ingredient names and other brands' own names never count as a misread | `36091c0`, `5235041` | `src/lib/stripText.ts`, `src/lib/shards.ts`, `src/pages/Photo.tsx` | 1, 6 | S3-5 tests (Etformin, Etorvas CV) | no | with 6 |
| 9 | Offline note on every page; offline scenario suite | `6ebaf0e` | `components/OfflineNote.tsx`, `Layout.tsx`, `e2e/offline.py` | none | offline 9 × 2 scenarios | no | yes |
| 10 | Remaining UI text translated (Hindi/Marathi unreviewed) | `e2d1039` and later | 9 components and pages, locales | none | i18n tests (same keys, placeholders, Devanagari) | no (needs native review) | touches the same locale files as every other change |
| 11 | Single-drug prohibitions, **group A only** ("banned"); groups B/C "under review" | `5e1aa5a` + release commit | `src/lib/banned.ts`, `scripts/ingest/banned.ts`, `gate.ts`, `types.ts`, `components/BannedWarning.tsx`, `data/curated/banned-singles.json`, locales | data build | `round2-stage3` single-drug tests; `release-a.test.ts`; P0 frozen sets | **group A only**; B/C held back from "banned" | via configuration |
| 12 | Release B products held pending verification (13 names, 15 rows) | release commit | `scripts/ingest/gate.ts`, `data/curated/held-pending-verification.json` | data build | `release-a.test.ts`; absence check; coverage diff | isolates the unresolved ones | via configuration |
| 13 | **Live lookup never compares a banned or under-review composition** (pre-existing gap, found during this split) | release commit | `src/components/LiveResults.tsx` | 11 | `e2e/live-lookup-bans.py` (4/4; production fails 3/4) | no | yes |

Not in the app (documentation and QA only): validation sets, evidence, reviewer packages, scripts under `docs/`.

## What changed from `round2-stage3` to Release A

| Item | Stage 3 (`6dc4b4c`) | Release A |
|---|---|---|
| R07 chloral hydrate | banned | under review (group B: "as a drug" undefined); 0 products |
| R23 penicillin skin/eye | banned for ointment, cream, eye drops | banned for **ointment** only (as worded); cream and eye drops under review (new R30); 0 products |
| Nimesulide 200 mg DT (4), MD (2), Biogat Oral Drops (1) | listed, not compared | **held** (Release B) |
| Gatilox DF, Gatisafe, Nam Safe, Nano | held as banned (R24/R26) | held as **pending verification** (Release B) |
| Zextra 600mg (2 rows), N Clomi 100mg (2 rows) | held (name conflict) | held (pending verification) |
| Live lookup of a banned / under-review composition | shown with any official generic and saving | ban or review notice shown instead |
| Products | 173,441 | **173,434** (data `0bec690c`) |
