import json, sys, urllib.request, urllib.parse, concurrent.futures as cf
ds, total, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
def page(off):
    q = urllib.parse.urlencode({"dataset": ds, "config": "default", "split": "train", "offset": off, "length": 100})
    for _ in range(4):
        try:
            with urllib.request.urlopen("https://datasets-server.huggingface.co/rows?" + q, timeout=60) as r:
                return [x["row"] for x in json.load(r)["rows"]]
        except Exception: pass
    return None
rows, missing = [], 0
with cf.ThreadPoolExecutor(6) as ex:
    for chunk in ex.map(page, range(0, total, 100)):
        if chunk is None: missing += 1
        else: rows += chunk
for r in rows: r.pop("embeddings", None); r.pop("image_url", None); r.pop("Image URL", None)
json.dump(rows, open(out, "w", encoding="utf-8"), ensure_ascii=False)
print(ds, len(rows), "rows saved; pages missing:", missing)
