"""End-to-end classroom pilot over real loopback HTTP, using a disposable demo roster."""
import http.client
from http.cookies import SimpleCookie
from http.server import ThreadingHTTPServer
import json
import os
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest

from server import classroom as app
from server import classroom_learning as learning


class ClassroomHTTPTest(unittest.TestCase):
    def setUp(self):
        files = TemporaryDirectory()
        self.addCleanup(files.cleanup)
        self.private = Path(files.name)
        db = self.private / "demo.sqlite3"
        server = ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("FLUXLAB_TEST_PORT", 0))),
                                     app.CourseHTTP)
        self.addCleanup(server.server_close)
        self.host, self.port = server.server_address
        self.origin = f"http://{self.host}:{self.port}"
        self.ident = app.Identity(db, self.origin, app.ACCOUNT, env={"FLUXLAB_DEV_LOGIN": "1", "FLUXLAB_PRIVATE_CLASS": "1"})
        with app.connection(db) as conn:
            learning.init_db(conn)
        self.db = db
        def handler(*args, **kwargs):
            return app.CourseHTTP(*args, identity=self.ident, db=db, origin=self.origin,
                                  web_root=app.PROJECT, **kwargs)
        server.RequestHandlerClass = handler
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(server.shutdown)
        self.cookies = SimpleCookie()
        self.csrf = ""

    def request(self, method, url, payload=None):
        client = http.client.HTTPConnection(self.host, self.port, timeout=5)
        headers = {"Cookie": "; ".join(f"{k}={v.value}" for k, v in self.cookies.items())}
        body = None
        if payload is not None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers.update({"Origin": self.origin, "Content-Type": "application/json",
                            "X-CSRF-Token": self.csrf})
        try:
            client.request(method, url, body=body, headers=headers)
            res = client.getresponse()
            for header, value in res.getheaders():
                if header.lower() == "set-cookie":
                    self.cookies.load(value)
            text = res.read().decode("utf-8")
            data = json.loads(text) if text and res.headers.get_content_type() == "application/json" else text
            return res.status, res.headers, data
        finally:
            client.close()

    def api(self, method, path, payload=None, expect=200):
        code, headers, body = self.request(method, "/api/classroom/" + path, payload)
        self.assertEqual(code, expect, (method, path, body))
        self.assertIn("no-store", headers["Cache-Control"])
        return body

    def local_login(self):
        code, headers, _ = self.request("GET", "/api/classroom/login")
        self.assertEqual(code, 303)
        callback = headers["Location"]
        self.assertTrue(callback.startswith("/api/classroom/dev-login?"))
        code, headers, _ = self.request("GET", callback)
        self.assertEqual(code, 303)
        self.assertEqual(headers["Location"], "/companion/account.html")
        session = self.api("GET", "session")
        self.csrf = session["csrf"]
        return session

    def test_student_registers_once_and_retrieves_submission_on_another_device(self):
        self.assertEqual(self.api("GET", "session")["status"], "guest")
        self.api("GET", "a2", expect=401)
        first = self.local_login()
        self.assertEqual(first["status"], "needs_registration")
        self.api("GET", "a2", expect=403)
        profile = {"studentId": "HTTP-QA-271", "name": "课堂测试姓名", "phone": "+12025550174",
                   "email": "fluxlab-e2e-271@example.invalid"}
        form = profile
        for field in profile:
            with self.subTest(missing=field):
                incomplete = form.copy()
                del incomplete[field]
                self.api("POST", "register", incomplete, 422)
                self.assertEqual(self.api("GET", "session")["status"], "needs_registration")
        invalid = dict(form, email="missing-domain")
        self.api("POST", "register", invalid, 422)
        self.api("POST", "register", dict(form, phone="not-a-phone"), 422)
        session = self.api("POST", "register", form)
        self.assertEqual(session["status"], "pending_approval")
        self.api("POST", "register", form)
        self.assertEqual(len(self.ident.pending_report()), 1)
        self.api("GET", "a2", expect=403)
        self.api("GET", "progress", expect=403)
        self.ident.review(self.ident.pending_report()[0]["requestId"], approve=True)
        session = self.api("GET", "session")
        self.assertEqual((session["status"], session["profile"]), ("registered", profile))
        self.csrf = session["csrf"]
        self.assertEqual(self.api("GET", "a2")["draft"]["revision"], 0)
        draft = {"revision": 0, "text": "A2 observation — more allocation lowers output."}
        saved = self.api("PUT", "a2/draft", draft)
        self.assertEqual(saved["draft"]["revision"], 1)
        submit = dict(saved["draft"], submissionId="670a02b1-6e0a-42db-b2fa-365e1e735a70")
        receipt = self.api("POST", "a2/submit", submit)
        self.assertEqual(receipt["receipt"]["version"], 1)
        self.assertEqual(self.api("POST", "a2/submit", submit), receipt)
        self.assertEqual(self.api("POST", "logout", {})["status"], "guest")
        self.cookies = SimpleCookie()
        self.csrf = ""
        session = self.local_login()
        self.assertEqual((session["status"], session["profile"]), ("registered", profile))
        self.assertEqual(self.api("GET", "a2"), receipt)
        self.assertEqual(self.ident.login_report()[0]["loginCount"], 2)
        for assignment in ['a1', 'a3', 'a4', 'a5']:
            with self.subTest(assignment=assignment):
                new_work = dict(text=assignment+" work", revision=0, submissionId=submit["submissionId"])
                self.assertEqual(self.api("GET", assignment)["draft"]["revision"], 0)
                item = self.api("POST", assignment+"/submit", new_work)
                self.assertEqual(item["receipt"]["version"], 1)
                self.assertEqual(self.api("POST", assignment+"/submit", new_work), item)
        self.api("POST", "a6/submit", new_work, 404)
        with app.connection(self.db) as conn:
            from unittest.mock import Mock
            target = Mock(repo="instructor/private")
            app.github_archive.sync(conn, target)
            exported = {path: item for (path, item), _ in target.put_once.call_args_list}
            self.assertEqual(len(exported), 6)
            folder = next(path for path in exported if path.endswith("/profile.json")).rsplit("/",1)[0]
            alias = folder.split("/")[-1]
            self.assertEqual(exported[folder+"/profile.json"], dict(profile, courseAlias=alias))
            for assignment in learning.ASSIGNMENTS:
                item = exported[folder+"/"+assignment+"/v1.json"]
                self.assertEqual((item["courseAlias"],item["assignment"]), (alias,assignment))
            app.github_archive.sync(conn, target)
            self.assertEqual(target.put_once.call_count, 6)


        self.api("POST", "logout", {})
        self.api("GET", "a2", expect=401)
        code, _, public_page = self.request("GET", "/companion/account.html")
        self.assertEqual(code, 200)
        guest_targets = re.findall(r'<a href="([^"]+)"[^>]*data-copy="guest"', public_page)
        self.assertTrue(guest_targets)
        self.assertEqual(set(guest_targets), {
            "https://xielab2017.github.io/Metabolic_Engineering_2027_Spring/Study%20Tool_Web/index.html"})
        code, headers, _ = self.request("GET", "/companion/week1.html")
        self.assertEqual((code, headers["Location"]), (303, "/companion/account.html"))
        with app.connection(self.db) as conn:
            summary = learning.teacher_report(conn)
            target = self.private / "archive"
            self.assertEqual(learning.archive(conn, target), 1)
        archive = (target / "a2-submissions.jsonl").read_text(encoding="utf-8")
        public = (public_page, json.dumps(summary, ensure_ascii=False), archive)
        for value in form.values():
            for text in public:
                self.assertNotIn(value, text)
        self.assertEqual(json.loads(archive)["text"], draft["text"])


if __name__ == "__main__":
    unittest.main()
