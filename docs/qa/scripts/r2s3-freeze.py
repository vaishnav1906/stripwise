# Stage 3: freeze validation sets BEFORE any Stage 3 fix.
#   perf-queries.json      30 common + 30 typo + 20 invalid queries for latency (timing only)
#   search-safety-100.json NEW: 60 one-letter typos of held-out independent brands present in the data (deletion,
#                          insertion, substitution, transposition, at any position incl. the 2nd letter) + 20 Hindi +
#                          20 Marathi queries (developer-written: NOT independent)
#   prices-200.json        200 price records, stratified; expected values come from the raw source rows (field
#                          checks) and from the official Jan Aushadhi list; current-price truth is NOT available
#   same-name-69.json      every exact brand name filed under 2+ groups with different first ingredients
#   duplicate-pairs.json   150 candidate duplicate pairs + 150 random same-group pairs, for hand adjudication
# python docs/qa/scripts/r2s3-freeze.py <repo> <gt dir>
import csv, glob, hashlib, json, os, random, re, sys, collections
ROOT, GT = sys.argv[1], sys.argv[2]; V = f"{ROOT}/docs/qa/round2/validation-stage3"; os.makedirs(V, exist_ok=True)
rng = random.Random(20261213)
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
rows = []
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for k, g in json.load(open(f, encoding="utf-8"))["g"].items():
        for it in g[4]: rows.append((k, g, it))
present = {norm(it[2]): it[2] for _, _, it in rows if it[1] != 0}

# ---- perf
common = ["Dolo 650", "Pan 40", "Telma 40", "paracetamol", "metformin 500", "Crocin", "Augmentin 625", "Thyronorm 50", "Azithral 500", "Montair LC",
          "Calpol 500", "Shelcal 500", "Ecosprin 75", "Glycomet 500", "Amlong 5", "Rosuvas 10", "Atorva 10", "Omez 20", "Pantocid 40", "Combiflam",
          "cetirizine", "amoxicillin", "atorvastatin 10", "telmisartan 40", "azithromycin", "ondansetron", "Zerodol P", "Allegra 120", "Sinarest", "Vicks"]
heldout = set(json.load(open(f"{ROOT}/docs/qa/round2/validation/independent-split.json", encoding="utf-8"))["heldout_names"])
r1_typo = {c["target_brand"] for c in json.load(open(f"{ROOT}/docs/qa/round2/validation-stage2/search-150.json", encoding="utf-8"))["typo"]}
cand = sorted(present[k] for k in present if k in heldout and present[k] not in r1_typo and len(present[k].split()[0]) >= 5)
rng.shuffle(cand)
def typo(word):
    i = rng.randrange(1, len(word) - 1); kind = rng.choice(["del", "ins", "sub", "swap"])
    c = rng.choice("aeiourstnlm")
    if kind == "del": return word[:i] + word[i + 1:], kind
    if kind == "ins": return word[:i] + c + word[i:], kind
    if kind == "sub": return word[:i] + (c if c != word[i].lower() else "x") + word[i + 1:], kind
    return word[:i - 1] + word[i] + word[i - 1] + word[i + 1:], kind
perf_typos = []; safety_typos = []
for b in cand[:90]:
    w = b.split()[0]; t, kind = typo(w); q = " ".join([t] + b.split()[1:2])
    (perf_typos if len(perf_typos) < 30 else safety_typos).append({"query": q, "target_brand": b, "kind": kind})
invalid = ["xqzv kkkk", "zzzq", "qwerty medicine", "asdfgh 40", "lorem ipsum", "zxcvb", "pppp qqqq", "mnbvc 500", "kjhgf", "wxyz tablet",
           "पैन 40", "40", "500", "10 mg", "goli", "२०", "ab", "....", "qqqqqqqqqq", "tablet"]
json.dump({"common": common, "typo": [x["query"] for x in perf_typos], "invalid": invalid}, open(f"{V}/perf-queries.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
hindi = ["पैन 40", "डोलो 650", "क्रोसिन", "पैरासिटामोल 500", "मेटफॉर्मिन", "टेल्मा 40", "अम्लोडिपिन 5", "बुखार की दवा", "सर दर्द की गोली", "खांसी की दवा",
         "पेट दर्द", "शुगर की दवा", "बीपी की गोली", "एसिडिटी", "कब्ज़", "दस्त की दवा", "उल्टी", "एलर्जी की दवा", "विटामिन डी", "आयरन की गोली"]
marathi = ["पॅन ४०", "डोलो ६५०", "पॅरासिटामॉल", "मेटफॉर्मिन ५००", "ताप", "डोकेदुखी", "खोकला", "पोटदुखी", "मधुमेह", "रक्तदाब",
           "आम्लपित्त", "बद्धकोष्ठता", "जुलाब", "उलटी", "ॲलर्जी", "सर्दी", "जंत", "खाज", "तोंड येणे", "चक्कर"]
json.dump({"note": "pass: right medicine, or explicit no-match / did-you-mean / condition; never an unrelated medicine first. Indic queries developer-written, NOT independent.",
           "typo": safety_typos[:60], "hindi": hindi, "marathi": marathi}, open(f"{V}/search-safety-100.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- prices: stratified 200, expected field values from the RAW source rows (independent of the build's parsing)
raw = {}
with open(f"{ROOT}/data/raw/indian_brands_catalog.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f): raw.setdefault((r["name"], r["pack_size_label"]), r)
strata = collections.defaultdict(list)
med = {}
for k, g, it in rows:
    ps = [x[7] / x[5] for x in g[4] if x[7] > 0 and x[5] > 0 and x[6] == it[6]]
    m = sorted(ps)[len(ps) // 2] if len(ps) >= 3 else None
    u = it[7] / it[5] if it[7] > 0 and it[5] > 0 else None
    form = g[1]
    if it[1] == 0: s = "pmbi-official" if it[7] > 0 else "missing-price"
    elif re.search(r"solvent|diluent|water for injection", it[2], re.I): s = "solvent-related"
    elif m and u and u > 10 * m: s = "expensive-outlier"
    elif m and u and u < 0.1 * m: s = "cheap-outlier"
    elif len(it) > 10 and it[10]: s = "hand-checked"
    else: s = form if form in ("tablet", "capsule", "syrup", "injection", "suspension", "drops", "cream") else "other-form"
    strata[s].append((k, g, it))
quota = {"pmbi-official": 25, "missing-price": 10, "solvent-related": 5, "expensive-outlier": 20, "cheap-outlier": 20, "hand-checked": 15,
         "tablet": 30, "capsule": 20, "syrup": 15, "injection": 20, "suspension": 8, "drops": 7, "cream": 5, "other-form": 5}
prices = []
for s, n in quota.items():
    for k, g, it in rng.sample(strata[s], min(n, len(strata[s]))):
        r = raw.get((it[2], it[4]))
        prices.append({"stratum": s, "id": it[0], "name": it[2], "pack": it[4], "group": g[0], "source": ["pmbi", "brand", "chain"][it[1]],
                       "raw_price_field": r["price(₹)"] if r else None, "raw_pack_label": r["pack_size_label"] if r else None,
                       "expected_status": ("current-official" if it[1] == 0 and it[7] > 0 else "unavailable" if not it[7] > 0 else "verified" if len(it) > 10 and it[10] else "historical")})
json.dump({"note": "expected price/pack field values come from the raw source rows; current shelf prices are NOT known (no independent current source)", "cases": prices},
          open(f"{V}/prices-200.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- same-name conflicts
by = collections.defaultdict(list)
for k, g, it in rows: by[re.sub(r"\s+", " ", it[2].lower().strip())].append({"name": it[2], "maker": it[3], "pack": it[4], "group": g[0], "id": it[0]})
conf = {n: v for n, v in by.items() if len({x["group"].split(" | ")[0].split("=")[0] for x in v}) > 1}
json.dump({"note": "every exact name in 2+ groups whose first ingredient differs; each needs adjudication", "cases": conf}, open(f"{V}/same-name-69.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- duplicate pairs
cands = collections.defaultdict(list)
for k, g, it in rows: cands[(k, norm(it[2]), norm(it[4]))].append(it)
dup = [v for v in cands.values() if len(v) > 1 and len({x[7] for x in v}) > 1]
rng.shuffle(dup)
pairs = [{"kind": "candidate", "a": [v[0][2], v[0][3], v[0][4], v[0][7]], "b": [v[1][2], v[1][3], v[1][4], v[1][7]]} for v in dup[:150]]
groups = [g for _, g, _ in rows if len(g[4]) > 1]
while len(pairs) < 300:
    g = rng.choice(groups); a, b = rng.sample(g[4], 2)
    pairs.append({"kind": "random", "a": [a[2], a[3], a[4], a[7]], "b": [b[2], b[3], b[4], b[7]]})
json.dump({"note": "adjudicate: same product (duplicate) or different product", "pairs": pairs}, open(f"{V}/duplicate-pairs.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
man = {os.path.basename(p): hashlib.sha256(open(p, "rb").read()).hexdigest() for p in sorted(glob.glob(f"{V}/*.json")) if not p.endswith("MANIFEST.sha256.json")}
json.dump(man, open(f"{V}/MANIFEST.sha256.json", "w"), indent=1)
print({"perf": [len(common), len(perf_typos), len(invalid)], "safety": [len(safety_typos[:60]), len(hindi), len(marathi)], "prices": len(prices), "same_name": len(conf), "pairs": len(pairs)})
print("price strata:", collections.Counter(p["stratum"] for p in prices))
