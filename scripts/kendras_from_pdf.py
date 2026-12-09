"""Converts the official "List of Kendra" PDF (janaushadhi.gov.in) into data/raw/kendra_locations.csv.

    python scripts/kendras_from_pdf.py "path/to/kendra.pdf"      (needs: pip install pypdf)

The PDF's columns are Sr.No, Kendra Code, Name, State, District, Pin Code, Address. Cells wrap over several lines and
records run across page breaks, so each record is found by its "<number> PMBJK<code>" start, and split by a known
state / UT name followed by a district and a 6-digit PIN code.

The "Name" column is the Kendra's operator (a person or an institution, as published by PMBI); it is kept as
`operator`. Rows that can't be split with confidence are written to build-reports/kendra-pdf-rejects.txt.
"""
import csv
import re
import sys
from pathlib import Path

from pypdf import PdfReader

STATES = [
    "Andaman And Nicobar Islands", "Andaman & Nicobar Islands", "Andaman and Nicobar", "Andhra Pradesh", "Arunachal Pradesh",
    "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra And Nagar Haveli And Daman And Diu", "Dadra And Nagar Haveli",
    "Daman And Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu And Kashmir", "Jammu & Kashmir",
    "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
    "Mizoram", "Nagaland", "Odisha", "Orissa", "Puducherry", "Pondicherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
]
# longest first, so "Dadra And Nagar Haveli And Daman And Diu" wins over "Dadra And Nagar Haveli"
STATE_RE = "|".join(re.escape(s) for s in sorted(STATES, key=len, reverse=True))
# the name may be empty; a district may contain digits ("North 24 Parganas") but is always followed by a 6-digit PIN
RECORD = re.compile(rf"^(?:(?P<name>.*?)\s)?(?P<state>{STATE_RE})\s(?P<district>.+?)\s(?P<pin>[1-9]\d{{5}})(?:\s(?P<address>.*))?$", re.IGNORECASE)
START = re.compile(r"(?:^|\s)(\d{1,6})\s(PMBJK\d{5,6})\s")
HEADER = re.compile(r"List of Kendra|Sr\.No\s+Kendra\s+Code\s+Name\s+State\s+Name\s+District\s+Name\s+Pin\s+Code\s+Address", re.IGNORECASE)


def records(pdf_path: str):
    text = " ".join((page.extract_text() or "") for page in PdfReader(pdf_path).pages)
    text = re.sub(r"\s+", " ", text)
    text = HEADER.sub(" ", text)
    text = re.sub(r"\s+", " ", text)
    starts = list(START.finditer(text))
    for i, m in enumerate(starts):
        end = starts[i + 1].start() if i + 1 < len(starts) else len(text)
        yield m.group(2), text[m.end():end].strip()


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    out_path = Path("data/raw/kendra_locations.csv")
    rejects_path = Path("build-reports/kendra-pdf-rejects.txt")
    rows, rejects, seen = [], [], set()
    for code, body in records(sys.argv[1]):
        m = RECORD.match(body)
        if not m or code in seen:
            rejects.append(f"{code}\t{'duplicate' if code in seen else 'unsplit'}\t{body[:200]}")
            continue
        seen.add(code)
        state = next(s for s in STATES if s.lower() == m.group("state").lower())
        rows.append({
            "kendra_code": code,
            "kendra_name": "Pradhan Mantri Bhartiya Janaushadhi Kendra",
            "operator": re.sub(r"\s+", " ", (m.group("name") or "")).strip(" ,"),
            "address": (m.group("address") or "").strip(" ,"),
            "district": m.group("district").strip(" ,"),
            "state": state,
            "pincode": m.group("pin"),
        })
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["kendra_code", "kendra_name", "operator", "address", "district", "state", "pincode"])
        w.writeheader()
        w.writerows(rows)
    rejects_path.parent.mkdir(parents=True, exist_ok=True)
    rejects_path.write_text("\n".join(rejects) + ("\n" if rejects else ""), encoding="utf-8")
    print(f"{len(rows)} Kendras written to {out_path}; {len(rejects)} rejected (see {rejects_path}).")


if __name__ == "__main__":
    main()
