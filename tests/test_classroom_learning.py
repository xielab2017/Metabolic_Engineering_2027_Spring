import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest

from server import classroom_learning as a2


def mutation(text, revision=0, nonce=None):
    payload = {"text": text, "revision": revision}
    if nonce is not None:
        payload["submissionId"] = nonce
    return payload


class A2Test(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "teaching.sqlite"
        self.db = sqlite3.connect(self.path)
        self.addCleanup(self.db.close)
        a2.init_db(self.db)
        self.key = "bde01c6c-69e2-42cb-a767-033b18af59cf"

    def problem(self, status, code, fn, *args):
        with self.assertRaises(a2.LearningError) as caught:
            fn(self.db, *args)
        self.assertEqual((status, code), (caught.exception.status, caught.exception.code))

    def test_draft_conflict_and_isolation(self):
        empty = {"draft": {"text": "", "revision": 0}, "receipt": None}
        self.assertEqual(a2.get_a2(self.db, 12), empty)
        a2.save_draft(self.db, 12, mutation("设备 A"))
        self.problem(409, "revision_conflict", a2.save_draft, 12, mutation("设备 B"))
        self.assertEqual(a2.get_a2(self.db, 12)["draft"], {"text": "设备 A", "revision": 1})
        self.assertEqual(a2.get_a2(self.db, 21), empty)
        a2.save_draft(self.db, 12, mutation("", 1))
        self.assertEqual(a2.get_a2(self.db, 12)["draft"]["text"], "")

    def test_replay_is_original_receipt_even_after_post_submit_edit(self):
        p = mutation("A2 snapshot", nonce=self.key)
        first = a2.submit_a2(self.db, 12, p)
        self.assertEqual(first["receipt"]["version"], 1)
        a2.save_draft(self.db, 12, mutation("updated draft", 1))
        self.assertEqual(a2.submit_a2(self.db, 12, p), first)
        self.assertEqual(a2.get_a2(self.db, 12)["draft"]["text"], "updated draft")
        self.problem(409, "submission_conflict", a2.submit_a2, 12, mutation("new", 0, self.key))
        self.problem(409, "submission_conflict", a2.submit_a2, 12, mutation(p["text"], 2, self.key))
        self.problem(409, "revision_conflict", a2.submit_a2, 12, mutation("new", 0, "1"*20))
        second = a2.submit_a2(self.db, 12, mutation("edited and submitted", 2, "1"*20))
        self.assertEqual(second["receipt"]["version"], 2)
        self.assertEqual(second["draft"]["revision"], 3)
        other = a2.submit_a2(self.db, 21, p)
        self.assertEqual(other["receipt"]["version"], 1)

    def test_two_devices_same_base_revision(self):
        barrier = Barrier(2)
        def writer(key):
            conn = sqlite3.connect(self.path, timeout=5)
            try:
                barrier.wait(timeout=5)
                return a2.submit_a2(conn, 7, mutation(key, nonce=key))["receipt"]["version"]
            except a2.LearningError as error:
                return error.code
            finally:
                conn.close()
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(writer, ("a"*24, "b"*24)))
        self.assertCountEqual(results, [1, "revision_conflict"])
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM a2_submissions").fetchone()[0], 1)

    def test_upgrade_keeps_existing_a2_work_receipt_and_directory(self):
        with sqlite3.connect(":memory:") as db:
            db.executescript("""
                CREATE TABLE a2_drafts(owner TEXT PRIMARY KEY,archive_id TEXT,text TEXT,revision INTEGER);
                CREATE TABLE a2_submissions(owner TEXT,version INTEGER,request_key TEXT,base_revision INTEGER,submitted_at TEXT,text TEXT);
                INSERT INTO a2_drafts VALUES('7','old-course-alias','draft after submission',2);
                INSERT INTO a2_submissions VALUES('7',1,'first-submission-key',0,'2026-01-01','submitted text');
            """)
            for _ in range(2):
                a2.init_db(db)
            self.assertEqual(a2.alias_for(db, 7), 'old-course-alias')
            db.commit()
            self.assertEqual(a2.get_work(db, 7, 'A2')['draft']['revision'], 2)
            self.assertEqual(a2.get_work(db, 7, 'A4')['draft']['revision'], 0)
            self.assertEqual(a2.submit_work(db, 7, mutation('second', 2, 'x'*24))['receipt']['version'], 2)
            self.assertEqual(db.execute('SELECT COUNT(*) FROM legacy_a2_submissions').fetchone()[0], 1)

    def test_invalid_mutation_does_not_create_records(self):
        self.problem(400, "invalid_revision", a2.save_draft, 1, mutation("okay", True))
        self.problem(400, "invalid_revision", a2.save_draft, 1, mutation("okay", -1))
        self.problem(400, "invalid_draft", a2.save_draft, 1, mutation("x"*20_001))
        self.problem(400, "invalid_draft", a2.save_draft, 1, mutation("\ud800"))
        self.problem(400, "invalid_submission_id", a2.submit_a2, 1, mutation("a", nonce="bad"))
        self.problem(400, "empty_submission", a2.submit_a2, 1, mutation("  \n", nonce=self.key))
        self.problem(401, "registration_required", a2.get_a2, None)
        self.assertEqual(a2.teacher_report(self.db)["started"], 0)

    def test_teacher_roster_and_minimized_archive(self):
        self.db.execute("CREATE TABLE classroom_students (id INTEGER PRIMARY KEY, name TEXT, student_id TEXT)")
        self.db.executemany("INSERT INTO classroom_students VALUES (?,?,?)",
                            [(1,"sample-one","ref001"),(2,"sample-two","ref002"),(3,"sample-three","ref003")])
        self.db.commit()
        a2.submit_a2(self.db, 1, mutation("first snapshot", nonce=self.key))
        a2.submit_a2(self.db, 1, mutation("second snapshot", 1, "b"*32))
        a2.save_draft(self.db, 1, mutation("unsubmitted edit", 2))
        a2.save_draft(self.db, 2, mutation("never submitted"))
        report = a2.teacher_report(self.db)
        self.assertEqual([report[k] for k in ("registered", "started", "notStarted", "submitted", "draftOnly")], [3,2,1,1,1])
        for sensitive in ("sample-one", "ref003", "first snapshot", "unsubmitted edit"):
            self.assertNotIn(sensitive, json.dumps(report))
        self.assertEqual([s["status"] for s in a2.teacher_report(self.db, True)["students"]],
                         ["submitted", "draft", "not_started"])
        dest = Path(self.tmp.name) / "archive"
        self.assertEqual(a2.archive(self.db, dest), 2)
        with self.assertRaises(FileExistsError):
            a2.archive(self.db, dest)
        artifact = dest / "a2-submissions.jsonl"
        items = [json.loads(line) for line in artifact.read_text(encoding="utf-8").splitlines()]
        self.assertEqual([i["text"] for i in items], ["first snapshot", "second snapshot"])
        self.assertEqual(set(items[0]), {"assignment", "courseAlias", "text", "version", "submittedAt"})
        self.assertEqual(items[0]["courseAlias"], items[1]["courseAlias"])
        self.assertEqual(artifact.stat().st_mode & 0o077, 0)


if __name__ == "__main__":
    unittest.main()
