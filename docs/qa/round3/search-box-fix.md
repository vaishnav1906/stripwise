# Fix: text typed while a search is opening was wiped

Date: 24 December 2026. Branch `fix-search-box`, cut from `main` at `0633675` (Batch 4B). Released the same day (below).

## How it was found

One of three live offline runs after Batch 4B failed scenario 8 ("repeated searches offline", 4 of 5 settled). `offline-investigation.md` had put this scenario down to test timing, "not fully proven", because no failure had been captured with the page's state. This time it was captured, and that explanation was wrong.

## What happens

| Time | Event |
|---|---|
| 501 ms | Enter: "telma 40" is sent, and the address changes |
| 511 ms | the next search, "zzzq", is typed |
| 514 ms | the results page appears **with a new search box** holding "telma 40"; "zzzq" is gone |
| 515 ms | Enter goes to the page, not the box: nothing happens |

- **App:** the box was recreated for every search (`key={q}` in `src/pages/Search.tsx`). Anything typed between Enter and the results appearing was lost. The gap is about 10 ms on this computer; a slower phone would take longer to draw the page (not measured).
- **Test:** `e2e/offline.py` accepts an offline message left from the *previous* search as "settled", so it types again within that gap. That is why it showed up there and only sometimes.
- **Not caused by Batch 4B:** a test that hits the gap every time fails identically on the release before it (8/16 on both).

## The fix

`src/components/SearchBox.tsx`: the box stays in place between searches. When a results page appears it takes over that page's search, unless something newer has been typed, which is kept. Unchanged: Back shows that page's own search, suggestions close, and the box gives up focus after a search so a phone's keyboard closes.

**Still so:** the first search from the home or a condition page moves to another page with its own box, so text typed in that instant is still lost.

## Tests

Final build `index-CdIUH0ll.js`, local, under the site's security policy.

| Suite | Batch 4B (`0633675`) | With the fix |
|---|---|---|
| **New:** typing while a search opens (`e2e/search-typing.py`) | 8/16 | **16/16** |
| Unit tests | 479 | 479 |
| P0; Stage 2; search safety; journeys (99/100, D2-03) | as validated | identical |
| Search 150-set | 60/60, 40/40, 45/50, 162/250, 158/162 | same scores and failures |
| Browser suite | 488/488 | 488/488 |
| Security-policy sweep; live-lookup safety; search race; pages offline | 21/21; 4/4; 16/16; 22/22 | the same |
| Offline (repaired test, below) | not run | 18/18 in 9 of 9 runs |

## The offline test, repaired (an existing test, changed on purpose)

Two faults in `e2e/offline.py` were making runs crash or misreport. Neither change loosens it: every scenario, expectation and time limit is the same.
1. **A leftover message counted as an answer.** Just after Enter, the previous search's offline message is still on screen, and the test took it for the new search's. An outcome must now still be there at the next look, 100 ms later. This fault also explains a 30-second crash seen once before: the test typed while the page was moving to "not in our list".
2. **The network switch broke when requests arrived together** ("Route is already handled"). Since Batch 4B a search asks for the first generic's brands at the same moment as the names, so this became common: 4 of 7 runs of the old test crashed on this branch, none of 4 on the 4A build. Every scenario reached before those crashes had passed. Each request is now failed exactly once.

Repaired test: 18/18 in 12 of 12 runs (9 with the fix, 3 on the Batch 4A build), with no crash.

Evidence: `docs/qa/evidence/ST-*.txt`.

## Released (24 December 2026)

- Approved by the owner ("Merge and deploy"). `main` fast-forwarded from `0633675` to `b15aaef`; data guard (digest `0bec690c`, 173,434 products) and 479 unit tests passed again before the push.
- Production deployment `dpl_yf1aQSRxsyU5wHAJGoi1SxwXY7h3`, READY, now serving stripwise-info.vercel.app, with bundle `index-CdIUH0ll.js` (the build tested locally and on the preview, `dpl_CrJBAt9sPFq1qyv4whm5yPMqZxPc`).

| Suite (live) | Result |
|---|---|
| Typing while a search opens | 16/16 |
| Batch 4B checks | 14/14 |
| Browser suite | 488/488 |
| Security-policy sweep | first run stopped (below); then 21/21 in 3 of 3 runs, nothing blocked |
| Live-lookup safety | 4/4 |
| Search race | 16/16 |
| Pages offline | 22/22 |
| Offline | 18/18 in 3 of 3 runs |
| Search safety | typos 59/60, Hindi 20/20, Marathi 20/20 (unchanged) |

- **One stalled page load, cause unknown.** The first security sweep stopped because `/search?q=Dolo 650` did not go quiet within 30 seconds. Nothing was reported blocked. It could not be reproduced: 144 further loads of that page (25 alone, 119 with five browsers at once) all finished, the slowest in 2.4 seconds. The stopped run is kept as `LIVE-ST-csp-sweep-stalled.txt`.
- Rollback targets: `dpl_3mrpnzQQQjasUNS8xPDkiXbWRWTR` (`0633675`), then `dpl_2QbH7HFYmPfzuBxbBnJYkry9q2Fd` (`a71682f`).

Evidence: `docs/qa/evidence/LIVE-ST-*.txt`.
