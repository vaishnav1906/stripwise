# The intermittent offline failures: investigation and fix

Date: 23 December 2026. Branch `fix-search-race`, cut from `main` at `524f0aa`. Not merged or deployed.

## Background

Since 22 Dec, the offline suite (`e2e/offline.py`) had been failing intermittently. Scenario 4, "network back", failed most often, and scenarios 3, 8 and 9 sometimes. On 22 Dec the failures could not be reproduced (`round2/pre-merge/final-release-audit.md`, section 6a). On 23 Dec they showed up often, on the live site and locally, and on the previous production build too (`R3B1-offline-ab.txt`).

## Scenario 4: a real bug in the app, now fixed

**Captured**, with the instrumented copy of the suite (`docs/qa/scripts/offline-diag.py`):

```
0.00 MARK before online: url /search?q=zzzq
0.01 RESP 200 /data/names/typo-z.json   <- the old search's last file arrives as the network comes back
0.02 NAV  /search?q=metformin%20500     <- the person's new search
0.02 NAV  /lookup?q=zzzq                <- ...replaced by the OLD search's "not in our list" page
```

**Cause.**
- When a search finds nothing at all, the search page redirects to the "not in our list" page using `<Navigate replace>`.
- That redirect is decided when the old answer is drawn on screen, but it is carried out a moment later.
- If the person starts a new search in between, the redirect still fires. Because it is a *replace*, it overwrites the new search's page.
- The person ends up on "zzzq isn't in our list" when they had searched for metformin.
- It takes a slow answer, typically a misspelt name on a poor connection or just after reconnecting, followed quickly by another search. **Real users can hit this**; it is not only a test artefact.

**Fix** (`src/pages/Search.tsx`):
- The redirect now runs only if the address bar **still** shows the same search.
- It also doesn't run if the search box holds something different, meaning the person is already typing a new search.
- Until then, the normal page stays, search box included, so nothing they have typed is lost.

**Proof.** `e2e/search-race.py` is a new deterministic test:
- the old search's data file is held back;
- the new search is typed;
- the old answer is released and Enter is pressed, with 0 to 120 ms between them;
- desktop and mobile, 16 cases.

| Build | Result |
|---|---|
| Previous production `a485de2` | **0/16**: every time the page was thrown back to `/lookup?q=zzzqx` |
| This fix | **16/16**: the new search is kept |

After the fix, scenario 4 did not fail in **31 full offline runs**: 9 plain runs and 22 instrumented ones (10 failure captures and 12 repeats).

## Scenarios 8 and 9: test timing, not the app (best evidence so far)

> **Correction, 24 December 2026:** for scenario 8 this conclusion was wrong. A captured failure shows a small app bug: text typed while a results page was opening was wiped. See `search-box-fix.md`. Scenario 9 has not been re-examined.

- They still fail now and then: 3 of the 10 plain runs after the fix. They also failed on the previous production build (`R3B1-offline-ab.txt`).
- The one captured failure of scenario 9 shows requests failing with `ERR_INTERNET_DISCONNECTED` **after** the test had switched the network back on. The browser's simulated offline switch reaches the service worker a moment late, and the test searches immediately.
- In 12 instrumented runs in a row after the fix there was no failure to capture.
- **Not fully proven:** the capture did not include the page state. I recorded these as "test timing, most likely" and changed nothing in the test.
- In every capture the app ended in a clear state: results, or "We couldn't load the medicine list" with a retry button. No wrong or misleading medicine information was shown.

**Also found (test harness, not the app):**
- **Scenario 3 race:** under load, scenario 3 can crash Playwright ("Route is already handled"), because its route handler switches the network itself (22 Dec, section 6a).
- **One full run crashed after 30 s:** the search box couldn't be filled during scenario 4 on mobile. It did not happen again in 32 later runs, so the page state at that moment is unknown.
- Both need a test-maintenance fix, separately.

## Regression (local build of `172a6b5`)

All results are identical to production `ca26587`:
- P0 banned variations; Stage 2 (prescription status, release type, eye/ear/nose rule);
- search safety (typos 59/60, Hindi 20/20, Marathi 20/20);
- the search 150-set;
- browser suite 488/488;
- live-lookup safety 4/4;
- journeys 99/100 (D2-03, unchanged).

Evidence: `docs/qa/evidence/FR-*.txt`.

## Released (23 December 2026)

Merged and deployed on the user's approval ("Merge and deploy").

| Item | Value |
|---|---|
| Merge | `fix-search-race` fast-forwarded into `main`, `ca26587` → **`172a6b5`** (this also brings the batch 1 release record that was waiting locally) |
| Before pushing | unit tests 416/416; data guard passed, digest `0bec690c` |
| Production deployment | **`dpl_BZBdzvrFhEf2eDJARysNWxNMVjkD`**, READY, alias `stripwise-info.vercel.app` |
| Bundle | `index-CaA1h_61.js`, the same as the preview `dpl_5grwWuDQ5M9hgwDuutkQEjeSGFuv` and the local build that was tested |

**On the live site:**

| Check | Before the fix (`ca26587`) | After |
|---|---|---|
| Search race test (`e2e/search-race.py`) | not yet written (the previous build fails 0/16 locally) | **16/16** |
| Offline suite | 18/18 in **1 of 5** runs | 18/18 in **5 of 5** runs |
| Browser suite | 488/488 | 488/488 |
| Live-lookup safety | 4/4 | 4/4 |
| Search safety | 59/60, 20/20, 20/20 | 59/60, 20/20, 20/20 |

Evidence: `docs/qa/evidence/LIVE-FR-*.txt`.

**Rollback:** promote `dpl_knVWmzLehGcSBCAppU9WDp1rpe3F` (`ca26587`).
