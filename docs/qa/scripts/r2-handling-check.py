# Stage 1 release check: every product removed from comparisons since the baseline is absent from the shards AND the
# search index, and held back with its documented reason; the "under review" groups carry the flag.
# python docs/qa/scripts/r2-handling-check.py <repo>  > docs/qa/evidence/R2-handling-check.txt
import collections, glob, json, subprocess, sys
ROOT = sys.argv[1]; REF = "qa-round1-baseline"
def ids(text): return {it[0]: (it[2], g[0]) for g in json.loads(text)["g"].values() for it in g[4]}
names = subprocess.run(["git", "-C", ROOT, "ls-tree", "--name-only", f"{REF}:public/data/shards"], capture_output=True, text=True).stdout.split()
blob = subprocess.run(["git", "-C", ROOT, "cat-file", "--batch"], input="".join(f"{REF}:public/data/shards/{n}\n" for n in names).encode(), capture_output=True).stdout
old, pos = {}, 0
while pos < len(blob):
    nl = blob.index(b"\n", pos); size = int(blob[pos:nl].split()[2]); old.update(ids(blob[nl + 1: nl + 1 + size].decode("utf-8"))); pos = nl + 1 + size + 1
new, review = {}, collections.defaultdict(list)
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for g in json.load(open(f, encoding="utf-8"))["g"].values():
        for it in g[4]:
            new[it[0]] = it[2]
            if len(g) > 5: review[g[5]].append(it[2])
indexed = set()
for f in glob.glob(f"{ROOT}/public/data/names/*.json"):
    d = json.load(open(f, encoding="utf-8"))
    for e in d.get("n", []): indexed.add(e[1])
q = {r["id"]: r["reasons"] for r in json.load(open(f"{ROOT}/build-reports/quarantined-rows.json", encoding="utf-8"))}
removed = [i for i in old if i not in new]
cat = collections.Counter(); problems = []
for i in removed:
    r = set(q.get(i, []))
    k = "BANNED_FDC" if "BANNED_FDC" in r else "AMBIGUOUS_ROUTE" if "AMBIGUOUS_ROUTE" in r else "UNVERIFIED_COMBINATION" if "UNVERIFIED_COMBINATION" in r else "NO RECORDED REASON"
    cat[k] += 1
    if k == "NO RECORDED REASON": problems.append(f"{old[i][0]}: removed without a quarantine record")
    if i in indexed: problems.append(f"{old[i][0]}: removed but still in the search index")
    if k == "UNVERIFIED_COMBINATION" and not any(w in old[i][0].lower().replace("-", " ").split() for w in ("gold", "lb", "trio", "triple")):
        problems.append(f"{old[i][0]}: held back as unverified but has no Gold/LB/Trio/Triple word")
print(f"baseline {len(old)} -> now {len(new)}; removed {len(removed)}; joined {len([i for i in new if i not in old])}")
print("removed by reason:", dict(cat))
print(f"under review: {sum(len(v) for v in review.values())} products in {len(review)} notifications:")
for n, ps in review.items(): print(f"   {n}: {len(ps)} e.g. {ps[:3]}")
print(f"problems: {len(problems)}"); [print("  ", p) for p in problems[:30]]
