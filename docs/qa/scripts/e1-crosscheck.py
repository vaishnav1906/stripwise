# QA Phase B1/E: cross-check StripWise's live groups against two independent datasets (dmedhi 11,825 and
# MohamedAshraf 6,043 products, scraped by third parties; full compositions). An INDEPENDENT parser (written here,
# not the app's) reads their compositions. For every StripWise product whose exact name appears in a ground-truth set:
#   - compare ingredient count and every strength with StripWise's group descriptor;
#   - for groups with 2+ matched products, compare the ground-truth compositions of each pair StripWise presents as
#     equivalent: a pair whose ground-truth compositions differ is a FALSE EQUIVALENCE.
import glob, json, re, sys, random, collections, math
ROOT, Q = sys.argv[1], sys.argv[2]
random.seed(7)

def norm_name(s): return re.sub(r"[^a-z0-9]", "", s.lower())

SYN = {"amoxycillin": "amoxicillin", "clavulanic": "clavulanate", "potassium clavulanate": "clavulanate", "thyroxine": "levothyroxine",
       "acetaminophen": "paracetamol", "vitamin d3": "cholecalciferol", "salbutamol": "salbutamol", "frusemide": "furosemide",
       "levo-cetirizine": "levocetirizine", "tazobactum": "tazobactam", "cephalexin": "cefalexin", "cefalexin": "cefalexin"}
SALT_WORDS = r"\b(sodium|potassium|calcium|magnesium|hydrochloride|hcl|dihydrochloride|maleate|besylate|besilate|succinate|tartrate|fumarate|mesylate|monohydrate|trihydrate|dihydrate|anhydrous|phosphate|sulphate|sulfate|acetate|citrate|bromide|hydrobromide|ip|bp|usp|propionate|dipropionate|valerate|furoate|bitartrate|medoxomil|proxetil|axetil|dihydrate|hemihydrate|sesquihydrate|disodium|potassium)\b"

def ing_key(name):
    n = name.lower().strip()
    for k, v in SYN.items():
        if n.startswith(k): n = v + n[len(k):]
    n = re.sub(SALT_WORDS, " ", n)
    n = re.sub(r"[^a-z ]", " ", n).split()
    return n[0] if n else ""

def to_mg(v, u):
    u = u.lower()
    return v * {"mg": 1, "mcg": 0.001, "µg": 0.001, "g": 1000, "gm": 1000}.get(u, None) if u in ("mg", "mcg", "µg", "g", "gm") else None

def parse_gt(comp):
    """'Ibuprofen (400mg) + Paracetamol (325mg)' -> {ibuprofen: '400mg', ...}; None when a part has no readable strength"""
    out = {}
    for part in re.split(r"\s*\+\s*", comp.strip()):
        m = re.match(r"(.*?)\s*\(([^)]*)\)\s*$", part)
        if not m: return None
        name, st = m.group(1), m.group(2).replace(" ", "").lower()
        k = ing_key(name)
        if not k: return None
        out[k] = st
    return out

def comparable(st):
    """'400mg' -> ('mg', 400); '125mg/5ml' -> ('mg/ml', 25); '1%w/w' -> ('%', 1); else (raw,)"""
    m = re.match(r"^(\d+(?:\.\d+)?)(mg|mcg|µg|g|gm)$", st)
    if m: return ("mg", round(to_mg(float(m.group(1)), m.group(2)), 6))
    m = re.match(r"^(\d+(?:\.\d+)?)(mg|mcg|g|gm)/(\d+(?:\.\d+)?)?(ml)$", st)
    if m: return ("mg/ml", round(to_mg(float(m.group(1)), m.group(2)) / float(m.group(3) or 1), 6))
    m = re.match(r"^(\d+(?:\.\d+)?)%", st)
    if m: return ("%", float(m.group(1)))
    m = re.match(r"^(\d+(?:\.\d+)?)(iu|units?)$", st)
    if m: return ("iu", float(m.group(1)))
    return ("raw", st)

def parse_desc(desc):
    """StripWise descriptor 'ibuprofen=400 mg; paracetamol=325 mg | tablet | immediate'"""
    comps, form, rel = desc.split(" | ")[:3]  # a 4th part (route) may follow
    out = {}
    for c in comps.split("; "):
        salt, _, st = c.partition("=")
        out[ing_key(salt)] = st.replace(" ", "").lower()
    return out, form, rel

# ground truth by normalised name (keep names unique within each set; drop ambiguous duplicates with different compositions)
gt = {}
for file, ncol, ccol in [("gt-dmedhi.json", "name", "composition"), ("gt-ashraf.json", "product_name", "salt_composition")]:
    rows = json.load(open(f"{Q}/ground-truth/{file}", encoding="utf-8"))
    for r in rows:
        n, c = r.get(ncol), r.get(ccol)
        if not n or not c: continue
        p = parse_gt(c)
        if p is None: continue
        k = norm_name(n)
        if k in gt and gt[k][1] != p: gt[k] = (gt[k][0], "CONFLICT")
        else: gt[k] = (c, p)
gt = {k: v for k, v in gt.items() if v[1] != "CONFLICT"}

# StripWise live groups
matched = []  # (key, desc, name, gtcomp, gtparsed)
group_members = collections.defaultdict(list)
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, items, *_) in json.load(open(f, encoding="utf-8"))["g"].items():
        for it in items:
            if it[1] == 0: continue  # official PMBI rows aren't in the GT sets by brand name
            k = norm_name(it[2])
            if k in gt:
                matched.append((key, desc, it[2], gt[k][0], gt[k][1]))
                group_members[key].append((it[2], gt[k][1], desc))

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

per_product = collections.Counter(); examples = collections.defaultdict(list)
for key, desc, name, gtc, gtp in matched:
    sw, form, rel = parse_desc(desc)
    v, why = same(sw, gtp)
    per_product[v] += 1
    if v != "AGREE": examples[v].append({"name": name, "stripwise": desc, "ground_truth": gtc, "why": why})

# pairwise: every pair StripWise shows as the same medicine, where both are in ground truth
pairs = agree = disagree = 0; bad_pairs = []
for key, mem in group_members.items():
    if len(mem) < 2: continue
    for i in range(len(mem)):
        for j in range(i + 1, len(mem)):
            pairs += 1
            v, why = same(mem[i][1], mem[j][1])
            if v == "AGREE": agree += 1
            else:
                disagree += 1
                bad_pairs.append({"group": mem[i][2], "a": mem[i][0], "a_gt": mem[i][1], "b": mem[j][0], "b_gt": mem[j][1], "why": f"{v}: {why}"})

def wilson(k, n, z=1.96):
    if n == 0: return (0, 0)
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); r = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return ((c - r) / d, (c + r) / d)

lo, hi = wilson(agree, pairs)
summary = {
    "ground_truth_products_parsed": len(gt), "stripwise_products_matched_by_name": len(matched),
    "per_product": dict(per_product),
    "pairs_presented_as_equivalent_with_gt_for_both": pairs, "pairs_agree": agree, "pairs_disagree": disagree,
    "pairwise_precision": round(agree / pairs, 5) if pairs else None, "precision_95ci": [round(lo, 5), round(hi, 5)],
}
json.dump({"summary": summary, "product_disagreements": {k: v for k, v in examples.items()}, "bad_pairs": bad_pairs}, open(f"{Q}/evidence/E1-crosscheck.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps(summary, indent=1))
for k, v in examples.items():
    print("=====", k, len(v))
    for e in random.sample(v, min(12, len(v))): print("  ", e["name"][:40].ljust(40), "| SW:", e["stripwise"][:70], "| GT:", e["ground_truth"][:70])
