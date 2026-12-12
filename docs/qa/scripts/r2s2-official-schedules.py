# Stage 2: extract Schedule H and H1 entries INDEPENDENTLY from the official CDSCO PDF text (Drugs Rules, 1945, as
# published by CDSCO, 874 pp.), not from the app's own list. Entries are kept exactly as printed (typos included).
# python docs/qa/scripts/r2s2-official-schedules.py <text.txt from the PDF> <out.json>
import json, re, sys
lines = open(sys.argv[1], encoding="utf-8").read().split("\n")
def block(start_pat, end_pat, after=0):
    s = next(i for i, l in enumerate(lines) if i >= after and re.search(start_pat, l))
    e = next(i for i, l in enumerate(lines) if i > s and re.search(end_pat, l))
    return s, e
def entries(a, b):
    text = "\n".join(l for l in lines[a:b] if not l.startswith("=====PAGE") and "Central Drugs Standard Control" not in l)
    text = re.sub(r"\d\[", "", text)  # amendment markers like 3[47. Oxytocin]
    text = re.sub(r"[ \t](\d{1,3}\.\s)", r"\n\1", text)  # two entries printed on one line ("46. Zolpidem 47. Oxytocin")
    text = re.sub(r"(?m)^no\.\s*$", "NOFIX.", text)  # entry 110 is printed as "no." instead of its number
    out = []
    for m in re.finditer(r"(?m)^\s*(\d{1,3}|NOFIX)\.\s*\n?\s*([^\n]+)", text):
        name = m.group(2).strip().rstrip("]").strip()
        no = (out[-1]["no"] + 1 if out else 0) if m.group(1) == "NOFIX" else int(m.group(1))
        # names may start with a digit locant ("5-Fluorouracil"), but not with a bare number
        if name and not re.match(r"^\d+\.?\s*$|^\d+\s", name): out.append({"no": no, "name": name})
    return out
hs, he = block(r"^\[SCHEDULE H\]", r"^Note: —1\. Preparations exempted")
h1s, h1e = block(r"SCHEDULE HI \(See rules 65 and 97\)", r"^SCHEDULE I\s*$", hs)
H = entries(hs, he); H1 = entries(h1s, h1e)
json.dump({"source": "CDSCO, Drugs Rules, 1945 (cdsco.gov.in .../2022/drug_rules/Drugs Rules, 1945.pdf), text extracted with PyMuPDF", "H": H, "H1": H1}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(f"Schedule H entries: {len(H)} (last no. {H[-1]['no']}); H1 entries: {len(H1)} (last no. {H1[-1]['no']})")
nums = [e["no"] for e in H]; missing = sorted(set(range(1, max(nums) + 1)) - set(nums))
print("H numbers missing from the parse:", missing[:40], "count", len(missing))
