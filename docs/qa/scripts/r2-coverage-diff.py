# Round 2: which products left (or joined) the comparison data after the P0 fixes, and why.
# Old = the shards at the Round 1 baseline commit; new = the working tree; reasons from build-reports/quarantined-rows.json.
# python docs/qa/scripts/r2-coverage-diff.py <repo> [baseline-ref]  > docs/qa/evidence/R2-coverage-diff.txt
import collections, glob, json, os, subprocess, sys
ROOT = sys.argv[1]; REF = sys.argv[2] if len(sys.argv) > 2 else "qa-round1-baseline"
def items(text):
    for key, g in json.loads(text)["g"].items():
        for it in g[4]: yield it[0], (it[2], g[0])
names = subprocess.run(["git", "-C", ROOT, "ls-tree", "--name-only", f"{REF}:public/data/shards"], capture_output=True, text=True).stdout.split()
old = {}
blob = subprocess.run(["git", "-C", ROOT, "cat-file", "--batch"], input="".join(f"{REF}:public/data/shards/{n}\n" for n in names).encode(), capture_output=True).stdout
pos = 0
while pos < len(blob):  # git gives sizes in bytes, so walk the bytes
    nl = blob.index(b"\n", pos); size = int(blob[pos:nl].split()[2]); body = blob[nl + 1: nl + 1 + size]; pos = nl + 1 + size + 1
    old.update(items(body.decode("utf-8")))
new = {}
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"): new.update(items(open(f, encoding="utf-8").read()))
q = {r["id"]: r["reasons"] for r in json.load(open(f"{ROOT}/build-reports/quarantined-rows.json", encoding="utf-8"))}
left = [i for i in old if i not in new]; joined = [i for i in new if i not in old]
why = collections.Counter(); ex = collections.defaultdict(list)
for i in left:
    r = " + ".join(sorted(q.get(i, ["(not in quarantine log: id changed or row gone)"])))
    why[r] += 1
    if len(ex[r]) < 4: ex[r].append(f"{old[i][0]} {{{old[i][1][:60]}}}")
print(f"baseline {REF}: {len(old)} products; now {len(new)}; left {len(left)}; joined {len(joined)}")
for r, n in why.most_common(): print(f"  {n:6}  {r}\n          e.g. {' | '.join(ex[r])}")
print("joined e.g.:", [new[i][0] for i in joined[:10]])
