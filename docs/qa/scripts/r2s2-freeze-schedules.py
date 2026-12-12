# Stage 2: freeze the F-07 prescription-status validation set BEFORE fixing, from the official CDSCO text.
# python docs/qa/scripts/r2s2-freeze-schedules.py <repo>
import hashlib, json, random, re, sys
ROOT = sys.argv[1]; V = f"{ROOT}/docs/qa/round2/validation-stage2"; random.seed(20261213)
d = json.load(open(f"{V}/official-schedule-H-H1.json", encoding="utf-8"))
official = [(e["name"], "H", e["no"]) for e in d["H"]] + [(e["name"], "H1", e["no"]) for e in d["H1"]]

def lev(a, b):
    p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        c = [i]
        for j, y in enumerate(b, 1): c.append(min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (x != y)))
        p = c
    return p[-1]
words = {w for n, _, _ in official for w in re.findall(r"[a-z]{5,}", n.lower())}
def near_official(salt):  # any word of the salt within edit distance 2 of a word in any official entry
    return [w for w in re.findall(r"[a-z]{5,}", salt) for o in words if lev(w, o) <= 2]

cases = []
# A. product salts in StripWise whose official entry is spelt or formatted differently, adjudicated by reading the
#    official text. expected: "H"/"H1" = the substance is named; "H-review" = a different salt of a named substance
#    (Note 2 "salts ... of the above substances": an interpretation for the regulatory reviewer); "not-H" = a
#    different drug that only looks similar.
A = [
    ("clopidogrel", "H", 'H 128 "Clopidogre! Bisulphate" (misprint)'),
    ("isosorbide mononitrate", "H", 'H 265 "Isosorbide Dinitrate/Mononitrate"'),
    ("isosorbide dinitrate", "H", 'H 265 "Isosorbide Dinitrate/Mononitrate"'),
    ("danazol", "H", 'H 139 "Danazole"'), ("digoxin", "H", 'H 152 "Digoxine"'),
    ("penicillamine", "H", 'H 391 "D-Penicillamine"'), ("fluorouracil", "H", 'H 200 "5-Fluorouracil"'),
    ("montelukast", "H", 'H 336 "Monteiukast Sodium" (misprint)'), ("montelukast sodium", "H", "H 336"),
    ("ciclopirox olamine", "H", 'H 110 "Ciclopirox Olamine" (number printed as "no.")'),
    ("metoprolol succinate", "H-review", 'H 318 names "Metoprolol Tartrate" only'),
    ("s metoprolol succinate", "H-review", "H 318 names metoprolol tartrate only"),
    ("mycophenolate sodium", "H-review", 'H 340 names "Mycophenolate Mofetil" only'),
    ("valproic acid", "H-review", 'H names "Sodium valproate" only'),
    ("alendronic acid", "H-review", 'H names "Alendronate Sodium" only'),
    ("progesterone", "not-H", 'only "Medroxy Progesterone Acetate" is named: a different drug'),
    ("loratadine", "not-H", 'only "Desloratadine" is named: a different drug'),
    ("phenytoin", "not-H", 'only "Fossphenytoin Sodium" is named: a different drug'),
]
for s, e, why in A: cases.append({"set": "A-adjudicated", "salt": s, "form": "tablet", "expected": e, "evidence": why})
# B. 80 random official entries, as printed: the app must classify its own source's names
for name, sch, no in random.sample(official, 80):
    cases.append({"set": "B-official-random", "salt": name, "form": "tablet", "expected": sch, "evidence": f"{sch} {no} as printed"})
# C. controls: common StripWise salts with no official entry within edit distance 2 (fuzzy check), not antibiotics or
#    steroids (whose class entries would apply). expected "not-H": the app must not invent a schedule.
C = ["paracetamol", "aceclofenac", "etoricoxib", "rosuvastatin", "febuxostat", "levetiracetam", "escitalopram oxalate", "voglibose",
     "olmesartan medoxomil", "cilnidipine", "ursodeoxycholic acid", "dapagliflozin", "teneligliptin", "vildagliptin", "duloxetine", "torasemide",
     "drotaverine", "citicoline", "aripiprazole", "tadalafil", "lornoxicam", "acebrophylline", "doxofylline", "norethisterone", "divalproex",
     "amisulpride", "sitagliptin", "linagliptin", "empagliflozin", "rabeprazole", "esomeprazole", "bilastine", "fexofenadine", "nebivolol"]
kept = []
for s in C:
    n = near_official(s)
    if n: print(f"control dropped (near an official word): {s} ~ {sorted(set(n))[:3]}")
    else: kept.append(s)
for s in kept[:30]: cases.append({"set": "C-control", "salt": s, "form": "tablet", "expected": "not-H", "evidence": "no official H/H1 entry within edit distance 2"})
json.dump({"note": "frozen before any Stage 2 fix; official text = CDSCO Drugs Rules, 1945 PDF", "cases": cases}, open(f"{V}/schedules-official.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print({k: sum(1 for c in cases if c["set"] == k) for k in ["A-adjudicated", "B-official-random", "C-control"]})
