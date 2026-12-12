# Stage 2: freeze the release-type, search and language validation sets BEFORE any fix.
# python docs/qa/scripts/r2s2-freeze-others.py <repo> <gt dir>
import csv, glob, hashlib, json, os, random, re, sys
ROOT, GT = sys.argv[1], sys.argv[2]; V = f"{ROOT}/docs/qa/round2/validation-stage2"; random.seed(20261214)
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
heldout = set(json.load(open(f"{ROOT}/docs/qa/round2/validation/independent-split.json", encoding="utf-8"))["heldout_names"])
gt = {}
for file, nc, cc in [("gt-dmedhi.json", "name", "composition"), ("gt-ashraf.json", "product_name", "salt_composition")]:
    for r in json.load(open(f"{GT}/{file}", encoding="utf-8")):
        if r.get(nc) and r.get(cc) and norm(r[nc]) in heldout: gt.setdefault(norm(r[nc]), (r[nc], r[cc]))
cat = {}
with open(f"{ROOT}/data/raw/indian_brands_catalog.csv", encoding="utf-8") as f:
    for row in csv.DictReader(f):
        if row["Is_discontinued"].strip().upper() != "TRUE": cat.setdefault(norm(row["name"]), row)

# ---- release type: the release the product's OWN NAME states (held-out independent data), independent reader
def label_release(name):
    n = " " + name + " "
    if re.search(r"\b(SR|ER|XR|XL|CR|PR)\b|sustained|extended|prolonged|controlled[\s-]release|retard|modified[\s-]release", n, re.I): return "sustained"
    if re.search(r"\b(?:Tablet|Capsule|Tab|Cap)\s+(DR|EC)\b|\b(DR|EC)\s+(?:Tablet|Capsule)\b|delayed[\s-]release|enteric|gastro[\s-]?resistant", n, re.I): return "delayed"
    if re.search(r"\bDT\b|dispersible", n, re.I): return "dispersible"
    if re.search(r"\b(MD|ODT)\b|mouth[\s-]dissolving|orally[\s-]disintegrating", n, re.I): return "dissolving"
    return None
stated, plain = [], []
for k, (name, comp) in gt.items():
    if k not in cat: continue
    r = label_release(name)
    if r: stated.append({"name": cat[k]["name"], "pack": cat[k]["pack_size_label"], "expected": r})
    elif re.search(r"\b(?:tablet|capsule)\b", name, re.I) and not re.search(r"\bOD\b", name): plain.append({"name": cat[k]["name"], "pack": cat[k]["pack_size_label"], "expected": "immediate"})
random.shuffle(stated); random.shuffle(plain)
# delayed release is rare in the held-out names: add catalogue products whose OWN LABEL states it next to the form
# (ground truth = the label text; these are not from the independent datasets, and the report says so)
DR_LABEL = re.compile(r"\b(?:Tablet|Capsule)\s+(?:DR|EC)\b|\b(?:DR|EC)\s+(?:Tablet|Capsule)\b|delayed[\s-]release|enteric[\s-]coated|gastro[\s-]?resistant", re.I)
dr = sorted({r["name"]: {"name": r["name"], "pack": r["pack_size_label"], "expected": "delayed", "source": "catalogue label"} for r in cat.values() if DR_LABEL.search(r["name"])}.values(), key=lambda c: c["name"])
random.shuffle(dr)
other = [c for c in stated if c["expected"] != "delayed"][:160]
delayed = [c for c in stated if c["expected"] == "delayed"] + dr[:60]
print("catalogue delayed candidates:", len(dr))
json.dump({"note": "expected = the release type stated in the product's own name; 'source: catalogue label' cases come from the brand catalogue (the label text is the ground truth), the rest from the held-out independent data; controls state none",
           "cases": other + delayed + plain[:60]}, open(f"{V}/release-280.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
stated = other + delayed

# ---- search: pass = the right medicine, or an explicit no-match / did-you-mean; NEVER an unrelated medicine.
# The Devanagari and Hinglish queries are written by the developer (NOT independent; transliterations unverified).
indic = [("पैन 40", "pantoprazole"), ("पैन ४०", "pantoprazole"), ("डोलो 650", "paracetamol"), ("डोलो", "paracetamol"), ("क्रोसिन", "paracetamol"),
         ("कालपोल", "paracetamol"), ("पैरासिटामोल", "paracetamol"), ("पैरासिटामोल 500", "paracetamol"), ("मेटफॉर्मिन", "metformin"), ("मेटफॉर्मिन 500", "metformin"),
         ("ग्लाइकोमेट", "metformin"), ("टेल्मा 40", "telmisartan"), ("टेल्मिसार्टन", "telmisartan"), ("अम्लोडिपिन", "amlodipine"), ("अमलोडिपिन 5", "amlodipine"),
         ("एटोरवास्टेटिन", "atorvastatin"), ("एज़िथ्रोमाइसिन", "azithromycin"), ("अज़िथ्रल 500", "azithromycin"), ("सेट्रिज़िन", "cetirizine"), ("सिट्रीज़िन 10", "cetirizine"),
         ("ओमेप्राज़ोल", "omeprazole"), ("पैंटोप्राज़ोल", "pantoprazole"), ("थायरोनॉर्म 50", "levothyroxine"), ("थायरॉक्सिन", "levothyroxine"), ("आइबुप्रोफेन", "ibuprofen"),
         ("कॉम्बिफ्लेम", "ibuprofen"), ("अमोक्सिसिलिन", "amoxicillin"), ("ऑगमेंटिन", "amoxicillin"), ("मोंटेलुकास्ट", "montelukast"), ("डोमपेरिडोन", "domperidone"),
         ("पॅरासिटामॉल", "paracetamol"), ("मेटफॉर्मिन ५००", "metformin"), ("टेल्मा ४०", "telmisartan"), ("ॲमलोडिपिन", "amlodipine"), ("पॅन ४०", "pantoprazole"),
         ("बुखार की दवा", None), ("सर दर्द", None), ("पेट दर्द की गोली", None), ("खांसी की दवा", None), ("जुकाम", None),
         ("dolo ki goli", "paracetamol"), ("pan 40 tablet", "pantoprazole"), ("metformin goli", "metformin"), ("bukhar ki dawa", None), ("sar dard ki goli", None),
         ("pet dard", None), ("sugar ki dawa", None), ("bp ki goli", None), ("khansi ki dawai", None), ("acidity ki goli", None),
         ("40", None), ("500", None), ("650", None), ("10 mg", None), ("२०", None), ("५००", None), ("tablet", None), ("goli", None), ("dawa", None), ("mg", None)]
alias = [("ORS", "oral rehydration salts"), ("ors powder", "oral rehydration salts"), ("PCM", "paracetamol"), ("pcm 650", "paracetamol"), ("B12", "methylcobalamin|cyanocobalamin"),
         ("vit b12", "methylcobalamin|cyanocobalamin"), ("D3", "cholecalciferol"), ("vitamin d3", "cholecalciferol"), ("vit c", "ascorbic acid"), ("HCQ", "hydroxychloroquine"),
         ("CPM", "chlorpheniramine"), ("ASA", "aspirin"), ("MTX", "methotrexate"), ("INH", "isoniazid"), ("TMP SMX", "sulfamethoxazole|trimethoprim"),
         ("cotrimoxazole", "sulfamethoxazole|trimethoprim"), ("PPI", None), ("BP", None), ("sugar", None), ("thyroid", None),
         ("iron", "ferrous|iron"), ("calcium", "calcium"), ("folic", "folic acid"), ("zinc", "zinc"), ("ORS sachet", "oral rehydration salts"),
         ("paracetamol", "paracetamol"), ("amoxyclav", "amoxicillin"), ("augmentin", "amoxicillin"), ("ecosprin", "aspirin"), ("disprin", "aspirin"),
         ("eno", None), ("digene", None), ("gelusil", None), ("vicks", None), ("crocin", "paracetamol"),
         ("dolo", "paracetamol"), ("pan d", "pantoprazole"), ("telma h", "telmisartan"), ("shelcal", "calcium"), ("liv 52", None)]
brands = [cat[k]["name"] for k in gt if k in cat and len(cat[k]["name"].split()[0]) >= 5]
random.shuffle(brands)
typos = []
for b in brands[:50]:
    w = b.split()[0]; i = random.randrange(1, len(w) - 1)
    typos.append({"query": w[:i] + w[i + 1:] + " " + " ".join(b.split()[1:2]), "target_brand": b, "kind": "one-letter deletion"})
json.dump({"note": "pass rule: first result has the target ingredient, OR the page says no match / did you mean; never an unrelated medicine first. Indic queries are developer-written (not independent).",
           "indic_hinglish": [{"query": q, "target_salt": t} for q, t in indic], "alias": [{"query": q, "target_salt": t} for q, t in alias], "typo": typos},
          open(f"{V}/search-150.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# ---- language: 15 pages x hi/mr; pass = interface text in that language, no English sentence, no raw key
pages = ["/", "/search?q=Dolo%20650", "/search?q=xqzv", "/check", "/check?c=Paracetamol%20500%20mg&f=tablet", "/list", "/photo", "/stores", "/conditions",
         "/conditions/acidity", "/kinds", "/lookup?q=xqzv", "/m/ja-1", "/does-not-exist", "/privacy"]
json.dump({"note": "each page in hi and mr after a reload", "cases": [{"path": p, "lang": l} for p in pages for l in ["hi", "mr"]]},
          open(f"{V}/language-30.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
man = {os.path.basename(p): hashlib.sha256(open(p, "rb").read()).hexdigest() for p in sorted(glob.glob(f"{V}/*.json")) if not p.endswith("MANIFEST.sha256.json")}
json.dump(man, open(f"{V}/MANIFEST.sha256.json", "w"), indent=1)
print({"release": f"{len(stated)} stated + {len(plain[:60])} plain", "search": f"{len(indic)} indic/hinglish + {len(alias)} alias + {len(typos)} typos", "language": len(pages) * 2})
