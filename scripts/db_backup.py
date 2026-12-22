#!/usr/bin/env python3
"""krishivlaw.db ka backup Hugging Face (private dataset <naam>/krishivlaw-db) par. .github/workflows/db-backup.yml chalata hai.

Upload se pehle database jaancho (aadhi / tooti file achhe backup ke upar na chadhe), upload ke baad sha256 milao,
phir purane backup mein se sirf aakhri KEEP rakho (har ek ~10 GB, warna Hugging Face ki muft jagah bhar jaati hai).
"""
import argparse
import hashlib
import os
import sqlite3

NAME = "krishivlaw.db"
KEEP = 4
MIN_FAISLE = 300_000


def check(path, min_faisle=MIN_FAISLE):
    """Database khulta hai, tables poori hain, faisle kam nahi. Ginti lautao, gadbad ho to SystemExit."""
    db = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        pages, size = (db.execute(f"PRAGMA {p}").fetchone()[0] for p in ("page_count", "page_size"))
        if pages * size != os.path.getsize(path):
            raise SystemExit(f"database adhoora: {os.path.getsize(path)} bytes, hona chahiye {pages * size}")
        n = db.execute("SELECT count(*) FROM judgments").fetchone()[0]
        last = db.execute("SELECT length(clean) FROM texts ORDER BY judgment_id DESC LIMIT 1").fetchone()
    except sqlite3.DatabaseError as e:
        raise SystemExit(f"database kharab: {e}")
    finally:
        db.close()
    if n < min_faisle or not last:
        raise SystemExit(f"database mein sirf {n} faisle, kam se kam {min_faisle} chahiye")
    return n


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 24):
            h.update(chunk)
    return h.hexdigest()


def purane(files, current, keep=KEEP):
    """Hatane layak purane backup: sirf NAME, naye se purane ke kram mein `keep` ke baad wale, abhi wala kabhi nahi."""
    mine = sorted((f for f in files if f.filename == NAME), key=lambda f: f.pushed_at, reverse=True)
    return [f for f in mine[keep:] if current not in (f.oid, f.file_oid)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path")
    ap.add_argument("--check-only", action="store_true")
    a = ap.parse_args()
    n = check(a.path)
    print(f"database theek: {n} faisle, {os.path.getsize(a.path) // 2**20} MB", flush=True)
    if a.check_only:
        return
    from huggingface_hub import HfApi
    api = HfApi(token=os.environ["HF_TOKEN"])
    repo = f"{api.whoami()['name']}/krishivlaw-db"
    api.create_repo(repo, repo_type="dataset", private=True, exist_ok=True)
    if not api.repo_info(repo, repo_type="dataset").private:
        raise SystemExit(f"{repo} private nahi hai, upload nahi kiya")
    digest = sha256(a.path)
    api.upload_file(path_or_fileobj=a.path, path_in_repo=NAME, repo_id=repo, repo_type="dataset",
                    commit_message=f"database backup: {n} faisle")
    info = api.get_paths_info(repo, [NAME], repo_type="dataset")[0]
    if not info.lfs or info.lfs.sha256 != digest:
        raise SystemExit("upload ke baad file match nahi hui")
    print(f"backup: {repo} (private), {n} faisle, sha256 mil gaya", flush=True)
    try:  # safai na ho to bhi backup safal hai
        old = purane(list(api.list_lfs_files(repo, repo_type="dataset")), digest)
        print(f"purane backup hatane layak: {len(old)} (aakhri {KEEP} rakhte hain)")
        if old:
            api.permanently_delete_lfs_files(repo, old, repo_type="dataset")
    except Exception as e:  # noqa: BLE001
        print(f"::warning::purane backup ki safai nahi hui: {e}")


if __name__ == "__main__":
    main()
