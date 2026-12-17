# Rollback procedure for Release A

| | Value |
|---|---|
| Proposed production commit | the head of `round2-stage3-release-a` at the time you approve (currently the release commit `1fbe39a` plus documentation commits; the app and data are fixed by `1fbe39a`) |
| Proposed data digest | `0bec690c` (173,434 products) |
| Current production deployment | `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx` (commit `2e9399c`, data `540e8fec`, 174,029 products) |
| Previous (Stage 1) deployment, still available | `dpl_8qFSNYYwqGZrsptXPKqxn2WfNerK` (data `e3f93f8a`) |
| Tags | `prod-before-stage1`, `release-stage1`, `prod-before-stage2`, `release-stage2` (all pushed); a `prod-before-stage3` tag on `2e9399c` is to be created at release time |
| Repository bundle | `C:\Users\Admin\Documents\stripwise-backups\stripwise-2026-12-12-stage1.bundle` (a Stage 3 bundle to be added at release time) |

## Does a rollback restore both code and data?

**Yes.** The medicine data (`public/data/**`, including the manifest, shards, name files, typo index and
`banned.json`) is built into each deployment as static files. Promoting an earlier deployment serves that
deployment's code **and** data together. There is no database, migration or environment variable involved in
Release A.

## Procedure (on your instruction only)

1. Instant rollback in Vercel: promote `dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx` to production (dashboard → Deployments →
   the deployment → "Promote to Production" / "Instant Rollback", or `vercel promote dpl_4mjonBZbRS2iFx3iGbDaGbxKzPrx`
   from the linked project). This takes effect in seconds and needs no rebuild.
2. Verify: `https://stripwise-info.vercel.app/data/manifest.json` shows digest `540e8fec`; the home page shows
   174,029 products; run `python e2e/live.py https://stripwise-info.vercel.app` (expected 486/486 for the Stage 2 build).
3. Then, to keep Git in step, revert the merge on `main` (a revert commit, not a force-push), so the next push
   doesn't redeploy Release A.

## Cache considerations

- **Service worker** (`public/sw.js`, cache `stripwise-shell-v2`, unchanged between the two releases). Pages and
  `/data/` files are fetched **network-first**, so an online phone gets the rolled-back files on its next load. Built
  assets have hashed names, so old and new bundles never mix.
- **Offline phones:** a phone that cached Release A data and stays offline keeps showing it until it is next online.
  This is the same for any release. The shard format is compatible both ways: the Stage 2 client ignores the extra
  maker field and the typo-index files, and Release A's client handles Stage 2 data without a typo index
  (typo search returns nothing rather than failing). Release A's client is never served after a rollback, because
  the page itself is network-first.
- **Vercel edge cache:** static files are per deployment, so promoting an old deployment serves its own files; no
  purge is needed.
- **Saved user data** (My medicines, price reports, language) lives in the browser's local storage, in formats that
  are unchanged, so it survives both the release and a rollback.
