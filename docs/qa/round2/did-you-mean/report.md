# "Did you mean…?": improved suggestions for misspelled brand names

Date: 22 December 2026. Branch `did-you-mean-improvements`, cut from `main` at `7bbb130`. Not merged or deployed.

This improves StripWise's own suggestions. Nothing is sent to Google or any other outside service: suggestions still come only from StripWise's own list of brand names. That list never contains banned or held products.

## What was missing

The development set, below, showed where the old version failed:

- **The first letter typed wrong**, missing, extra, or swapped with the second ("Xalpol", "alpol", "kCalpol", "aClpol" for "Calpol"): 0–4% found. The typo index is filed by first letter, so a slip there was never looked for (a documented known limit).
- **Two slips in a long name** ("azythrol" for "Azithral"): 8% found.
- **A generic found by a loose match** ("supimocin" matched mupirocin) switched brand suggestions off, so the brand meant ("Supirocin") was never offered.
- **Crowding:** several products sharing one lookalike name could push the name that was meant out of the top 10.

## What changed

| Area | Change |
|---|---|
| Data (`scripts/ingest/shards.ts`) | New **tail index**: every brand's first word without its first letter, mapped to its first letters and name files. 620 small files, `names/tail-<two letters>.json`, largest 51 KB. **Products, shards and digest `0bec690c` are unchanged** (173,434 products). |
| Lookup (`src/lib/shards.ts`) | For typed words of **5+ letters**, the four kinds of first-letter slip are looked up in at most 4 tail files. For words of **8+ letters**, two slips are also allowed, but only when few one-slip names exist. Each kind of slip has its own budget of name files. |
| Ranking | Fewest slips first. Then names that also have the other words typed ("alpol 650" puts **Calpol 650mg** first). Then slips later in the word before first-letter slips. One product per name comes before repeats. |
| Matching (`src/lib/searchIntent.ts`) | New `slipDistance` and `nearDistance`, used only for "Did you mean". `isNearMiss` and every other matcher, including photo reading, are **unchanged**. |
| Search page (`src/pages/Search.tsx`) | Brand suggestions are skipped only when a generic is named by the very word typed ("paracetamol"). A loose generic match no longer hides them. |

**Kept on purpose:**
- Suggestions stay under "Did you mean…?" with the existing warning: "These names only look like what you typed. Check the name and strength on your strip before choosing one." They are never presented as the answer.
- 4-letter words get no first-letter search, because short words have too many lookalikes.

## Results

**Development set** (`docs/qa/scripts/dym-eval.ts`):
- 300 brand words drawn at random with a fixed seed;
- typos of each kind generated from them;
- brands in the frozen search-safety set excluded, so that set stays held out;
- "Offered" means the brand meant is in the top 10 suggestions.

| Typo kind | Offered, before | Offered, after | Shown first, before | Shown first, after |
|---|---|---|---|---|
| letter changed (not the first) | 100% | 100% | 95.6% | 95.6% |
| letter missing (not the first) | 99.7% | **100%** | 87.1% | 87.1% |
| letter added | 100% | 100% | 99.3% | 99.3% |
| neighbours swapped | 100% | 100% | 98.3% | 98.3% |
| **first letter wrong** | 0% | **99.3%** | 0% | **91.7%** |
| **first letter missing** | 0% | **88.0%** | 0% | **73.6%** |
| **extra first letter** | 4.0% | **100%** | 4.0% | **97.0%** |
| **first two swapped** | 0% | **100%** | 0% | **88.9%** |
| **two slips, 8+ letters** | 8.3% | **98.6%** | 6.9% | **91.7%** |

- Almost every "first letter missing" miss is a 4-letter typed word ("side" for "Uside"), which is skipped on purpose.
- **Noise:** 200 made-up words get suggestions 5 times, the same as before (0.09 suggestions per word on average).
- **Cost:** a "Did you mean" search on a fresh page downloads about 170 KB uncompressed (6.8 files), against 105 KB before. Files are cached, and the search is still capped at 4 seconds.
- An earlier design that used whole-letter tail files cost about 490 KB and was rejected.

**Held-out and regression suites**, run on a local build of this branch:

| Suite | Before (`main`) | After |
|---|---|---|
| Frozen search-safety typos (held out, not used in development) | 56/60 | **59/60** |
| Hindi / Marathi search safety | 20/20, 20/20 | 20/20, 20/20 |
| Search 150-set, typos | 42/50 | **44/50** |
| Search 150-set, other lines; P0 banned variations; Stage 2 (prescription, release type, eye/ear/nose) | as validated | identical |
| Unit tests | 378 | **405** (27 new in `tests/did-you-mean.test.ts`; one existing file-count check widened for the tail files, see below) |
| Browser suite | 488/488 | 488/488 |
| Live-lookup safety | 4/4 | 4/4 |
| Offline | 18/18 | 18/18 |
| Journeys | 99/100 (D2-03) | 99/100 (D2-03, unchanged) |

**About the one remaining frozen-set fail, "Supimocin Ointment".** "Supirocin" is now offered under "Did you mean", but the generic **Mupirocin** ointment, the same ingredient, is shown first, and the test counts any other first answer as a fail. I left the test and the generic matching unchanged.

**Changed existing test.** `tests/round2-stage3.test.ts` checked that a typo search fetches at most 3 files. It now checks at most 3 files besides the tail index, plus at most 4 tail files. This is the intended new design; the change is commented in the test.

**Safety tests** (new):
- typos of all 13 Release B held names and of banned rofecoxib brands never suggest a held or banned product;
- a made-up word gets no suggestion;
- photo reading still uses the unchanged `isNearMiss`.

## Not done

- No first-letter search for 4-letter words (by design, see above).
- No phonetic or sound-alike matching (for example "f" for "ph"), and no three-slip matching.
- Typos inside generic (ingredient) names are handled by the existing generic search and are unchanged.
- Hindi and Marathi spellings of brand names are not covered.
- The suggestions were not tested with real users.

## Released (22 December 2026)

Merged and deployed on the user's approval ("Merge and deploy").

| Item | Value |
|---|---|
| Merge | `did-you-mean-improvements` fast-forwarded into `main`, `7bbb130` → **`a485de2`** |
| Before pushing | unit tests 405/405; data guard passed, digest `0bec690c` |
| Production deployment | **`dpl_5y5nS7k5QJJ9mmVZS7kTexHXYm11`**, READY, alias `stripwise-info.vercel.app` |
| Bundle | `index-CmULva_l.js`, the same as the preview `dpl_7pM4dxqNWjPa83AofEkRvorf9sHd` and the local build that was tested |
| Data | manifest `0bec690c`, 173,434 products, 2,787 name files; `banned.json` and sampled index files byte-identical to the build |

**On the live site:**
- frozen search safety: typos 59/60, Hindi 20/20, Marathi 20/20;
- browser suite 488/488; live-lookup safety 4/4; offline 18/18;
- search page: "alpol 650" and "kcalpol 650" put Calpol 650mg first, "ontair lc" puts Montair-LC first, "azythrol 500" offers Azithral, and "paracetamol" answers directly with no suggestions.

Evidence: `docs/qa/evidence/LIVE-DYM-*.txt`.

**Rollback:** promote the previous production deployment `dpl_4mfotDQpQUHYCzUZKMjdBsyzWPr2` (`7bbb130`, Release A). It has the same product data and no tail index.
