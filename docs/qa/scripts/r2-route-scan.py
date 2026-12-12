# Round 2, F-01 rescan: every live group, with each product's route read INDEPENDENTLY from its own label (the same
# reader the frozen validation set uses, not the app's parser). A group fails when its labels state different routes,
# or when a labelled special route (eye/ear/nose/vaginal/mouth/rectal) sits with a product whose label states none.
# python docs/qa/scripts/r2-route-scan.py <repo>  > docs/qa/evidence/R2-route-scan.txt
import glob, json, re, sys, collections
ROOT = sys.argv[1]
src = open(f"{ROOT}/docs/qa/scripts/r2-freeze-validation.py", encoding="utf-8").read()
exec(src[src.index("def label_route(text):"):src.index("by = {}")])  # label_route, unchanged
bad, groups, products = [], 0, 0
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, g in json.load(open(f, encoding="utf-8"))["g"].items():
        desc, form, rel, nti, items = g[:5]
        groups += 1; products += len(items)
        routes = collections.Counter(label_route(f"{it[2]} {it[4]}") or "not stated" for it in items)
        stated = {r for r in routes if r != "not stated"}
        mixed = len(stated) > 1 or (stated and "not stated" in routes and form in ("drops",))
        special_with_unlabelled = stated & {"vaginal", "mouth", "rectal", "eye", "ear", "nose", "eye/ear"} and "not stated" in routes and form not in ("drops",)
        if mixed or special_with_unlabelled:
            bad.append((desc, dict(routes), [f"{it[2]} [{label_route(it[2] + ' ' + it[4]) or '-'}]" for it in items][:6]))
print(f"groups {groups}, products {products}; groups with a route conflict on their labels: {len(bad)}")
for d, r, ex in bad[:80]: print(f"  {d[:70]} | {r}\n      {ex}")
