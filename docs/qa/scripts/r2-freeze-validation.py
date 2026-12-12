# Round 2, Step 1: freeze the validation sets BEFORE any fix, so final testing never uses cases seen while fixing.
# Run once: python docs/qa/scripts/r2-freeze-validation.py <repo> <dir with gt-dmedhi.json and gt-ashraf.json>
# Writes docs/qa/round2/validation/*.json and a SHA-256 manifest. Ground truth sources:
#   - independent product data: two third-party datasets (not committed: third-party licence unclear; fetch_gt.py re-downloads)
#   - route: the route printed in the product's own label (name / pack text), never StripWise's parse
#   - banned: the notification text in data/curated/banned-fdcs.json (transcribed from CDSCO / Gazette, with sources)
#   - Schedule H Note 2: the official Note text + WHO ATC class membership (S01A/S02A/S03A anti-infectives = antibacterials;
#     S01B/S02B/R01AD corticosteroids). Antifungals and antivirals are deliberately left out: whether they count as
#     "antibiotics" under Note 2 is a question for a qualified reviewer.
import csv, glob, hashlib, json, os, random, re, sys
ROOT, GT = sys.argv[1], sys.argv[2]
OUT = f"{ROOT}/docs/qa/round2/validation"; os.makedirs(OUT, exist_ok=True)
random.seed(20261212)
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
half = lambda name: "heldout" if int(hashlib.sha256(norm(name).encode()).hexdigest(), 16) % 2 else "dev"

# ---- independent data, split by name hash
gt = {}
for file, ncol, ccol in [("gt-dmedhi.json", "name", "composition"), ("gt-ashraf.json", "product_name", "salt_composition")]:
    for r in json.load(open(f"{GT}/{file}", encoding="utf-8")):
        n, c = r.get(ncol), r.get(ccol)
        if not n or not c or "(" not in c: continue
        k = norm(n)
        if k in gt and gt[k] is None: continue
        if k in gt and re.sub(r"\s+", "", gt[k][1].lower()) != re.sub(r"\s+", "", c.lower()): gt[k] = None
        elif k not in gt: gt[k] = (n, c)
gt = {k: v for k, v in gt.items() if v}
split = {"dev": sorted(k for k, v in gt.items() if half(v[0]) == "dev"), "heldout": sorted(k for k, v in gt.items() if half(v[0]) == "heldout")}
json.dump({"rule": "sha256(normalised name) odd = heldout", "counts": {k: len(v) for k, v in split.items()}, "heldout_names": split["heldout"]}, open(f"{OUT}/independent-split.json", "w"), indent=0)

# ---- identification: 250 held-out brands present in the raw catalogue, not in Round 1's 500-brand sample
r1 = {norm(r["name"]) for r in json.load(open(f"{ROOT}/docs/qa/evidence/B4-search.json", encoding="utf-8"))["rows"]}
cat = {}
with open(f"{ROOT}/data/raw/indian_brands_catalog.csv", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        if row["Is_discontinued"].strip().upper() == "TRUE": continue
        cat.setdefault(norm(row["name"]), row["name"])
pool = sorted(k for k in split["heldout"] if k in cat and k not in r1)
ident = [{"query": cat[k], "expected_composition": gt[k][1], "source": "independent dataset (held-out half)"} for k in random.sample(pool, 250)]
json.dump(ident, open(f"{OUT}/identification-250.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- route: pairs of real products with the same ingredients+strength+form whose LABELS state routes
def label_route(text):
    # a route counts only when the label pairs it with a dosage-form word ("Ear Drop", "Vaginal Cream"), so brand
    # names ("Otic 200mg Tablet", "VG Bose") and release words ("Mouth Dissolving Tablet") are not read as routes
    t = text.lower()
    F = r"(?:drops?|ointment|oint|gel|suspension|solution|cream|spray|tablets?|capsules?|pessar\w*|paint|lotion|suppositor\w*|insert)"
    if re.search(r"eye\s*(?:/|&|and|-)\s*ear\s*" + F + r"|ear\s*/\s*eye\s*" + F, t): return "eye/ear"
    if re.search(r"\b(?:eye|ophthalmic|opthalmic)\s+" + F, t): return "eye"
    if re.search(r"\b(?:ear|otic)\s+" + F, t): return "ear"
    if re.search(r"\b(?:nasal|nose)\s+" + F, t): return "nose"
    if re.search(r"\bvaginal\s+" + F + r"|\bpessar", t): return "vaginal"
    if re.search(r"\b(?:dental|oral|gum|mouth|throat)\s+(?:gel|paint|spray|ointment)", t): return "mouth"
    if re.search(r"\brectal\s+" + F + r"|\bsuppositor", t): return "rectal"
    return None
by = {}
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, items) in json.load(open(f, encoding="utf-8"))["g"].items():
        for it in items:
            r = label_route(f"{it[2]} {it[4]}")
            if r: by.setdefault(desc, []).append((it[2], it[4], r))
neq, eq = [], []
for desc, lst in sorted(by.items()):
    for i in range(len(lst)):
        for j in range(i + 1, len(lst)):
            a, b = lst[i], lst[j]
            (eq if a[2] == b[2] else neq).append({"a": a[0], "a_pack": a[1], "a_route": a[2], "b": b[0], "b_pack": b[1], "b_route": b[2], "expected": "EQ" if a[2] == b[2] else "NEQ"})
random.shuffle(neq); random.shuffle(eq)
# one NEQ pair per distinct route pair+descriptor first, for variety
seen, neq_pick = set(), []
for p in neq:
    k = (p["a_route"], p["b_route"], norm(p["a"])[:4])
    if k in seen: continue
    seen.add(k); neq_pick.append(p)
route = neq_pick[:150] + eq[:100]
for c in route:
    pair = {c["a_route"], c["b_route"]}
    c["kind"] = "policy (eye vs eye/ear: kept separate as a precaution)" if pair == {"eye", "eye/ear"} else "same route" if len(pair) == 1 else "safety-critical"
# supplementary: a product whose label states a special route vs one in the same descriptor whose label states none
# (expected NEQ: an unlabelled drop's route is unknown; an unlabelled cream/gel/tablet is skin/oral, not vaginal/mouth)
rng = random.Random(7)
members = {}
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, items) in json.load(open(f, encoding="utf-8"))["g"].items():
        members[desc] = [(it[2], it[4], label_route(f"{it[2]} {it[4]}")) for it in items]
sup = []
for desc in sorted(members):
    lab = [m for m in members[desc] if m[2]]; unl = [m for m in members[desc] if not m[2]]
    if lab and unl:
        a, b = rng.choice(lab), rng.choice(unl)
        sup.append({"a": a[0], "a_pack": a[1], "a_route": a[2], "b": b[0], "b_pack": b[1], "b_route": "not stated", "expected": "NEQ", "kind": "labelled vs unlabelled"})
rng.shuffle(sup)
route += sup[:100]
json.dump({"note": "route read from each product's own label text; expected NEQ when the label routes differ or one label states none", "cases": route}, open(f"{OUT}/route-250.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- banned variations from the notifications
SYN = {"chlorpheniramine": "chlorphenamine", "chlorphenamine": "chlorpheniramine", "paracetamol": "acetaminophen", "amoxycillin": "amoxicillin",
       "amoxicillin": "amoxycillin", "flupentixol": "flupenthixol", "flupenthixol": "flupentixol", "salbutamol": "albuterol",
       "cephalexin": "cefalexin", "frusemide": "furosemide", "dicyclomine": "dicycloverine", "ornidazole": "ornidazole"}
fdcs = json.load(open(f"{ROOT}/data/curated/banned-fdcs.json", encoding="utf-8"))["fdcs"]
spec = [f for f in fdcs if f["status"] == "in force" and f["type"] == "specific" and 2 <= len(f["ingredients"]) <= 3]
FORMFAM = {"suspension": ["syrup", "oral suspension"], "syrup": ["suspension", "oral solution"], "injection": ["infusion"], "infusion": ["injection"], "drops": ["oral drops"]}
def form_of(text):
    m = re.search(r"\b(tablets?|capsules?|syrup|suspension|injection|infusion|drops|cream|gel|ointment|oral liquid|liquid|solution|dispersible tablets?)\b", text, re.I)
    return m.group(1).lower() if m else None
banned = []
for f in random.sample(spec, 70):
    txt = f.get("as_notified") or " + ".join(f["ingredients"])
    form = form_of(txt) or "tablet"
    ings = [re.sub(r"\s*\(.*?\)", "", i).strip() for i in f["ingredients"]]
    base = {"notification": f["notification"], "as_notified": txt}
    banned.append({**base, "variant": "as notified", "input": " + ".join(ings), "form": form, "expected": "BANNED"})
    banned.append({**base, "variant": "reversed order", "input": " + ".join(reversed(ings)), "form": form, "expected": "BANNED"})
    sy = [" ".join(SYN.get(w.lower(), w) for w in i.split()) for i in ings]
    if sy != ings: banned.append({**base, "variant": "official synonym spelling", "input": " + ".join(sy), "form": form, "expected": "BANNED"})
    for alt in FORMFAM.get(form, []): banned.append({**base, "variant": f"form family ({alt})", "input": " + ".join(ings), "form": alt, "expected": "BANNED"})
    banned.append({**base, "variant": "control: first ingredient alone", "input": ings[0], "form": form, "expected": "NOT_BANNED"})
for hand in [("Ofloxacin 50 mg/5 ml + Ornidazole 125 mg/5 ml", "syrup", "S.O. 4684(E)"), ("Ofloxacin 10 mg/ml + Ornidazole 25 mg/ml", "suspension", "S.O. 4684(E)"),
             ("Ofloxacin 200 mg + Ornidazole 500 mg", "infusion", "S.O. 4703(E)"), ("Aceclofenac 50 mg/5 ml + Paracetamol 125 mg/5 ml", "suspension", "S.O. 3408(E)"),
             ("Aceclofenac 10 mg/ml + Paracetamol 25 mg/ml", "oral suspension", "S.O. 3408(E)"), ("Escitalopram 10 mg + L-Methylfolate 7.5 mg", "tablet", "S.O. 4456(E)"),
             ("Escitalopram 10 mg + L-5-Methyltetrahydrofolate Calcium 7.5 mg", "tablet", "S.O. 4456(E)"), ("Chlorphenamine Maleate 4 mg/5 ml + Codeine Phosphate 10 mg/5 ml", "syrup", "S.O. 2398(E)"),
             ("Haloperidol 5 mg + Trihexyphenidyl 2 mg", "tablet", "G.S.R. 170(E)"), ("Haloperidol 1.5 mg + Benzhexol 2 mg", "tablet", "G.S.R. 170(E)"),
             ("Loperamide 2 mg + Furazolidone 100 mg", "tablet", "G.S.R. 170(E)"), ("Nalidixic Acid 300 mg + Metronidazole 100 mg", "tablet", "G.S.R. 170(E)"),
             ("Nitrofurantoin 100 mg + Trimethoprim 200 mg", "tablet", "G.S.R. 170(E)"), ("Diazepam 2 mg + Diphenhydramine 25 mg", "tablet", "G.S.R. 169(E)"),
             ("Analgin 500 mg + Paracetamol 325 mg", "tablet", "G.S.R. 405(E)"), ("Flupentixol 0.5 mg + Melitracen 10 mg", "tablet", "G.S.R. 377(E)/498(E)")]:
    banned.append({"notification": hand[2], "as_notified": "Round 1 failure or category entry, see notification", "variant": "round-1 / category", "input": hand[0], "form": hand[1], "expected": "BANNED"})
json.dump({"note": "positives from the notification text; controls are single ingredients (an FDC ban never covers one drug alone)", "cases": banned}, open(f"{OUT}/banned-variations.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- Schedule H Note 2: eye/ear/nose products containing an antibacterial or corticosteroid (ATC classes)
ANTIBACTERIAL = "chloramphenicol ciprofloxacin ofloxacin levofloxacin moxifloxacin gatifloxacin besifloxacin norfloxacin tobramycin gentamicin amikacin neomycin framycetin polymyxin bacitracin fusidic azithromycin erythromycin tetracycline chlortetracycline".split()
STEROID = "dexamethasone prednisolone betamethasone hydrocortisone fluorometholone loteprednol difluprednate fluticasone mometasone budesonide beclomethasone triamcinolone clobetasone".split()
note2 = []
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, items) in json.load(open(f, encoding="utf-8"))["g"].items():
        salts = [c.split("=")[0] for c in desc.split(" | ")[0].split("; ")]
        cls = [s for s in salts if any(s.startswith(a) for a in ANTIBACTERIAL + STEROID)]
        for it in items:
            r = label_route(f"{it[2]} {it[4]}")
            if r in ("eye", "ear", "eye/ear", "nose") and cls: note2.append({"product": it[2], "route": r, "salts": salts, "form": form, "expected": "PRESCRIPTION (Schedule H, Note 2 exception)", "class_ingredients": cls})
random.shuffle(note2)
seen, pick = set(), []
for c in note2:
    k = (tuple(c["salts"]), c["route"])
    if k not in seen: seen.add(k); pick.append(c)
json.dump({"note": "Note 2: external-use exemption does not apply to ophthalmic and ear/nose preparations containing antibiotics and/or steroids", "cases": pick[:120]}, open(f"{OUT}/note2-120.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

man = {os.path.basename(p): hashlib.sha256(open(p, "rb").read()).hexdigest() for p in sorted(glob.glob(f"{OUT}/*.json"))}
json.dump(man, open(f"{OUT}/MANIFEST.sha256.json", "w"), indent=1)
print({"independent": {k: len(v) for k, v in split.items()}, "identification": len(ident), "route": f"{len(neq_pick[:150])} NEQ + {len(eq[:100])} EQ", "banned": f"{sum(c['expected']=='BANNED' for c in banned)} positive + {sum(c['expected']!='BANNED' for c in banned)} controls", "note2": len(pick[:120])})
