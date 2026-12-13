# Real-photo OCR set: freeze and split BEFORE any testing (see docs/qa/round2/real-photo-set/README.md).
#   python docs/qa/scripts/real-photo-freeze.py <folder with RP-*.jpg and labels.csv>
# Writes <folder>/MANIFEST.json: SHA-256 of every image and of labels.csv, the seed, and each image's split
# (30% dev / 70% blind). Refuses to run if a split already exists (a frozen set is never re-split), if a labelled image
# is missing, or if an image has no camera EXIF (a sign it is generated or edited; override only with --allow-no-exif
# after checking the photo by hand).
import csv, hashlib, json, os, random, sys
from datetime import date
D = sys.argv[1]; allow = "--allow-no-exif" in sys.argv
M = os.path.join(D, "MANIFEST.json")
if os.path.exists(M): sys.exit("MANIFEST.json exists: this set is frozen. Do not re-split; add new photos as a new set.")
rows = list(csv.DictReader(open(os.path.join(D, "labels.csv"), encoding="utf-8-sig")))
rows = [r for r in rows if not r.get("notes", "").startswith("EXAMPLE ROW")]
sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
def has_camera_exif(p):
    b = open(p, "rb").read(65536)
    return b"Exif" in b and (b"Make" in b or b"Model" in b or b"\x01\x0f" in b or b"\x01\x10" in b)
problems = []
for r in rows:
    p = os.path.join(D, r["file_name"])
    if not os.path.exists(p): problems.append(f"missing image {r['file_name']}")
    elif not allow and not has_camera_exif(p): problems.append(f"no camera EXIF: {r['file_name']}")
    if r.get("independent_verification_status") not in ("verified (2 labellers agree)", "adjudicated", "verified", "adjudicated (3rd person)"):
        problems.append(f"not independently verified: {r['image_id']}")
if problems: sys.exit("Not frozen:\n  " + "\n  ".join(problems))
if len(rows) < 100: sys.exit(f"only {len(rows)} verified photos; the plan needs at least 100")
seed = int(date.today().strftime("%Y%m%d"))
ids = sorted(r["image_id"] for r in rows); random.Random(seed).shuffle(ids)
dev = set(ids[: round(0.3 * len(ids))])
json.dump({"frozen_on": date.today().isoformat(), "seed": seed, "labels_sha256": sha(os.path.join(D, "labels.csv")),
           "images": {r["image_id"]: {"file": r["file_name"], "sha256": sha(os.path.join(D, r["file_name"])), "split": "dev" if r["image_id"] in dev else "blind"} for r in rows}},
          open(M, "w"), indent=1)
print(f"frozen {len(rows)} photos: {len(dev)} dev, {len(rows) - len(dev)} blind, seed {seed}. Commit MANIFEST.json now.")
