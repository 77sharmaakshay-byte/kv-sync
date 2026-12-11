#!/usr/bin/env python3
"""Ek case type (jaise WPSS) ke Nainital HC ke saare order / faisle: har case ka matter, nateeja, vishay, vakil.

    python3 scripts/export_case_type.py --db krishivlaw.db --type WPSS --chhantai lists/chhantai --out out/

Banta hai (out/ mein, <type> = wpss):
  <type>-ukhc.xlsx           Excel: 'Saransh' (ginti), 'Case-wise' (har case ek line, aakhri order se),
                             'Har order' (har order / faisla ek line)
  <type>-ukhc-case.csv.gz    Case-wise wali sheet
  <type>-ukhc-sab.csv.gz     Har order wali sheet (badi, isliye gz)
  <type>-ukhc.md             Saransh: saal, vishay, nateeja, judge ke hisaab se ginti

Vishay: database ki chhantai (labels, mukhya); jahan khaali wahan model ki chhantai (lists/chhantai, 'model' likha).
Nateeja: database (categories.outcome); khaali ho to model ka. Matter: faisle ka woh asli vaakya jahan petitioner ki
maang / chunauti likhi hai (quote, badla nahi). Aakhri hissa: faisle ka ant (operative order). Vakil text se.
Machine ka kaam hai — kisi case par bharosa karne se pehle faisla padh lein.
"""
import argparse
import csv
import glob
import gzip
import json
import re
import sqlite3
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from export_vishay import advocates, advocates_all, judges  # noqa: E402

MAANG = re.compile(r"[^.]{0,200}\b(?:seek(?:s|ing)?|pray(?:s|ing|er)|challeng\w*|assail\w*|impugn\w*|aggriev\w*|"
                   r"claim\w*|quash\w*|direct(?:ion)? to the respondents?|grievance)\b[^.]{0,350}", re.I)
COLS = ["case_type", "case_no", "date", "title", "petitioner", "respondent", "judges", "disposal", "nateeja", "nateeja_kahan",
        "shreni", "vishay", "vishay_kahan", "mudda", "vakil_pet", "vakil_res", "vakil_pet_sab", "vakil_res_sab", "matter", "aakhri_hissa", "cnr",
        "judgment_id"]
CASE_COLS = ["case_type", "case_no", "saal", "petitioner", "respondent", "orders", "pehla_order", "aakhri_order", "judges",
             "disposal", "nateeja", "nateeja_kahan", "shreni", "vishay", "vishay_kahan", "vakil_pet", "vakil_res", "vakil_pet_sab", "vakil_res_sab",
             "matter", "aakhri_hissa", "cnr"]


def chhantai_map(folder):
    out = {}
    for p in sorted(glob.glob(str(Path(folder) / "chhantai-*.jsonl.gz"))):
        with gzip.open(p, "rt", encoding="utf-8") as f:
            for line in f:
                r = json.loads(line)
                out[r["id"]] = r   # baad wali file (khaali-vishay wali) pehle wali par
    return out


def matter_of(text):
    m = MAANG.search(text[:20000])
    return m.group(0).strip(" ,;")[:550] if m else text[200:650].strip()


def case_key(no):
    m = re.match(r"([A-Z]+)/(\d+)/(\d{4})", no or "")
    return (int(m.group(3)), int(m.group(2))) if m else (0, 0)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--db", required=True, type=Path)
    ap.add_argument("--type", default="WPSS", help="case type; kai ho to comma se (WPSS,WPSB,SPA); ALL = saare")
    ap.add_argument("--shreni", default="", help="sirf is shreni ke (jaise Service); --hamesha wale type hamesha")
    ap.add_argument("--hamesha", default="WPSS,WPSB", help="--shreni ke saath bhi in type ke saare case")
    ap.add_argument("--naam", default="", help="file ka naam (khaali = type se)")
    ap.add_argument("--chhantai", default="", help="lists/chhantai folder (model ki chhantai)")
    ap.add_argument("--out", required=True, type=Path)
    args = ap.parse_args()
    typ = args.type.upper()
    types = [t for t in typ.split(",") if t and t != "ALL"]
    where = " AND (" + " OR ".join("j.case_no LIKE ?" for _ in types) + ")" if types else ""
    wargs = [t + "/%" for t in types]
    hamesha = {t.strip().upper() for t in args.hamesha.split(",") if t.strip()}
    def keep(no, cat, m):
        if not args.shreni:
            return True
        return (no or "").split("/")[0].upper() in hamesha or (cat or m.get("shreni", "")) == args.shreni
    con = sqlite3.connect(f"file:{args.db}?mode=ro", uri=True)
    model = chhantai_map(args.chhantai) if args.chhantai else {}
    print(f"model ki chhantai: {len(model)} faisle", flush=True)

    lab = defaultdict(list)
    for jid, v, up, hits in con.execute(
            "SELECT l.judgment_id, l.vishay, l.upvishay, l.hits FROM labels l JOIN judgments j ON j.id = l.judgment_id "
            "WHERE j.court = 'UKHC' AND l.strength = 'mukhya' AND l.mudda = ''" + where, wargs):
        lab[jid].append((hits or 0, v, up))

    rows = []
    q = ("SELECT j.id, j.case_no, j.cnr, j.title, j.petitioner, j.respondent, j.decision_date, j.judges, j.disposal, "
         "c.category, c.outcome, t.clean FROM judgments j LEFT JOIN categories c ON c.judgment_id = j.id "
         "LEFT JOIN texts t ON t.judgment_id = j.id WHERE j.court = 'UKHC'" + where)
    for jid, no, cnr, title, pet, res, date, jud, disp, cat, out, clean in con.execute(q, wargs):
        m = model.get(jid, {})
        if not keep(no, cat, m):
            continue
        text = re.sub(r"\s+", " ", clean or "")
        ups = [f"{v} > {u}" for _, v, u in sorted(lab.get(jid, []), reverse=True)[:3]]
        vk = "database" if ups else ""
        if not ups and m.get("vishay"):
            ups, vk = m["vishay"][:3], "model"
        nat, nk = out or "", "database" if out else ""
        if not nat and m.get("nateeja"):
            nat, nk = m["nateeja"], "model"
        pv, rv = advocates(text, no or "") if text else ("", "")
        pa, ra = advocates_all(text, no or "") if text else ([], [])
        rows.append(dict(case_type=(no or "").split("/")[0], case_no=no or "", date=date or "", title=(title or "")[:200], petitioner=(pet or "")[:150],
                         respondent=(res or "")[:150], judges=judges(jud), disposal=disp or "", nateeja=nat,
                         nateeja_kahan=nk, shreni=cat or m.get("shreni", ""), vishay="; ".join(ups), vishay_kahan=vk,
                         mudda=m.get("mudda", ""), vakil_pet=pv, vakil_res=rv,
                         vakil_pet_sab="; ".join(pa), vakil_res_sab="; ".join(ra),
                         matter=matter_of(text) if text else "(text nahi — scan PDF)",
                         aakhri_hissa=text[-700:] if text else "", cnr=cnr or "", judgment_id=jid))
        if len(rows) % 5000 == 0:
            print(f"  {len(rows)}", flush=True)
    rows.sort(key=lambda r: (case_key(r["case_no"]), r["date"]))
    print(f"{typ}: {len(rows)} order / faisle", flush=True)

    # case-wise: aakhri order ka nateeja / disposal; vishay / vakil jo pehle mile (aakhri se peeche)
    by = defaultdict(list)
    for r in rows:
        by[r["case_no"]].append(r)
    cases = []
    for no, rs in by.items():
        last = rs[-1]
        pick = lambda k: next((x[k] for x in reversed(rs) if x[k]), "")  # noqa: E731
        vrow = next((x for x in reversed(rs) if x["vishay"]), {})
        nrow = next((x for x in reversed(rs) if x["nateeja"]), {})
        cases.append(dict(case_type=rs[0]["case_type"], case_no=no, saal=case_key(no)[0] or "", petitioner=pick("petitioner"),
                          respondent=pick("respondent"), orders=len(rs), pehla_order=rs[0]["date"],
                          aakhri_order=last["date"], judges=last["judges"], disposal=pick("disposal"),
                          nateeja=nrow.get("nateeja", ""), nateeja_kahan=nrow.get("nateeja_kahan", ""),
                          shreni=pick("shreni"), vishay=vrow.get("vishay", ""), vishay_kahan=vrow.get("vishay_kahan", ""),
                          vakil_pet=pick("vakil_pet"), vakil_res=pick("vakil_res"),
                          vakil_pet_sab="; ".join(dict.fromkeys(n for x in rs for n in x["vakil_pet_sab"].split("; ") if n)),
                          vakil_res_sab="; ".join(dict.fromkeys(n for x in rs for n in x["vakil_res_sab"].split("; ") if n)),
                          matter=next(
                              (x["matter"] for x in rs if x["matter"] and not x["matter"].startswith("(")), rs[0]["matter"]),
                          aakhri_hissa=last["aakhri_hissa"], cnr=pick("cnr")))

    args.out.mkdir(parents=True, exist_ok=True)
    name = (args.naam or re.sub(r"[^a-z0-9]+", "-", typ.lower())) + "-ukhc"
    with gzip.open(args.out / f"{name}-case.csv.gz", "wt", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, CASE_COLS)
        w.writeheader()
        w.writerows(cases)
    with gzip.open(args.out / f"{name}-sab.csv.gz", "wt", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, COLS)
        w.writeheader()
        w.writerows(rows)

    def top(key, src, n=40):
        c = Counter()
        for r in src:
            for v in (r[key].split("; ") if key == "vishay" else [r[key]]):
                c[(v.split(" > ")[-1] if key == "vishay" else v) or "(pata nahi)"] += 1
        return c.most_common(n)

    saal = Counter(c["saal"] for c in cases)
    ctype = Counter(c["case_type"] for c in cases)
    jud = Counter(j.strip() for r in rows for j in r["judges"].split(",") if j.strip())
    summary = [("Kul case", len(cases)), ("Kul order / faisle", len(rows)),
               ("Vishay database se (case)", sum(c["vishay_kahan"] == "database" for c in cases)),
               ("Vishay model se (case)", sum(c["vishay_kahan"] == "model" for c in cases)),
               ("Vishay nahi (case)", sum(not c["vishay"] for c in cases)),
               ("Text nahi (scan PDF) order", sum(r["matter"].startswith("(text nahi") for r in rows))]
    L = [f"# Nainital High Court · saare {typ} case" + (f" (shreni: {args.shreni})" if args.shreni else ""), "",
         "Database (Kaggle) se. Vishay / nateeja jahan database mein khaali the wahan Nyay model ki chhantai "
         "('model' likha). Machine ka kaam — case par bharosa karne se pehle faisla padhein. Poori list: "
         f"`{name}.xlsx` (Case-wise, Har order).", ""]
    L += [f"- {k}: **{v:,}**" for k, v in summary] + [""]
    sections = [("Case type", ctype.most_common(40)), ("Saal (case number ka saal)", sorted(saal.items(), key=lambda x: str(x[0]))),
                ("Nateeja (case-wise, aakhri)", top("nateeja", cases, 20)),
                ("Disposal (case-wise, aakhri)", top("disposal", cases, 20)),
                ("Vishay (upvishay, case-wise)", top("vishay", cases, 60)),
                ("Judge (order ginti)", jud.most_common(40))]
    for head, items in sections:
        L += [f"## {head}", "", "| | Ginti |", "|---|---:|"] + [f"| {k} | {v:,} |" for k, v in items] + [""]
    (args.out / f"{name}.md").write_text("\n".join(L) + "\n", encoding="utf-8")

    try:
        if len(rows) > 120000:
            raise ImportError("bahut bade data ka xlsx nahi (GitHub 100 MB seema) — csv.gz dekhein")
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font
        wb = Workbook()
        ws = wb.active
        ws.title = "Saransh"
        for k, v in summary:
            ws.append([k, v])
        for head, items in sections:
            ws.append([])
            ws.append([head])
            ws.cell(ws.max_row, 1).font = Font(bold=True)
            for k, v in items:
                ws.append([str(k), v])
        ws.column_dimensions["A"].width = 60
        illegal = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")
        for title, cols, data in (("Case-wise", CASE_COLS, cases), ("Har order", COLS, rows)):
            s = wb.create_sheet(title)
            s.append(cols)
            for c in s[1]:
                c.font = Font(bold=True)
            for r in data:
                s.append([illegal.sub(" ", v) if isinstance(v, str) else v for v in (r[c] for c in cols)])
            s.freeze_panes = "B2"
            s.auto_filter.ref = s.dimensions
            for i, c in enumerate(cols, 1):
                letter = s.cell(1, i).column_letter
                s.column_dimensions[letter].width = 60 if c in ("matter", "aakhri_hissa", "vishay", "title") else 18
            for c in s[1]:
                c.alignment = Alignment(wrap_text=True)
        wb.save(args.out / f"{name}.xlsx")
    except ImportError as e:
        print("xlsx nahi bana:", e, flush=True)
    print(f"{len(cases)} case, {len(rows)} order -> {args.out}/{name}.*")


if __name__ == "__main__":
    main()
