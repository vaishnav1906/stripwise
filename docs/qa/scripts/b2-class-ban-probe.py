# QA B2: probe the LIVE data (public/data/shards) for products that fall under the CATEGORY bans (Section 26A) that
# StripWise's matcher skips. Each rule below is a direct reading of the notified wording; flagged groups are
# candidates for adjudication (some notifications carry exceptions noted alongside).
import glob, json, re, sys, collections
ROOT, OUT = sys.argv[1], sys.argv[2]
ANTIHIST = r"^(chlorpheniramine|chlorphenamine|dexchlorpheniramine|pheniramine|diphenhydramine|promethazine|cetirizine|levocetirizine|loratadine|desloratadine|fexofenadine|hydroxyzine|cyproheptadine|triprolidine|doxylamine|ebastine|bilastine|rupatadine|olopatadine|azelastine|ketotifen|mepyramine|bromp?heniramine|carbinoxamine|clemastine|meclizine|cinnarizine|dimenhydrinate|acrivastine|mizolastine)"
STEROID = r"^(prednisolone|prednisone|methylprednisolone|dexamethasone|betamethasone|hydrocortisone|deflazacort|triamcinolone|budesonide|fluticasone|mometasone|beclomethasone|beclometasone|clobetasol|cortisone|fludrocortisone|halobetasol|fluocinolone|fluocinonide|desonide|loteprednol|difluprednate|clobetasone)"
ANALGESIC = r"^(paracetamol|aspirin|ibuprofen|diclofenac|aceclofenac|nimesulide|mefenamic|naproxen|ketorolac|etoricoxib|piroxicam|meloxicam|tramadol|indomethacin|ketoprofen|flurbiprofen|dexketoprofen|lornoxicam|etodolac|celecoxib|serratiopeptidase)"
VITAMIN = r"^(thiamine|riboflavin|pyridoxine|cyanocobalamin|methylcobalamin|mecobalamin|niacinamide|nicotinamide|folic|ascorbic|cholecalciferol|calcitriol|vitamin|tocopheryl|biotin|calcium pantothenate|benfotiamine|retinol)"
SEDATIVE = r"^(diazepam|chlordiazepoxide|alprazolam|clonazepam|lorazepam|nitrazepam|phenobarbitone|phenobarbital|zolpidem|etizolam|clobazam)"
ANTICHOL = r"^(trihexyphenidyl|benzhexol|procyclidine|propantheline|biperiden|benztropine)"
BRONCHO = r"^(salbutamol|levosalbutamol|terbutaline|theophylline|doxofylline|bambuterol|formoterol|salmeterol|aminophylline|acebrophylline)"
ANTITUSSIVE = r"^(dextromethorphan|codeine|pholcodine|noscapine|chlophedianol|clobutinol)"
INTERNAL = {"tablet", "capsule", "syrup", "suspension", "solution", "injection", "infusion", "drops", "powder", "granules", "sachet", "liquid", "emulsion"}

def salts(desc): return [c.split("=")[0] for c in desc.split(" | ")[0].split("; ")]
def has(ss, rx): return [s for s in ss if re.search(rx, s)]

RULES = [
    ("G.S.R. 170(E): haloperidol + anticholinergic", lambda ss, f, n: has(ss, r"^haloperidol") and has(ss, ANTICHOL)),
    ("G.S.R. 377/498(E): flupentixol + melitracen", lambda ss, f, n: has(ss, r"^flupent") and has(ss, r"^melitracen")),
    ("G.S.R. 405(E): analgin + any other drug", lambda ss, f, n: has(ss, r"^(analgin|metamizole|dipyrone)") and len(ss) > 1),
    ("G.S.R. 633(E): oxyphenbutazone/phenylbutazone + any", lambda ss, f, n: has(ss, r"^(oxyphenbutazone|phenylbutazone)") and len(ss) > 1),
    ("G.S.R. 1057(E): chloramphenicol + any other drug, internal use", lambda ss, f, n: has(ss, r"^chloramphenicol") and len(ss) > 1 and f in INTERNAL - {"drops"}),
    ("G.S.R. 255(E): corticosteroid + any other drug (internal)", lambda ss, f, n: has(ss, STEROID) and len(ss) > 1 and f in {"tablet", "capsule", "syrup", "suspension", "injection", "solution", "liquid"}),
    ("G.S.R. 69(E): more than one antihistamine", lambda ss, f, n: len(has(ss, ANTIHIST)) > 1),
    ("G.S.R. 702(E): vitamin B1 + B6 + B12 (exactly)", lambda ss, f, n: len(ss) == 3 and has(ss, r"^(thiamine|benfotiamine)") and has(ss, r"^pyridoxine") and has(ss, r"^(cyanocobalamin|methylcobalamin|mecobalamin)")),
    ("G.S.R. 578(E): vitamins + analgesics", lambda ss, f, n: has(ss, VITAMIN) and has(ss, ANALGESIC)),
    ("G.S.R. 999(E): sedative/hypnotic/anxiolytic + analgesic-antipyretic", lambda ss, f, n: has(ss, SEDATIVE) and has(ss, ANALGESIC)),
    ("G.S.R. 290(E): bronchodilator + centrally acting antitussive and/or antihistamine", lambda ss, f, n: has(ss, BRONCHO) and (has(ss, ANTITUSSIVE) or has(ss, ANTIHIST))),
    ("G.S.R. 169(E): diazepam + diphenhydramine", lambda ss, f, n: has(ss, r"^diazepam") and has(ss, r"^diphenhydramine")),
    ("G.S.R. 170(E): nitrofurantoin + trimethoprim", lambda ss, f, n: has(ss, r"^nitrofurantoin") and has(ss, r"^trimethoprim")),
    ("G.S.R. 170(E): nalidixic acid + anti-amoebic", lambda ss, f, n: has(ss, r"^nalidixic") and has(ss, r"^(metronidazole|tinidazole|ornidazole|secnidazole|diloxanide)")),
    ("G.S.R. 170(E): loperamide + furazolidone", lambda ss, f, n: has(ss, r"^loperamide") and has(ss, r"^furazolidone")),
    ("G.S.R. 170(E): cyproheptadine + lysine/peptone", lambda ss, f, n: has(ss, r"^cyproheptadine") and has(ss, r"^(lysine|l lysine|peptone)")),
    ("G.S.R. 170(E): phenobarbitone + hyoscine/ergotamine/belladonna/anti-asthmatic", lambda ss, f, n: has(ss, r"^phenobarb") and has(ss, r"^(hyoscin|hyoscyamine|ergotamine|belladon|theophylline|salbutamol|ephedrine)")),
    ("G.S.R. 578(E): penicillin + sulphonamide", lambda ss, f, n: has(ss, r"(cillin)$") and has(ss, r"^(sulfa|sulpha)")),
    ("G.S.R. 578(E): tetracycline + vitamin C", lambda ss, f, n: has(ss, r"cycline$") and has(ss, r"^ascorbic")),
    ("G.S.R. 603(E): metoclopramide + systemic drug (except aspirin/paracetamol)", lambda ss, f, n: has(ss, r"^metoclopramide") and any(not re.search(r"^(metoclopramide|aspirin|paracetamol|simethicone|dimethicone)", s) for s in ss)),
    ("G.S.R. 731(E): antidiarrhoeal with kaolin/pectin/attapulgite/activated charcoal", lambda ss, f, n: has(ss, r"^(kaolin|pectin|attapulgite|activated charcoal)")),
    ("G.S.R. 863(E): anabolic steroid + other drugs", lambda ss, f, n: has(ss, r"^(nandrolone|stanozolol|oxandrolone|methandienone)") and len(ss) > 1),
    ("G.S.R. 814(E): pancreatin + other enzyme", lambda ss, f, n: has(ss, r"^(pancreatin|pancrelipase)") and has(ss, r"(papain|pepsin|diastase|fungal|bromelain|lactase|cellulase|amylase)")),
]

hits = collections.defaultdict(list)
for f in glob.glob(f"{ROOT}/public/data/shards/*.json"):
    for key, (desc, form, rel, nti, items, *_) in json.load(open(f, encoding="utf-8"))["g"].items():
        ss = salts(desc)
        for name, rule in RULES:
            if rule(ss, form, None):
                hits[name].append({"descriptor": desc, "products": len(items), "examples": [i[2] for i in items[:3]]})
summary = {k: {"groups": len(v), "products": sum(x["products"] for x in v)} for k, v in sorted(hits.items(), key=lambda kv: -sum(x["products"] for x in kv[1]))}
json.dump({"summary": summary, "hits": hits}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
for k, v in summary.items():
    print(f"{v['products']:6} products {v['groups']:4} groups  {k}")
    for x in hits[k][:3]: print(f"         e.g. {x['descriptor'][:70]} | {', '.join(x['examples'][:2])}")
