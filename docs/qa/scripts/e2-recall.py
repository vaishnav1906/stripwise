# Recall: among StripWise products present in ground truth, pairs with IDENTICAL ground-truth composition and the same
# form word and release words in their names should be in the same StripWise group. Pairs split apart = missed alternatives.
import glob, json, re, sys, random, itertools, collections, math
ROOT, Q = sys.argv[1], sys.argv[2]
sys.path.insert(0, Q)
exec(open(f"{Q}/e1-crosscheck.py", encoding="utf-8").read().split("# StripWise live groups")[0])  # reuse the independent parser and gt
FORMS = ["tablet", "capsule", "syrup", "suspension", "injection", "drops", "cream", "gel", "ointment", "lotion", "solution", "spray", "powder", "inhaler", "sachet"]
REL = r"\b(sr|er|xr|xl|cr|pr|od|mr|ec|dr|dt|md|odt|retard|forte|plus|kid|junior|ls)\b"
def form_of(n):
    n = n.lower()
    for f in FORMS:
        if re.search(r"\b" + f[:5], n): return f
    return None
prod = []
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, items, *_) in json.load(open(f, encoding="utf-8"))["g"].items():
        for it in items:
            if it[1] == 0: continue
            k = norm_name(it[2])
            if k in gt: prod.append((key, it[2], json.dumps(gt[k][1], sort_keys=True), form_of(it[2]), tuple(sorted(set(re.findall(REL, it[2].lower()))))))
by = collections.defaultdict(list)
for p in prod:
    if p[3]: by[(p[2], p[3], p[4])].append(p)
pairs = same = 0; split = []
for k, v in by.items():
    for a, b in itertools.combinations(v, 2):
        pairs += 1
        if a[0] == b[0]: same += 1
        else: split.append((a[1], b[1], k[0]))
print(json.dumps({"pairs_identical_by_ground_truth": pairs, "grouped_together": same, "split_apart": pairs - same, "recall": round(same / pairs, 4) if pairs else None}, indent=1))
random.seed(3)
for a, b, c in random.sample(split, min(15, len(split))): print("  SPLIT:", a[:34].ljust(34), "|", b[:34].ljust(34), "|", c[:70])
json.dump(split[:2000], open(f"{Q}/evidence/E2-recall-split-pairs.json", "w", encoding="utf-8"), ensure_ascii=False)
