"""FluxLab A2 persistence and an offline, operator-only export for a single course.

Use one idle SQLite connection per request. Authentication, request size limits and
CSRF checks belong to the HTTP handler. Report and archive read a single snapshot.
"""

import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3


MAX_TEXT_LENGTH = 20_000
REQUEST_KEY = re.compile(r"[a-zA-Z0-9_-]{16,90}")


class LearningError(Exception):
    def __init__(self, status, code):
        super().__init__(code)
        self.status = status
        self.code = code


def init_db(conn):
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS course_aliases (
          owner TEXT PRIMARY KEY, alias TEXT NOT NULL UNIQUE);
        CREATE TABLE IF NOT EXISTS assignment_drafts (
            owner TEXT NOT NULL REFERENCES course_aliases(owner), assignment TEXT NOT NULL,
            text TEXT NOT NULL DEFAULT '', revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
            PRIMARY KEY(owner, assignment));
        CREATE TABLE IF NOT EXISTS assignment_submissions (
            owner TEXT NOT NULL, assignment TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>0),
            request_key TEXT NOT NULL, base_revision INTEGER NOT NULL, submitted_at TEXT NOT NULL, text TEXT NOT NULL,
            PRIMARY KEY(owner,assignment,version), UNIQUE(owner,assignment,request_key),
            FOREIGN KEY(owner,assignment) REFERENCES assignment_drafts(owner,assignment));
        CREATE TABLE IF NOT EXISTS course_events (
          owner TEXT NOT NULL, event_key TEXT NOT NULL, week INTEGER NOT NULL,
          activity TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(owner,event_key));
        CREATE INDEX IF NOT EXISTS course_week ON course_events(owner,week);
        CREATE TABLE IF NOT EXISTS github_archives (
          repo TEXT NOT NULL, path TEXT NOT NULL, PRIMARY KEY(repo,path));
    """)

    with _write(conn):
        # Upgrade legacy A2 records in one transaction and preserve their original tables.
        if conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='a2_drafts'").fetchone():
            conn.execute("INSERT OR IGNORE INTO course_aliases SELECT owner,archive_id FROM a2_drafts")
            conn.execute("INSERT INTO assignment_drafts SELECT owner,'A2',text,revision FROM a2_drafts")
            conn.execute("""INSERT INTO assignment_submissions
                            SELECT owner,'A2',version,request_key,base_revision,submitted_at,text FROM a2_submissions""")
            conn.execute("ALTER TABLE a2_submissions RENAME TO legacy_a2_submissions")
            conn.execute("ALTER TABLE a2_drafts RENAME TO legacy_a2_drafts")
        conn.execute("""CREATE VIEW IF NOT EXISTS a2_drafts AS SELECT d.owner,a.alias AS archive_id,d.text,d.revision
                        FROM assignment_drafts d JOIN course_aliases a USING(owner) WHERE assignment='A2'""")
        conn.execute("""CREATE VIEW IF NOT EXISTS a2_submissions AS SELECT owner,version,request_key,base_revision,submitted_at,text
                        FROM assignment_submissions WHERE assignment='A2'""")


def alias_for(db, owner):
    db.execute("INSERT OR IGNORE INTO course_aliases VALUES (?,?)",
               (str(owner), secrets.token_hex(12)))
    return db.execute("SELECT alias FROM course_aliases WHERE owner=?", (str(owner),)).fetchone()[0]


def _owner(user_id):
    if type(user_id) not in (int, str) or not str(user_id).strip():
        raise LearningError(401, "registration_required")
    return str(user_id)


def _payload(payload, submitting=False):
    if not isinstance(payload, dict):
        raise LearningError(400, "invalid_draft")
    text = payload.get("text")
    revision = payload.get("revision")
    if type(revision) is not int or not 0 <= revision < 2**63 - 1:
        raise LearningError(400, "invalid_revision")
    if not isinstance(text, str) or len(text) > MAX_TEXT_LENGTH or "\0" in text:
        raise LearningError(400, "invalid_draft")
    try:
        text.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise LearningError(400, "invalid_draft") from exc
    key = payload.get("submissionId")
    if submitting:
        if not text.strip():
            raise LearningError(400, "empty_submission")
        if not isinstance(key, str) or not REQUEST_KEY.fullmatch(key):
            raise LearningError(400, "invalid_submission_id")
    return text, revision, key


@contextmanager
def _write(conn):
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield
        conn.commit()
    except BaseException:
        conn.rollback()
        raise


def _response(text, revision, version, submitted_at):
    receipt = {"version": version, "submittedAt": submitted_at} if version else None
    return {"draft": {"text": text, "revision": revision}, "receipt": receipt}


ASSIGNMENTS = ('A1', 'A2', 'A3', 'A4', 'A5')


def get_work(conn, user_id, assignment='A2'):
    owner = _owner(user_id)
    row = conn.execute("""
        SELECT d.text,d.revision,s.version,s.submitted_at FROM assignment_drafts d
        LEFT JOIN assignment_submissions s USING(owner,assignment)
        WHERE d.owner=? AND d.assignment=? ORDER BY s.version DESC LIMIT 1
    """, (owner, assignment)).fetchone()
    return _response(*row) if row else _response("", 0, None, None)


def _replace_draft(conn, owner, assignment, text, revision):
    alias_for(conn, owner)
    conn.execute("INSERT OR IGNORE INTO assignment_drafts(owner,assignment) VALUES(?,?)", (owner, assignment))
    cursor = conn.execute("""
        UPDATE assignment_drafts SET text=?, revision=revision+1
        WHERE owner=? AND assignment=? AND revision=?
    """, (text, owner, assignment, revision))
    if cursor.rowcount != 1:
        raise LearningError(409, "revision_conflict")


def save_draft(conn, user_id, payload, assignment='A2'):
    owner = _owner(user_id)
    text, revision, _ = _payload(payload)
    with _write(conn):
        _replace_draft(conn, owner, assignment, text, revision)
        return get_work(conn, owner, assignment)


def submit_work(conn, user_id, payload, assignment='A2'):
    owner = _owner(user_id)
    text, revision, key = _payload(payload, submitting=True)
    with _write(conn):
        prior = conn.execute("""
            SELECT text,base_revision,version,submitted_at FROM assignment_submissions
            WHERE owner=? AND assignment=? AND request_key=?
        """, (owner, assignment, key)).fetchone()
        if prior:
            if prior[0] != text or prior[1] != revision:
                raise LearningError(409, "submission_conflict")
            return _response(text, revision + 1, prior[2], prior[3])
        _replace_draft(conn, owner, assignment, text, revision)
        version = conn.execute("""
            SELECT COALESCE(MAX(version),0)+1 FROM assignment_submissions WHERE owner=? AND assignment=?
        """, (owner, assignment)).fetchone()[0]
        submitted_at = datetime.now(timezone.utc).isoformat(timespec="milliseconds")
        conn.execute("""
            INSERT INTO assignment_submissions(owner,assignment,version,request_key,base_revision,submitted_at,text)
            VALUES(?,?,?,?,?,?,?)
        """, (owner, assignment, version, key, revision, submitted_at, text))
        return _response(text, revision + 1, version, submitted_at)


# Public Python entry points used by the earlier A2 classroom.
get_a2 = get_work
submit_a2 = submit_work


def teacher_report(conn, with_roster=False):
    """Return A2 activity and counts; include names only for an explicit roster report."""
    rows = conn.execute("""
        SELECT d.archive_id, COUNT(s.version), MAX(s.submitted_at)
        FROM a2_drafts d LEFT JOIN a2_submissions s ON d.owner=s.owner
        GROUP BY d.owner ORDER BY d.archive_id
    """)
    students = [
        {"courseAlias": alias, "status": "submitted" if versions else "draft",
         "versions": versions, "lastSubmittedAt": last_time}
        for alias, versions, last_time in rows
    ]
    submitted = sum(student["versions"] > 0 for student in students)
    report = {
        "assignment": "A2", "started": len(students), "submitted": submitted,
        "draftOnly": len(students) - submitted, "students": students
    }
    has_registry = conn.execute("""
        SELECT 1 FROM sqlite_master WHERE type='table' AND name='classroom_students'
    """).fetchone()
    if has_registry:
        registered, not_started = conn.execute("""
            SELECT COUNT(*), COUNT(*) - COUNT(d.owner)
            FROM classroom_students c LEFT JOIN a2_drafts d ON d.owner=CAST(c.id AS TEXT)
        """).fetchone()
        report.update(registered=registered, notStarted=not_started)
    if with_roster:
        if not has_registry:
            raise ValueError("Student registry is unavailable.")
        rows = conn.execute("""
            SELECT c.name, c.student_id, d.archive_id FROM classroom_students c
            LEFT JOIN a2_drafts d ON d.owner=CAST(c.id AS TEXT)
            ORDER BY c.student_id
        """)
        states = {entry["courseAlias"]: entry for entry in students}
        report["students"] = [
            dict(states.get(alias, {"courseAlias": None, "status": "not_started",
                                    "versions": 0, "lastSubmittedAt": None}),
                 name=name, studentId=student_id)
            for name, student_id, alias in rows
        ]
    return report


def archive(conn, destination):
    """Write only explicitly submitted versions to a fresh private local directory."""
    destination.mkdir(mode=0o700, exist_ok=False)
    output = destination / "a2-submissions.jsonl"
    n = 0
    try:
        with os.fdopen(os.open(output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600),
                       "w", encoding="utf-8") as stream:
            rows = conn.execute("""
                SELECT d.archive_id, s.version, s.submitted_at, s.text
                FROM a2_submissions s JOIN a2_drafts d ON s.owner=d.owner
                ORDER BY d.archive_id, s.version
            """)
            for alias, version, submitted_at, text in rows:
                item = {"assignment": "A2", "courseAlias": alias, "version": version,
                        "submittedAt": submitted_at, "text": text}
                print(json.dumps(item, ensure_ascii=False), file=stream)
                n += 1
            stream.flush()
            os.fsync(stream.fileno())
    except BaseException:
        output.unlink(missing_ok=True)
        destination.rmdir()
        raise
    return n


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", required=True, type=Path)
    modes = parser.add_subparsers(dest="command", required=True)
    report = modes.add_parser("report", help="print the A2 teaching summary")
    report.add_argument("--roster", action="store_true", help="include student numbers and names for authorized staff")
    export = modes.add_parser("archive", help="export all formally submitted versions to local JSONL")
    export.add_argument("new_directory", type=Path)
    args = parser.parse_args()
    try:
        conn = sqlite3.connect(args.db.resolve().as_uri() + "?mode=ro", uri=True)
        try:
            conn.execute("BEGIN")
            if args.command == "report":
                print(json.dumps(teacher_report(conn, args.roster), ensure_ascii=False, indent=2))
            else:
                n = archive(conn, args.new_directory)
                print(f"Exported {n} submitted versions to {args.new_directory}.")
        finally:
            conn.close()
    except (OSError, ValueError, sqlite3.Error) as exc:
        parser.exit(1, f"{parser.prog}: {exc}\n")


if __name__ == "__main__":
    main()
