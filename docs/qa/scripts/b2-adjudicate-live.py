# Adjudicate live groups whose ingredient set equals a banned set, applying the ban's own form and strength limits.
import json, re, sys
d = json.load(open(sys.argv[1], encoding="utf-8"))
FAM = [("injection", r"inj|infusion|parenteral|i\.v|intravenous"), ("oral-liquid", r"syrup|suspension|oral liquid|liquid|drops|solution"),
       ("topical", r"cream|gel|ointment|lotion|topical|external"), ("tablet", r"tablet"), ("capsule", r"capsule")]
FORM_FAM = {"injection": "injection", "infusion": "injection", "syrup": "oral-liquid", "suspension": "oral-liquid", "solution": "oral-liquid", "liquid": "oral-liquid", "drops": "oral-liquid",
            "cream": "topical", "gel": "topical", "ointment": "topical", "lotion": "topical", "tablet": "tablet", "capsule": "capsule"}
def ban_fam(text):
    for fam, rx in FAM:
        if re.search(rx, text, re.I): return fam
    return None
def nums(text): return [float(x) for x in re.findall(r"(\d+(?:\.\d+)?)\s*mg", text, re.I)]
violations, allowed = [], 0
seen = set()
for h in d["liveHits"]:
    sig = (h["notification"], h["descriptor"])
    if sig in seen: continue
    seen.add(sig)
    form = h["descriptor"].split(" | ")[1]
    bf = ban_fam(h["ban"]); pf = FORM_FAM.get(form)
    if bf and pf and bf != pf: allowed += 1; continue
    bn = sorted(nums(h["ban"]))
    if bn:
        comp = h["descriptor"].split(" | ")[0]
        pn = []
        for v, u in re.findall(r"=(\d+(?:\.\d+)?) (mg/ml|mg)\b", comp):
            pn.append(float(v) * (5 if u == "mg/ml" else 1))  # oral liquids: per 5 ml, as such bans are written
        if sorted(pn) != bn: allowed += 1; continue
    violations.append(h)
print(f"distinct live hits: {len(seen)}; excused by the ban's own form/strength limits: {allowed}; VIOLATIONS: {len(violations)} groups, {sum(v['products'] for v in violations)} products")
for v in violations: print(f"  {v['products']:4}x | {v['notification']} | ban: {v['ban'][:70]} | live: {v['descriptor'][:75]} | {', '.join(v['examples'][:2])[:60]}")
json.dump(violations, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
