"""Offline regression checks for first enrolment and provider/session boundaries."""
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from server.classroom_identity import ApiError, BASE, Identity, _registration


class IdentityTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.db = Path(self.temp.name, "course.sqlite")
        self.origin = "https://class.example.test"
        config = {"FLUXLAB_WECHAT_WEB_APP_ID": "web-app", "FLUXLAB_WECHAT_WEB_APP_SECRET": "secret-web",
                  "FLUXLAB_WECHAT_H5_APP_ID": "h5-app", "FLUXLAB_WECHAT_H5_APP_SECRET": "secret-h5"}
        self.auth = Identity(self.db, self.origin, "/companion/account.html", config)

    def call(self, method, route, h=None, data=None):
        return self.auth.handle(method, route, h or {}, data, peer="127.0.0.1")

    def error(self, code, func, *args):
        with self.assertRaises(ApiError) as failure:
            func(*args)
        self.assertEqual(code, failure.exception.code)

    @staticmethod
    def cookie(headers):
        return headers["Set-Cookie"].split(";", 1)[0]

    def begin(self, agent):
        _, h, _ = self.call("GET", BASE + "/login", {"User-Agent": agent})
        params = parse_qs(urlsplit(h["Location"]).query)
        self.assertEqual(self.origin + BASE + "/callback", params["redirect_uri"][0])
        self.assertNotIn("secret", h["Location"])
        self.assertTrue(h["Set-Cookie"].startswith("__Host-"))
        self.assertTrue({"secure", "httponly", "samesite=lax"}.issubset(
            set(x.strip().lower() for x in h["Set-Cookie"].split(";"))))
        return params, self.cookie(h)

    def signin(self, identity, agent="browser"):
        params, cookie = self.begin(agent)
        path = BASE + "/callback?code=fake&state=" + params["state"][0]
        self.error("invalid_oauth_state", self.call, "GET", path, {"Cookie": "irrelevant=123"})
        with patch.object(self.auth, "_exchange", return_value=identity):
            _, h, _ = self.call("GET", path, {"Cookie": cookie})
        self.assertEqual("/companion/account.html", h["Location"])
        self.error("invalid_oauth_state", self.call, "GET", path, {"Cookie": cookie})
        headers = {"Cookie": self.cookie(h), "Origin": self.origin}
        status = self.call("GET", BASE + "/session", headers)[2]
        headers["X-CSRF-Token"] = status["csrf"]
        return headers, status

    def form(self, invite, number="S01"):
        return {"name": "陈同学", "studentId": number, "email": "student@example.test",
                "phone": "+86 139 0000 1234", "inviteCode": invite}

    def test_guest_readiness_and_two_provider_scopes(self):
        self.assertEqual("guest", self.call("GET", BASE+"/session")[2]["status"])
        self.assertTrue(self.call("GET", BASE+"/session")[2]["ready"])
        self.assertEqual("snsapi_login", self.begin("browser")[0]["scope"][0])
        self.assertEqual("snsapi_base", self.begin("MicroMessenger")[0]["scope"][0])
        self.error("not_found", self.call, "GET", BASE+"/dev-login")
        self.error("login_required", self.auth.require_student, {})

    def test_enrol_repeated_login_logout(self):
        headers, status = self.signin(("web-app", "o1", "u1"))
        self.assertEqual("needs_registration", status["status"])
        self.error("registration_required", self.auth.require_student, headers)
        form = self.form(self.auth.invite("S01"))
        route = BASE+"/register"
        self.error("invalid_origin", self.call, "POST", route, dict(headers, Origin="https://elsewhere.test"), form)
        self.error("invalid_csrf", self.call, "POST", route, {"Cookie": headers["Cookie"], "Origin": self.origin}, form)
        self.error("invalid_invite", self.call, "POST", route, headers, dict(form, studentId="S02"))
        for field, value, code in [("name", " ", "invalid_name"), ("studentId", "!", "invalid_student_id"),
                                   ("email", "hello@", "invalid_email"), ("phone", "123", "invalid_phone")]:
            self.error(code, self.call, "POST", route, headers, dict(form, **{field: value}))
        _, _, status = self.call("POST", route, headers, form)
        self.assertEqual("registered", status["status"])
        self.assertEqual("+8613900001234", status["profile"]["phone"])
        student = self.auth.require_student(headers, write=True)
        self.error("already_registered", self.call, "POST", route, headers, form)
        self.call("POST", BASE+"/logout", headers)
        self.assertEqual("guest", self.call("GET", BASE+"/session", headers)[2]["status"])
        self.error("login_required", self.auth.require_student, headers)
        cross, status = self.signin(("h5-app", "distinct-app-scoped-id", "u1"), "MicroMessenger")
        self.assertEqual(student, self.auth.require_student(cross))
        self.assertEqual("registered", status["status"])
        self.assertEqual(2, self.auth.login_report()[0]["loginCount"])

    def test_no_merge_by_student_info_and_later_union(self):
        h1, _ = self.signin(("web-app", "o1", "u1"))
        already_used = self.auth.invite("S01")
        self.error("invalid_invite", self.call, "POST", BASE+"/link", h1, {"studentId": "S01", "inviteCode": already_used})
        self.call("POST", BASE+"/register", h1, self.form(already_used))
        h2, _ = self.signin(("h5-app", "o2", None), "MicroMessenger")
        self.error("invalid_invite", self.call, "POST", BASE+"/register", h2, self.form(already_used))
        recovery = self.auth.link_code("S01")
        self.error("invalid_invite", self.call, "POST", BASE+"/register", h2, self.form(recovery))
        self.call("POST", BASE+"/link", h2, {"studentId": "S01", "inviteCode": recovery})
        self.assertEqual("陈同学", self.call("GET", BASE+"/session", h2)[2]["profile"]["name"])
        h3, status = self.signin(("h5-app", "o2", "u1"), "MicroMessenger")
        self.assertEqual("registered", status["status"])
        self.assertEqual(self.auth.require_student(h1), self.auth.require_student(h3))
        self.assertEqual(3, self.auth.login_report()[0]["loginCount"])

    def test_demo_guard_callback_expiry_and_retry_limit(self):
        self.auth = Identity(self.db, "http://127.0.0.1:8765", env={"FLUXLAB_DEV_LOGIN":"1"})
        self.assertFalse(self.auth.handle("GET", BASE+"/session", {}, peer="10.0.0.1")[2]["ready"])
        self.error("not_found", self.auth.handle, "GET", BASE+"/dev-login", {}, None, "10.0.0.1")
        _, h, _ = self.call("GET", BASE+"/login")
        with patch("server.classroom_identity.time.time", return_value=10_000_000_000):
            self.error("invalid_oauth_state", self.call, "GET", h["Location"], {"Cookie": self.cookie(h)})
        _, h, _ = self.call("GET", h["Location"], {"Cookie": self.cookie(h)})
        headers = {"Cookie": self.cookie(h), "Origin":"http://127.0.0.1:8765"}
        headers["X-CSRF-Token"] = self.call("GET", BASE+"/session", headers)[2]["csrf"]
        for _ in range(10):
            self.error("invalid_invite", self.call, "POST", BASE+"/register", headers, self.form("invalid"))
        self.error("too_many_attempts", self.call, "POST", BASE+"/register", headers, self.form(self.auth.invite("S01")))
        with self.assertRaises(ValueError):
            Identity(self.db, self.origin, env={"FLUXLAB_DEV_LOGIN":"1"})

    def test_pending_applicants_cannot_claim_another_students_work(self):
        legitimate, _ = self.signin(("web-app", "legitimate", None))
        second, _ = self.signin(("web-app", "other", None))
        form = self.form("unused")
        del form["inviteCode"]
        self.call("POST", BASE+"/register", legitimate, form)
        self.call("POST", BASE+"/register", second, dict(form, email="other@example.invalid"))
        self.assertEqual(len(self.auth.pending_report()), 2)
        applicants = {row["email"]: row["requestId"] for row in self.auth.pending_report()}
        self.auth.review(applicants[form["email"]], approve=True)
        self.assertIsNotNone(self.auth.require_student(legitimate))
        with self.assertRaises(ValueError):
            self.auth.review(applicants["other@example.invalid"], approve=True)
        self.error("registration_required", self.auth.require_student, second)
        self.auth.review(applicants["other@example.invalid"], approve=False)
        self.assertEqual(self.auth._status(second, "127.0.0.1")["status"], "needs_registration")

    def test_concurrent_code_only_used_once(self):
        clients = [self.signin(("web-app", oid, None))[0] for oid in ("o1", "o2")]
        form = self.form(self.auth.invite("S01"))
        def attempt(headers):
            try:
                return self.call("POST", BASE+"/register", headers, form)[2]["status"]
            except ApiError as exc:
                return exc.code
        with ThreadPoolExecutor(2) as workers:
            self.assertCountEqual(["registered", "invalid_invite"], list(workers.map(attempt, clients)))

    def test_contact_phone_formats(self):
        for number, expected in [("0755-88888888", "075588888888"), ("010-88888888", "01088888888"),
                                 ("+1 (202) 555-1234", "+12025551234"), ("13800000000", "13800000000")]:
            self.assertEqual(expected, _registration(dict(self.form("unused"), phone=number))[3])

    def test_web_optional_profile_resolution_validates_claimed_open_id(self):
        exchange = {"openid":"o", "access_token":"token", "scope":"snsapi_login"}
        with patch("server.classroom_identity._wechat_json", side_effect=[exchange, {"unionid":"u","openid":"o"}]):
            self.assertEqual(("web-app","o","u"),self.auth._exchange("web","code"))
        with patch("server.classroom_identity._wechat_json", side_effect=[exchange, {"unionid":"u","openid":"different"}]):
            self.error("provider_unavailable", self.auth._exchange, "web","code")
        with patch("server.classroom_identity._wechat_json", side_effect=[exchange, ApiError(502, "provider_unavailable")]):
            self.assertEqual(("web-app","o",None),self.auth._exchange("web","code"))
        with patch("server.classroom_identity._wechat_json", return_value=dict(exchange,scope="snsapi_base")) as api:
            self.assertEqual(("h5-app","o",None),self.auth._exchange("h5","code"))
            self.assertEqual(1, api.call_count)

    def test_credential_exchange_receives_server_configuration(self):
        response = {"access_token":"hidden", "openid":"confirmed", "unionid":"unified"}
        with patch("server.classroom_identity._wechat_json", return_value=response) as api:
            self.assertEqual(("web-app", "confirmed", "unified"), self.auth._exchange("web", "auth-code"))
        self.assertEqual("secret-web", api.call_args.args[1]["secret"])
        self.assertEqual("https://api.weixin.qq.com/sns/oauth2/access_token", api.call_args.args[0])

if __name__ == "__main__":
    unittest.main()
