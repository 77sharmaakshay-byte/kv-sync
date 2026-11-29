#!/usr/bin/env python3
"""Saare Nainital HC faisle model ki chhantai (shreni / vishay / mudda / nateeja) ke liye: ek JSONL.gz.

    python3 scripts/export_chhantai.py --db krishivlaw.db --out chhantai-input/

Har line: id, case_no, cnr, date, input (faisle ka shuru + ant, build_train_hc.text_of jaisa — training wala hi
format), aur database ki maujooda chhantai (gold: shreni, nateeja, mukhya upvishay — jahan hai). Kram fixed
(id ke hash se), taaki Kaggle par hisson mein (start, count) chalane par har baar wahi faisle wahi jagah.
Model in sab par chalta hai (kaggle/chhantai/chhantai.py); jahan database mein vishay khaali hai wahan model ka
jawab kaam aata hai, aur jahan hai wahan dono ki tulna se pata chalta hai model kitna sahi hai.
"""
import argparse
import gzip
import hashlib
import json
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_train_hc import labels, text_of  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--db", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--min-chars", type=int, default=300, help="isse chhote text (khaali / OCR nahi hua) chhodo")
    args = ap.parse_args()
    con = sqlite3.connect(f"file:{args.db}?mode=ro", uri=True)
    lab = labels(con, "UKHC")
    print(f"labels: {len(lab)} faisle", flush=True)
    rows = []
    for jid, case_no, cnr, date, cat, outcome, clean in con.execute(
            "SELECT j.id, j.case_no, j.cnr, j.decision_date, c.category, c.outcome, t.clean FROM judgments j "
            "JOIN texts t ON t.judgment_id = j.id LEFT JOIN categories c ON c.judgment_id = j.id "
            "WHERE j.court = 'UKHC'"):
        if not clean or len(clean) < args.min_chars:
            continue
        ups = sorted(lab[jid]["up"], reverse=True) if jid in lab else []
        rows.append({"id": jid, "case_no": case_no or "", "cnr": cnr or "", "date": date or "",
                     "input": text_of(clean),
                     "gold": {"shreni": cat or "", "nateeja": outcome or "", "vishay": [u for _, _, u in ups[:3]]}})
        if len(rows) % 20000 == 0:
            print(f"  {len(rows)}", flush=True)
    rows.sort(key=lambda r: hashlib.md5(str(r["id"]).encode()).hexdigest())
    args.out.mkdir(parents=True, exist_ok=True)
    with gzip.open(args.out / "faisle.jsonl.gz", "wt", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    stats = {"faisle": len(rows), "vishay_khaali": sum(1 for r in rows if not r["gold"]["vishay"]),
             "nateeja_khaali": sum(1 for r in rows if not r["gold"]["nateeja"])}
    (args.out / "stats.json").write_text(json.dumps(stats, indent=1))
    print(stats)


if __name__ == "__main__":
    main()
