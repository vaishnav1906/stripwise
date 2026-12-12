# Round 2, F-02/F-08 calibration on the DEVELOPMENT half of the independent data only (the held-out half is for the
# final run). For every catalogue brand whose name carries a word after the brand word, count how often the
# independent composition has MORE ingredients than the catalogue's (i.e. the catalogue row is truncated).
# python docs/qa/scripts/r2-suffix-calibrate.py <repo> <gt dir>  > docs/qa/evidence/R2-suffix-calibration.txt
import csv, hashlib, json, re, sys, collections
ROOT, GT = sys.argv[1], sys.argv[2]
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
half = lambda name: "heldout" if int(hashlib.sha256(norm(name).encode()).hexdigest(), 16) % 2 else "dev"
gt = {}
for file, ncol, ccol in [("gt-dmedhi.json", "name", "composition"), ("gt-ashraf.json", "product_name", "salt_composition")]:
    for r in json.load(open(f"{GT}/{file}", encoding="utf-8")):
        n, c = r.get(ncol), r.get(ccol)
        if not n or not c or "(" not in c or half(n) != "dev": continue
        gt.setdefault(norm(n), c)
count = lambda comp: len([p for p in re.split(r"\s*\+\s*", comp) if p.strip()])
stats = collections.defaultdict(lambda: [0, 0, []])  # token -> [checked, truncated, examples]
with open(f"{ROOT}/data/raw/indian_brands_catalog.csv", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        k = norm(row["name"])
        if k not in gt: continue
        n_cat = sum(1 for c in (row["short_composition1"], row["short_composition2"]) if c.strip())
        n_gt = count(gt[k])
        words = re.findall(r"[A-Za-z]+", row["name"])
        if len(words) < 2: continue
        for tok in set(w.upper() for w in words[1:] if not re.fullmatch(r"(?i)tablets?|capsules?|syrup|injection|cream|gel|drops?|eye|ear|ointment|suspension|solution|mg|ml|mcg|strip|dry|oral|nasal|spray|lotion|soap|kid|forte|ds|sr|xr|er|cr|xl|mr|od|dt|md|ped|plus", w) or w.lower() in ("plus", "forte", "ds")):
            s = stats[(tok, n_cat)]
            s[0] += 1
            if n_gt > n_cat:
                s[1] += 1
                if len(s[2]) < 3: s[2].append(f"{row['name']}: catalogue {n_cat}, independent {n_gt} ({gt[k][:60]})")
print("token | catalogue ingredient count | rows checked | truncated | rate   (development half only)")
for (tok, n), (chk, tr, ex) in sorted(stats.items(), key=lambda x: (-x[1][1], -x[1][0])):
    if chk >= 3 and tr >= 1:
        print(f"{tok:8} | {n} | {chk:4} | {tr:4} | {tr/chk:5.0%}   e.g. {ex[0] if ex else ''}")
