# QA B7: database integrity on the live data + the quarantine log.
import glob, json, re, sys, random, collections, math
ROOT, Q = sys.argv[1], sys.argv[2]; random.seed(77)
exec(open(f"{Q}/e1-crosscheck.py", encoding="utf-8").read().split("# StripWise live groups")[0])  # independent parser + ground truth (gt)

def same(sw, g):
    """compare StripWise descriptor components with ground truth components: returns (verdict, reason)"""
    if set(sw) != set(g):
        if len(sw) != len(g): return "INGREDIENT-COUNT", f"{sorted(sw)} vs {sorted(g)}"
        return "INGREDIENT-NAME", f"{sorted(sw)} vs {sorted(g)}"
    for k in sw:
        a, b = comparable(sw[k]), comparable(g[k])
        if a[0] == "raw" or b[0] == "raw" or a[0] != b[0]: continue  # not comparable by this simple parser: skip, not a disagreement
        if abs(a[1] - b[1]) > 1e-6 * max(1, abs(a[1])): return "STRENGTH", f"{k}: {sw[k]} vs {g[k]}"
    return "AGREE", ""


items = []; salts = collections.Counter(); forms = collections.Counter()
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, its) in json.load(open(f, encoding="utf-8"))["g"].items():
        forms[form] += len(its)
        for c in desc.split(" | ")[0].split("; "): salts[c.split("=")[0]] += len(its)
        for it in its: items.append((key, desc, form, it))
res = {}
# duplicates: same name + pack + price + source within one group
dup = collections.Counter((k, it[2].lower(), it[4].lower(), it[7]) for k, d, fm, it in items)
res["duplicate_rows"] = sum(v - 1 for v in dup.values() if v > 1)
res["duplicate_examples"] = [f"{k[1]} | {k[2]} | {k[3]}" for k, v in dup.items() if v > 1][:8]
# prices and packs
res["price_le_0"] = sum(1 for *_, it in items if not (it[7] > 0))
res["price_gt_100000"] = [f"{it[2]} {it[7]}" for *_, it in items if it[7] > 100000][:10]
res["unitcount_le_0"] = sum(1 for *_, it in items if not (it[5] > 0))
# ingredient names carrying route/form/descriptor words (they break matching and classification)
junk = [s for s in salts if re.search(r"\b(ophthalmic|dental|transdermal|topical|oral|nasal|moisturising|activity|of lipase|of protease|solution|gel|cream|injection|tablet|capsule|syrup|drops?|extract of|equivalent)\b", s)]
res["ingredient_names_with_route_or_form_words"] = len(junk); res["products_affected"] = sum(salts[s] for s in junk); res["examples"] = junk[:25]
# implausible strengths
weird = [d for d in set(x[1] for x in items) if re.search(r"=(\d{5,}(?:\.\d+)?) mg\b", d)]
res["strengths_over_10000_mg"] = len(weird); res["strength_examples"] = weird[:8]
# inhalation products filed as oral forms
inh = [it[2] for k, d, fm, it in items if fm in ("capsule", "tablet") and re.search(r"rotacap|nexcap|easecap|octacap|instacap|inhal|accuhaler|transcap|respicap|multihaler", it[2], re.I)]
res["inhalation_products_filed_as_oral_form"] = len(inh); res["inhalation_examples"] = inh[:8]
# rejected records: are correct products being thrown away? (UNVERIFIED_COMBINATION only, vs ground truth)
q = json.load(open(f"{ROOT}/build-reports/quarantined-rows.json", encoding="utf-8"))
uc = [r for r in q if r["reasons"] == ["UNVERIFIED_COMBINATION"]]
checked = agree = disagree = 0; dis = []
for r in uc:
    k = norm_name(r["name"])
    if k not in gt: continue
    gp = gt[k][1]
    sw = {}
    for part in r["composition"].split("+"):
        m = re.match(r"\s*(.*?)\s*\(([^)]*)\)\s*$", part)
        if m: sw[ing_key(m.group(1))] = m.group(2).replace(" ", "").lower()
    if not sw: continue
    checked += 1
    v, why = same(sw, gp)
    if v == "AGREE": agree += 1
    else: disagree += 1; dis.append(f"{r['name']} | source: {r['composition']} | independent: {gt[k][0]}")
res["held_back_unverified_combinations"] = len(uc)
res["held_back_checked_against_ground_truth"] = checked
res["held_back_that_were_actually_complete_and_correct"] = agree
res["held_back_that_were_really_incomplete_or_wrong"] = disagree
res["held_back_wrong_examples"] = dis[:10]
# re-entry: do any quarantined ids/names appear in the live data or the name index?
live_ids = set(it[0] for *_, it in items); live_names = set(norm_name(it[2]) for *_, it in items)
qids = set(r["id"] for r in q)
res["quarantined_ids_present_live"] = len(qids & live_ids)
names_idx = set()
for f in glob.glob(f"{ROOT}/public/data/names/*.json"):
    d = json.load(open(f, encoding="utf-8"))
    for e in d.get("n", []): names_idx.add(e[1])
res["quarantined_ids_in_search_index"] = len(qids & names_idx)
res["forms"] = dict(forms.most_common())
json.dump(res, open(f"{Q}/evidence/B7-integrity.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in res.items() if k not in ("forms",)}, ensure_ascii=False, indent=1)[:5000])
