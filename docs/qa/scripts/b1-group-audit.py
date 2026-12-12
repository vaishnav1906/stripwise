# QA B1 (data level): scan every equivalence group in the LIVE data files (public/data/shards) for products whose
# own NAME contradicts the group they were put in. The name is independent evidence: it comes from the maker/source
# and is not used to build the group key. Each flag is a candidate false equivalence for manual adjudication.
import glob, json, re, sys, random, collections
ROOT = sys.argv[1]; OUT = sys.argv[2]
random.seed(20261212)

ROUTE = [
    ("eye", r"\b(eye|ophthalmic|opth|e/d)\b"), ("ear", r"\b(ear|otic|aural|e/e)\b"), ("nasal", r"\b(nasal|nose)\b"),
    ("oral-mucosal", r"\b(oral gel|mouth|gum paint|dental|mouth ?wash|gargle|lozenge)\b"), ("vaginal", r"\b(vaginal|pessar|v-tab|vag)\b"),
    ("rectal", r"\b(rectal|suppositor|enema)\b"),
]
RELEASE_WORDS = [("sustained", r"\b(sr|er|xr|xl|cr|pr|retard|prolonged|extended|sustained|controlled|od)\b"),
                 ("delayed", r"\b(ec|dr|gastro[ -]?resistant|enteric)\b"), ("dispersible", r"\b(dt|dispersible)\b"),
                 ("dissolving", r"\b(md|odt|mouth dissolving|orally disintegrating)\b"), ("chewable", r"\b(chewable)\b")]
FORM_WORDS = {"tablet": r"\btab(let)?s?\b", "capsule": r"\bcap(sule)?s?\b", "syrup": r"\bsyrup\b", "suspension": r"\bsuspension\b",
              "injection": r"\b(injection|inj|vial|ampoule)\b", "drops": r"\bdrops?\b", "cream": r"\bcream\b", "gel": r"\bgel\b",
              "ointment": r"\bointment\b", "lotion": r"\blotion\b", "solution": r"\bsolution\b", "powder": r"\bpowder\b"}
COMBO_HINT = r"\b(plus|forte|cp|am|at|h|hc|ls|sp|lc|mr|d|m|dsr|trio|duo|kit)\b"

flags = collections.defaultdict(list)
groups = multi = products = 0
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, release, nti, items) in json.load(open(f, encoding="utf-8"))["g"].items():
        groups += 1; products += len(items)
        if len(items) < 2: continue
        multi += 1
        comps = desc.split(" | ")[0].split("; ")
        n_ing = len(comps)
        nums = set()
        for c in comps:
            for v in re.findall(r"=(\d+(?:\.\d+)?)", c): nums.add(float(v))
        names = [(i[0], i[1], i[2]) for i in items]
        # route
        routes = collections.defaultdict(list)
        for pid, src, name in names:
            for r, rx in ROUTE:
                if re.search(rx, name, re.I): routes[r].append(name)
        if len(routes) >= 2:
            flags["route-mix"].append((key, desc, {r: v[:3] for r, v in routes.items()}))
        for pid, src, name in names:
            n = name.lower()
            # release words that contradict the group's release
            for rel, rx in RELEASE_WORDS:
                if re.search(rx, n) and rel != release:
                    flags[f"release-word:{rel}-in-{release}"].append((key, desc, name)); break
            # form words that contradict the group's form
            for fm, rx in FORM_WORDS.items():
                if re.search(rx, n) and fm != form and not (fm in ("tablet", "capsule") and form in ("tablet", "capsule") and False):
                    flags[f"form-word:{fm}-in-{form}"].append((key, desc, name)); break
            # combination hints in a single-ingredient group
            if n_ing == 1 and src != 0 and re.search(COMBO_HINT, n) and not re.search(r"\b(d3|vitamin d)\b", n):
                flags["combo-hint-in-single"].append((key, desc, name))
            # a number in the name followed by mg/mcg that is not one of the group's strengths
            for v, u in re.findall(r"(\d+(?:\.\d+)?)\s*(mg|mcg|gm|g)\b", n):
                val = float(v) * (0.001 if u == "mcg" else 1000 if u in ("g", "gm") else 1)
                group_mg = set()
                for c in comps:
                    m = re.search(r"=(\d+(?:\.\d+)?) (mg|mcg|g)\b", c)
                    if m: group_mg.add(round(float(m.group(1)) * (0.001 if m.group(2) == "mcg" else 1000 if m.group(2) == "g" else 1), 6))
                if group_mg and round(val, 6) not in group_mg and "/" not in n and "ml" not in n:
                    flags["name-strength-mismatch"].append((key, desc, name)); break

summary = {"groups": groups, "groups_with_2plus": multi, "products": products, "flags": {k: len(v) for k, v in sorted(flags.items(), key=lambda x: -len(x[1]))}}
json.dump({"summary": summary, "samples": {k: random.sample(v, min(25, len(v))) for k, v in flags.items()}}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(json.dumps(summary, indent=1))
