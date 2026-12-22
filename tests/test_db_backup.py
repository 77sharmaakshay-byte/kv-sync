"""scripts/db_backup.py: tooti database upload na ho, safai mein abhi wala backup kabhi na hate.

    python3 -m unittest tests.test_db_backup
"""
import importlib.util
import os
import sqlite3
import tempfile
import unittest
from types import SimpleNamespace as NS

spec = importlib.util.spec_from_file_location(
    "db_backup", os.path.join(os.path.dirname(__file__), "..", "scripts", "db_backup.py"))
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)


def f(i, name=b.NAME):
    return NS(filename=name, oid=f"o{i}", file_oid=f"f{i}", pushed_at=i)


class DbBackupTest(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.dir.name, "x.db")
        db = sqlite3.connect(self.path)
        db.executescript("CREATE TABLE judgments(id INTEGER PRIMARY KEY); CREATE TABLE texts(judgment_id INTEGER PRIMARY KEY, clean TEXT);")
        db.executemany("INSERT INTO judgments VALUES (?)", [(i,) for i in range(5000)])
        db.executemany("INSERT INTO texts VALUES (?, 'faisla')", [(i,) for i in range(5000)])
        db.commit()
        db.close()

    def tearDown(self):
        self.dir.cleanup()

    def test_good(self):
        self.assertEqual(b.check(self.path, 5000), 5000)

    def test_too_few(self):
        with self.assertRaises(SystemExit):
            b.check(self.path, 5001)

    def test_truncated(self):
        os.truncate(self.path, os.path.getsize(self.path) // 2)
        with self.assertRaises(SystemExit):
            b.check(self.path, 1)

    def test_not_a_database(self):
        with open(self.path, "wb") as fh:
            fh.write(b"<html>404</html>" * 500)
        with self.assertRaises(SystemExit):
            b.check(self.path, 1)

    def test_purane(self):
        files = [f(i) for i in range(1, 7)] + [f(0, "README.md")]
        self.assertEqual([x.pushed_at for x in b.purane(files, "o6")], [2, 1])
        self.assertEqual([x.pushed_at for x in b.purane(files, "o1")], [2])   # abhi wala purana ho tab bhi bache
        self.assertEqual([x.pushed_at for x in b.purane(files, "f1")], [2])
        self.assertEqual(b.purane(files[:4], "o4"), [])


if __name__ == "__main__":
    unittest.main()
