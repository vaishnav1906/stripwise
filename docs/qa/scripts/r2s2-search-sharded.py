# Runs r2s2-search.py UNCHANGED on N slices of its frozen queries at the same time, and adds the results up.
# Every query still runs once, with the same rules and waits; only the order in time differs.
# python docs/qa/scripts/r2s2-search-sharded.py <repo> <base url> <gt dir> [slices, default 6]
import math, os, re, subprocess, sys, tempfile
N = int(sys.argv[4]) if len(sys.argv) > 4 else 6
here = os.path.join(sys.argv[1], "docs/qa/scripts/r2s2-search.py")
src = open(here, encoding="utf-8").read()
MARK = "def wilson(k, n, z=1.96):"
assert src.count(MARK) == 1
# the only addition: keep every N-th query of each frozen list, once the lists are loaded
cut = "import os as _os; _i, _n = map(int, _os.environ['SLICE'].split('/'))\nS = {k: (v[_i::_n] if isinstance(v, list) else v) for k, v in S.items()}; I = I[_i::_n]\n"
tmp = tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8"); tmp.write(src.replace(MARK, cut + MARK)); tmp.close()
procs = [subprocess.Popen([sys.executable, tmp.name, *sys.argv[1:4]], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8",
                          env={**os.environ, "SLICE": f"{i}/{N}", "PYTHONIOENCODING": "utf-8"}) for i in range(N)]
outs = [p.communicate()[0] for p in procs]; os.unlink(tmp.name)
bad = [o for p, o in zip(procs, outs) if p.returncode or "IDENTIFICATION FAILURES:" not in o]
if bad: print("A SLICE FAILED, no result:\n" + bad[0]); sys.exit(1)
def wilson(k, n, z=1.96):
    if not n: return "n/a"
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); r = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return f"{k}/{n} = {p*100:.1f}% [{(c-r)/d*100:.1f}, {(c+r)/d*100:.1f}]"
for part in ["indic_hinglish", "alias", "typo"]:
    v = [tuple(map(int, m)) for o in outs for m in re.findall(rf"SEARCH {part}\s+(\d+)/(\d+)", o)]
    print(f"SEARCH {part:15} {wilson(sum(a for a, _ in v), sum(n for _, n in v))}")
cov = [tuple(map(int, m)) for o in outs for m in re.findall(r"comparison data (\d+)/(\d+)", o)]
idn = [tuple(map(int, m)) for o in outs for m in re.findall(r"independent composition: (\d+)/(\d+)", o)]
print(f"IDENTIFICATION (held-out {sum(n for _, n in cov)}): in the comparison data {sum(a for a, _ in cov)}/{sum(n for _, n in cov)} (coverage); of those, found by exact name with the independent composition: {wilson(sum(a for a, _ in idn), sum(n for _, n in idn))}")
part = lambda o, a, b: o.split(a, 1)[1].split(b, 1)[0] if b else o.split(a, 1)[1]
items = lambda t: [x.rstrip() for x in re.split(r"\n(?=  \S)", t) if x.strip()]
print("\nSEARCH FAILURES:"); print("\n".join(sorted(x for o in outs for x in items(part(o, "SEARCH FAILURES:", "IDENTIFICATION FAILURES:")))))
print("\nIDENTIFICATION FAILURES:"); print("\n".join(sorted(x for o in outs for x in items(part(o, "IDENTIFICATION FAILURES:", None)))))
