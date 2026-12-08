"""WeChat identity and first-enrolment storage for one classroom.

A single Identity may be shared by HTTP request threads. Each request creates its
own SQLite connection. The trusted public origin is configured by the operator.
"""
import hashlib
import hmac
import ipaddress
import json
import os
import re
import secrets
import sqlite3
import time
import unicodedata
from contextlib import contextmanager
from http.cookies import CookieError, SimpleCookie
from pathlib import Path
from urllib.error import URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

BASE = "/api/classroom"
STATE_SECONDS = 600
SESSION_SECONDS = 8 * 3600
INVITE_SECONDS = 7 * 86400
PHONE = re.compile(r"(?:1[3-9][0-9]{9}|0(?:10|2[0-9]|[3-9][0-9]{2})[0-9]{7,8}|\+[1-9][0-9]{7,14})\Z")
STUDENT_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,39}\Z")
EMAIL = re.compile(r"[^@\s]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\Z")
SQL = """
CREATE TABLE IF NOT EXISTS classroom_students (
    id INTEGER PRIMARY KEY, student_id TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    email TEXT NOT NULL, phone TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS classroom_accounts (
    id INTEGER PRIMARY KEY, union_key TEXT UNIQUE, student_fk INTEGER REFERENCES classroom_students(id),
    failure_count INTEGER NOT NULL DEFAULT 0, failure_at INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS classroom_identities (
    app_id TEXT NOT NULL, open_key TEXT NOT NULL, account_id INTEGER NOT NULL REFERENCES classroom_accounts(id),
    PRIMARY KEY(app_id,open_key)
);
CREATE TABLE IF NOT EXISTS classroom_roster (
    student_id TEXT PRIMARY KEY, pass_digest TEXT NOT NULL, active INTEGER NOT NULL,
    account_id INTEGER NOT NULL UNIQUE REFERENCES classroom_accounts(id)
);
CREATE TABLE IF NOT EXISTS classroom_profile_exports (
    student_fk INTEGER PRIMARY KEY REFERENCES classroom_students(id)
);
CREATE TABLE IF NOT EXISTS classroom_applications (
    request_id TEXT PRIMARY KEY, account_id INTEGER NOT NULL UNIQUE REFERENCES classroom_accounts(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS classroom_invites (
    student_id TEXT PRIMARY KEY, token_key TEXT NOT NULL UNIQUE, purpose TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS classroom_logins (
    id INTEGER PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES classroom_accounts(id), at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS classroom_login_account ON classroom_logins(account_id,at);
CREATE TABLE IF NOT EXISTS classroom_sessions (
    token_key TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES classroom_accounts(id),
    csrf TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS classroom_oauth (
    state_key TEXT PRIMARY KEY, browser_key TEXT NOT NULL, provider TEXT NOT NULL, expires INTEGER NOT NULL
);
"""


class ApiError(Exception):
    """Safe to return as JSON. Details from remote providers never escape."""
    def __init__(self, status, code):
        super().__init__(code)
        self.status = status
        self.code = code


def _hash(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _text(data, key, limit, error):
    value = data.get(key) if isinstance(data, dict) else None
    if not isinstance(value, str):
        raise ApiError(422, error)
    value = value.strip()
    if not 0 < len(value) <= limit or any(unicodedata.category(c) in ("Cc", "Cs", "Cf") for c in value):
        raise ApiError(422, error)
    return value


def _student_number(value):
    if not isinstance(value, str) or not STUDENT_ID.fullmatch(value):
        raise ApiError(422, "invalid_student_id")
    return value


def _registration(data):
    name = _text(data, "name", 80, "invalid_name")
    student_id = _student_number(_text(data, "studentId", 40, "invalid_student_id"))
    email = _text(data, "email", 254, "invalid_email")
    if not EMAIL.fullmatch(email) or len(email.split("@")[0]) > 64:
        raise ApiError(422, "invalid_email")
    phone = re.sub(r"[ ()-]", "", _text(data, "phone", 40, "invalid_phone"))
    if not PHONE.fullmatch(phone):
        raise ApiError(422, "invalid_phone")
    return name, student_id, email, phone


def _loopback(addr):
    if isinstance(addr, tuple):
        addr = addr[0]
    # A peer is an actual socket IP. 'localhost' is only accepted for origin.
    try:
        return ipaddress.ip_address(addr).is_loopback
    except ValueError:
        return False


def _header(headers, name):
    return next((str(v) for k, v in headers.items() if k.lower() == name.lower()), "")


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _wechat_json(endpoint, arguments):
    try:
        url = endpoint + "?" + urlencode(arguments)
        with build_opener(_NoRedirect()).open(url, timeout=8) as reply:
            payload = json.loads(reply.read(65537))
    except (OSError, ValueError, URLError):
        raise ApiError(502, "provider_unavailable") from None
    if not isinstance(payload, dict) or payload.get("errcode"):
        raise ApiError(502, "provider_unavailable")
    return payload


class Identity:
    def __init__(self, db_path, origin, classroom_path="/companion/account.html", env=None):
        config = os.environ if env is None else env
        self.origin = origin.rstrip("/")
        parsed = urlsplit(self.origin)
        self.local = parsed.hostname == "localhost" or _loopback(parsed.hostname)
        if (parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.path or
                parsed.username or parsed.password or parsed.query or parsed.fragment or
                (not self.local and parsed.scheme != "https")):
            raise ValueError("Configure a single HTTPS public origin or a loopback origin.")
        if (not classroom_path.startswith("/") or classroom_path.startswith("//") or
                not re.fullmatch(r"/[A-Za-z0-9_./%~-]+", classroom_path)):
            raise ValueError("Invalid classroom return path.")
        self.classroom_path = classroom_path
        self.secure = parsed.scheme == "https"
        self.cookie_name = ("__Host-" if self.secure else "") + "fluxlab_session"
        self.state_cookie = ("__Host-" if self.secure else "") + "fluxlab_oauth"
        self.private_class = config.get("FLUXLAB_PRIVATE_CLASS") == "1"
        self.providers = {}
        for kind in ("web", "h5"):
            prefix = "FLUXLAB_WECHAT_" + kind.upper() + "_APP_"
            app_id, secret = config.get(prefix + "ID", ""), config.get(prefix + "SECRET", "")
            if bool(app_id) != bool(secret):
                raise ValueError("Both WeChat application credentials are required for " + kind)
            if app_id:
                self.providers[kind] = app_id, secret
        self.demo = config.get("FLUXLAB_DEV_LOGIN") == "1"
        if self.demo and (not self.local or self.providers):
            raise ValueError("Demo login requires an isolated loopback origin without WeChat credentials.")
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        fd = os.open(self.db_path, os.O_RDWR | os.O_CREAT, 0o600)
        os.close(fd)
        with self._db() as db:
            db.executescript(SQL)

    @contextmanager
    def _db(self, write=False):
        con = sqlite3.connect(self.db_path, timeout=8)
        con.row_factory = sqlite3.Row
        try:
            con.execute("PRAGMA foreign_keys=ON")
            if write:
                con.execute("BEGIN IMMEDIATE")
            yield con
            con.commit()
        except Exception:
            con.rollback()
            raise
        finally:
            con.close()

    def _cookie(self, key, value, seconds):
        return (f"{key}={value}; Path=/; HttpOnly; SameSite=Lax; Max-Age={seconds}"
                + ("; Secure" if self.secure else ""))

    def _read_cookie(self, headers, name):
        jar = SimpleCookie()
        try:
            jar.load(_header(headers, "Cookie"))
        except CookieError:
            return ""
        value = jar[name].value if name in jar else ""
        return value if re.fullmatch(r"[A-Za-z0-9_-]{20,100}", value) else ""

    def _session(self, db, headers):
        token = self._read_cookie(headers, self.cookie_name)
        return db.execute(
            "SELECT se.csrf, se.account_id, a.student_fk, s.student_id,s.name,s.email,s.phone "
            "FROM classroom_sessions se JOIN classroom_accounts a ON a.id=se.account_id "
            "LEFT JOIN classroom_students s ON s.id=a.student_fk WHERE se.token_key=? AND se.expires>?",
            (_hash(token), int(time.time()))).fetchone() if token else None

    def _authorise(self, db, headers, write):
        if write and _header(headers, "Origin") != self.origin:
            raise ApiError(403, "invalid_origin")
        row = self._session(db, headers)
        if row is None:
            raise ApiError(401, "login_required")
        csrf = _header(headers, "X-CSRF-Token")
        if write and not hmac.compare_digest(row["csrf"].encode(), csrf.encode()):
            raise ApiError(403, "invalid_csrf")
        return row

    def require_student(self, headers, write=False):
        with self._db() as db:
            row = self._authorise(db, headers, write)
            if row["student_fk"] is None:
                raise ApiError(403, "registration_required")
            if self.private_class and not db.execute(
                    "SELECT 1 FROM classroom_roster WHERE student_id=? AND active=1", (row["student_id"],)).fetchone():
                raise ApiError(403, "not_admitted")
            return row["student_fk"]

    def _kind(self, headers):
        return "h5" if "micromessenger" in _header(headers, "User-Agent").lower() else "web"

    def storage_scope(self, headers):
        return _hash("course-storage:" + self._read_cookie(headers,self.cookie_name))[:32]

    def _status(self, headers, peer):
        with self._db() as db:
            row = self._session(db, headers)
            pending = False
            if row and row["student_fk"] is None:
                account = (row["account_id"],)
                pending = db.execute("SELECT 1 FROM classroom_applications WHERE account_id=?", account).fetchone()
                if not db.execute("SELECT 1 FROM classroom_identities WHERE account_id=?", account).fetchone():
                    row = None
            if row and self.private_class and row["student_fk"] and not db.execute(
                    "SELECT 1 FROM classroom_roster WHERE student_id=? AND active=1",(row["student_id"],)).fetchone():
                row = None
        demo = self.demo and _loopback(peer)
        result = {"ready": demo or self._kind(headers) in self.providers, "demo": demo, "status": "guest", "studentLogin": True, "privateClass": self.private_class}
        if row:
            result.update(status="pending_approval" if pending else "needs_registration", csrf=row["csrf"])
            if row["student_fk"] is not None:
                if self.private_class:
                    result["storageScope"] = self.storage_scope(headers)
                result.update(status="registered", profile={
                    "studentId": row["student_id"], "name": row["name"], "email": row["email"], "phone": row["phone"]})
        return result

    def _begin(self, headers, peer):
        kind = "demo" if self.demo and _loopback(peer) else self._kind(headers)
        if kind != "demo" and kind not in self.providers:
            raise ApiError(503, "login_unavailable")
        state, browser, now = secrets.token_urlsafe(32), secrets.token_urlsafe(32), int(time.time())
        with self._db(write=True) as db:
            db.execute("DELETE FROM classroom_oauth WHERE expires<=?", (now,))
            db.execute("DELETE FROM classroom_sessions WHERE expires<=?", (now,))
            db.execute("INSERT INTO classroom_oauth VALUES (?,?,?,?)",
                       (_hash(state), _hash(browser), kind, now + STATE_SECONDS))
        if kind == "demo":
            target = BASE + "/dev-login?" + urlencode({"state": state})
        else:
            desktop = kind == "web"
            uri = "qrconnect" if desktop else "oauth2/authorize"
            target = "https://open.weixin.qq.com/connect/" + uri + "?" + urlencode({
                "appid": self.providers[kind][0], "redirect_uri": self.origin + BASE + "/callback",
                "response_type": "code", "scope": "snsapi_login" if desktop else "snsapi_base", "state": state
            }) + "#wechat_redirect"
        return 303, {"Location": target, "Set-Cookie": self._cookie(self.state_cookie, browser, STATE_SECONDS)}, None

    def _exchange(self, kind, code):
        app_id, secret = self.providers[kind]
        payload = _wechat_json("https://api.weixin.qq.com/sns/oauth2/access_token", {
            "appid": app_id, "secret": secret, "code": code, "grant_type": "authorization_code"})
        openid, unionid = payload.get("openid"), payload.get("unionid")
        if not isinstance(openid, str) or not 1 <= len(openid) <= 256:
            raise ApiError(502, "provider_unavailable")
        # Some web integrations return UnionID only in the authorised userinfo
        # response. The returned profile is discarded after checking the two IDs.
        scopes = {part.strip() for part in str(payload.get("scope", "")).split(",")}
        token = payload.get("access_token")
        if not unionid and kind == "web" and "snsapi_login" in scopes and isinstance(token, str) and token:
            try:
                info = _wechat_json("https://api.weixin.qq.com/sns/userinfo",
                                    {"access_token": token, "openid": openid})
            except ApiError:
                info = None  # The exchange already verified this app-scoped OpenID.
            if info is not None:
                if info.get("openid") != openid:
                    raise ApiError(502, "provider_unavailable")
                unionid = info.get("unionid")
        if unionid is not None and (not isinstance(unionid, str) or len(unionid) > 256):
            raise ApiError(502, "provider_unavailable")
        return app_id, openid, unionid

    def _account(self, db, app_id, openid, unionid):
        open_key = _hash(openid)
        union_key = _hash(unionid) if unionid else None
        existing = db.execute(
            "SELECT a.id,a.union_key,a.student_fk FROM classroom_identities i JOIN classroom_accounts a ON a.id=i.account_id "
            "WHERE i.app_id=? AND i.open_key=?", (app_id, open_key)).fetchone()
        union = db.execute("SELECT id,student_fk FROM classroom_accounts WHERE union_key=?", (union_key,)).fetchone() if union_key else None
        if existing:
            if union_key and existing["union_key"] not in (None, union_key):
                raise ApiError(409, "identity_conflict")
            if union and union["id"] != existing["id"]:
                # The provider may first supply a UnionID on a later login.
                # Merge only when preceding roster assignments are compatible.
                target = union["id"]
                current = existing["id"]
                enrolled = existing["student_fk"]
                if enrolled and union["student_fk"] not in (None, enrolled):
                    raise ApiError(409, "identity_conflict")
                if enrolled:
                    db.execute("UPDATE classroom_accounts SET student_fk=? WHERE id=?", (enrolled, target))
                db.execute("UPDATE classroom_identities SET account_id=? WHERE account_id=?", (target, current))
                db.execute("UPDATE classroom_logins SET account_id=? WHERE account_id=?", (target, current))
                db.execute("DELETE FROM classroom_sessions WHERE account_id=?", (current,))
                if enrolled or union["student_fk"]:
                    db.execute("DELETE FROM classroom_applications WHERE account_id IN (?,?)", (current, target))
                elif not db.execute("SELECT 1 FROM classroom_applications WHERE account_id=?", (target,)).fetchone():
                    db.execute("UPDATE classroom_applications SET account_id=? WHERE account_id=?", (target, current))
                db.execute("DELETE FROM classroom_accounts WHERE id=?", (current,))
                return target
            if union_key and not existing["union_key"]:
                db.execute("UPDATE classroom_accounts SET union_key=? WHERE id=?", (union_key, existing["id"]))
            return existing["id"]
        account = union["id"] if union else db.execute(
            "INSERT INTO classroom_accounts(union_key) VALUES (?)", (union_key,)).lastrowid
        db.execute("INSERT INTO classroom_identities VALUES(?,?,?)", (app_id, open_key, account))
        return account

    def _callback(self, query, headers, demo_route, peer):
        if demo_route and (not self.demo or not _loopback(peer)):
            raise ApiError(404, "not_found")
        state = query.get("state", [""])[0]
        browser = self._read_cookie(headers, self.state_cookie)
        if not browser or not re.fullmatch(r"[A-Za-z0-9_-]{32,100}", state):
            raise ApiError(400, "invalid_oauth_state")
        now, key = int(time.time()), _hash(state)
        with self._db(write=True) as db:
            row = db.execute("SELECT provider FROM classroom_oauth WHERE state_key=? AND browser_key=? AND expires>?",
                             (key, _hash(browser), now)).fetchone()
            if row is None or (row["provider"] == "demo") != demo_route:
                raise ApiError(400, "invalid_oauth_state")
            db.execute("DELETE FROM classroom_oauth WHERE state_key=?", (key,))
        if demo_route:
            identity = ("local-demo", "demo-classroom-user", None)
        else:
            code = query.get("code", [""])[0]
            if not code or len(code) > 512:
                raise ApiError(400, "wechat_authorization_incomplete")
            identity = self._exchange(row["provider"], code)
        token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        with self._db(write=True) as db:
            account = self._account(db, *identity)
            self._issue_session(db,headers,account,token,csrf,now)
        return 303, {"Location": self.classroom_path, "Set-Cookie": self._cookie(self.cookie_name, token, SESSION_SECONDS)}, None

    def _issue_session(self, db, headers, account, token, csrf, now):
        old = self._read_cookie(headers, self.cookie_name)
        if old:
            db.execute("DELETE FROM classroom_sessions WHERE token_key=?", (_hash(old),))
        db.execute("INSERT INTO classroom_sessions VALUES(?,?,?,?)", (_hash(token), account, csrf, now + SESSION_SECONDS))
        db.execute("INSERT INTO classroom_logins(account_id,at) VALUES(?,?)", (account, now))

    def roster(self, number, enable):
        number = _student_number(number)
        key = secrets.token_urlsafe(24)
        with self._db(write=True) as db:
            row = db.execute("SELECT account_id FROM classroom_roster WHERE student_id=?", (number,)).fetchone()
            if not row and not enable:
                raise ValueError("Unknown roster entry.")
            account = row[0] if row else db.execute("INSERT INTO classroom_accounts DEFAULT VALUES").lastrowid
            db.execute("INSERT OR REPLACE INTO classroom_roster VALUES(?,?,?,?)",
                       (number, _hash(key), int(enable), account))
            db.execute("""DELETE FROM classroom_sessions WHERE account_id=? OR account_id IN
                          (SELECT a.id FROM classroom_accounts a JOIN classroom_students s ON s.id=a.student_fk
                           WHERE s.student_id=?)""",(account,number))
            db.execute("DELETE FROM classroom_invites WHERE student_id=?", (number,))
        return key if enable else "Revoked"

    def _number_login(self, headers, data):
        if _header(headers, "Origin") != self.origin:
            raise ApiError(403, "invalid_origin")
        number = _student_number(_text(data,"studentId",40,"invalid_login"))
        key = _text(data,"accessCode",128,"invalid_login")
        token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        with self._db(write=True) as db:
            row = db.execute("""SELECT r.account_id,r.pass_digest,s.id FROM classroom_roster r
                                JOIN classroom_students s ON s.student_id=r.student_id
                                WHERE r.student_id=? AND r.active=1""", (number,)).fetchone()
            if not hmac.compare_digest(_hash(key), row[1] if row else "0"*64) or not row:
                raise ApiError(401, "invalid_login")
            db.execute("UPDATE classroom_accounts SET student_fk=? WHERE id=?", (row[2], row[0]))
            self._issue_session(db,headers,row[0],token,csrf,int(time.time()))
        return 200, {"Set-Cookie":self._cookie(self.cookie_name,token,SESSION_SECONDS)}, {"signedIn":True}

    def _invite(self, student_id, purpose, ttl):
        student_id = _student_number(student_id)
        if not isinstance(ttl, int) or not 0 < ttl <= INVITE_SECONDS:
            raise ValueError("Invite lifetime must be between one second and seven days.")
        code = secrets.token_urlsafe(24)
        with self._db(write=True) as db:
            exists = db.execute("SELECT 1 FROM classroom_students WHERE student_id=?", (student_id,)).fetchone()
            if bool(exists) != (purpose == "link"):
                raise ValueError("Use enrolment only for new students and linking only for verified existing students.")
            db.execute("INSERT OR REPLACE INTO classroom_invites VALUES(?,?,?,?)",
                       (student_id, _hash(code), purpose, int(time.time()) + ttl))
        return code

    def invite(self, student_id, ttl=INVITE_SECONDS):
        return self._invite(student_id, "enrol", ttl)

    def link_code(self, student_id, ttl=1800):
        """Issue only after staff have verified the student's existing identity."""
        return self._invite(student_id, "link", ttl)

    def _enrol_or_link(self, headers, data, purpose):
        with self._db(write=True) as db:
            row = self._authorise(db, headers, True)
            if row["student_fk"] is not None:
                raise ApiError(409, "already_registered")
            account = row["account_id"]
            if not db.execute("SELECT 1 FROM classroom_identities WHERE account_id=?", (account,)).fetchone():
                raise ApiError(403, "wechat_required")
            if purpose == "link":
                number = _student_number(_text(data, "studentId", 40, "invalid_student_id"))
            else:
                name, number, email, phone = _registration(data)
                if "inviteCode" not in data:
                    previous = db.execute("SELECT student_id,name,email,phone FROM classroom_applications WHERE account_id=?",
                                          (account,)).fetchone()
                    details = (number, name, email, phone)
                    if previous and tuple(previous) != details:
                        raise ApiError(409, "pending_approval")
                    if not previous:
                        db.execute("""INSERT INTO classroom_applications(request_id,account_id,student_id,name,email,phone,created_at)
                                      VALUES(?,?,?,?,?,?,?)""", (secrets.token_urlsafe(16), account, *details, int(time.time())))
                    return
            code = _text(data, "inviteCode", 128, "invalid_invite")
            if self.private_class and not db.execute(
                    "SELECT 1 FROM classroom_roster WHERE student_id=? AND active=1",(number,)).fetchone():
                raise ApiError(403,"not_admitted")
            now, account = int(time.time()), row["account_id"]
            failures = db.execute("SELECT failure_count,failure_at FROM classroom_accounts WHERE id=?", (account,)).fetchone()
            recent = failures["failure_at"] > now - 900
            if recent and failures["failure_count"] >= 10:
                raise ApiError(429, "too_many_attempts")
            invite = db.execute("SELECT 1 FROM classroom_invites WHERE student_id=? AND purpose=? AND expires>? AND token_key=?",
                                (number, purpose, now, _hash(code))).fetchone()
            if not invite:
                count = failures["failure_count"] + 1 if recent else 1
                db.execute("UPDATE classroom_accounts SET failure_count=?,failure_at=? WHERE id=?", (count, now, account))
            else:
                if purpose == "link":
                    student = db.execute("SELECT id FROM classroom_students WHERE student_id=?", (number,)).fetchone()
                    if student is None:
                        raise ApiError(409, "invalid_invite")
                    student = student["id"]
                else:
                    student = db.execute(
                        "INSERT INTO classroom_students(student_id,name,email,phone,created_at) VALUES(?,?,?,?,?)",
                        (number, name, email, phone, now)).lastrowid
                db.execute("UPDATE classroom_accounts SET student_fk=?, failure_count=0,failure_at=0 WHERE id=?", (student, account))
                db.execute("DELETE FROM classroom_invites WHERE student_id=?", (number,))
                db.execute("DELETE FROM classroom_applications WHERE account_id=?", (account,))
        # Raise after committing the failure counter.
        if not invite:
            raise ApiError(422, "invalid_invite")

    def pending_report(self):
        with self._db() as db:
            return [dict(row) for row in db.execute(
                """SELECT request_id AS requestId,student_id AS studentId,name,email,phone,created_at AS submittedAt
                   FROM classroom_applications ORDER BY created_at,request_id""")]

    def review(self, request_id, approve):
        with self._db(write=True) as db:
            item = db.execute("SELECT * FROM classroom_applications WHERE request_id=?", (request_id,)).fetchone()
            if not item:
                raise ValueError("This registration has already been reviewed or does not exist.")
            if approve:
                number = item["student_id"]
                if db.execute("SELECT 1 FROM classroom_students WHERE student_id=?", (number,)).fetchone():
                    raise ValueError("Student number already bound. Verify identity and use the existing-account link flow.")
                roster = db.execute("SELECT active FROM classroom_roster WHERE student_id=?", (number,)).fetchone()
                if roster and not roster["active"]:
                    raise ValueError("Access was revoked. Readmit the student before approving.")
                if not roster:
                    login_id = db.execute("INSERT INTO classroom_accounts DEFAULT VALUES").lastrowid
                    db.execute("INSERT INTO classroom_roster VALUES(?,?,1,?)",
                               (number, _hash(secrets.token_urlsafe(32)), login_id))
                student = db.execute("""INSERT INTO classroom_students(student_id,name,email,phone,created_at)
                                       VALUES(?,?,?,?,?)""", (number, item["name"], item["email"], item["phone"],
                                                              int(time.time()))).lastrowid
                db.execute("INSERT INTO classroom_profile_exports(student_fk) VALUES(?)", (student,))
                db.execute("UPDATE classroom_accounts SET student_fk=? WHERE id=?", (student, item["account_id"]))
                db.execute("DELETE FROM classroom_invites WHERE student_id=?", (number,))
            db.execute("DELETE FROM classroom_applications WHERE request_id=?", (request_id,))

    def login_report(self):
        with self._db() as db:
            rows = db.execute("SELECT s.student_id AS studentId,s.name AS name,COUNT(l.id) AS loginCount,"
                              "MAX(l.at) AS lastLoginAt FROM classroom_students s "
                              "LEFT JOIN classroom_accounts a ON s.id=a.student_fk "
                              "LEFT JOIN classroom_logins l ON a.id=l.account_id "
                              "GROUP BY s.id ORDER BY s.student_id").fetchall()
        return [dict(r) for r in rows]

    def handle(self, method, path, headers, data=None, peer=""):
        parsed = urlsplit(path)
        route = parsed.path
        if route not in {BASE + "/" + k for k in ("session", "student-login", "login", "dev-login", "callback", "register", "link", "logout")}:
            return None
        if method == "POST" and route == BASE + "/student-login":
            return self._number_login(headers,data)
        if method == "GET" and route == BASE + "/session":
            return 200, {}, self._status(headers, peer)
        if method == "GET" and route == BASE + "/login":
            return self._begin(headers, peer)
        if method == "GET" and route in (BASE + "/dev-login", BASE + "/callback"):
            return self._callback(parse_qs(parsed.query), headers, route.endswith("/dev-login"), peer)
        if method == "POST" and route in (BASE + "/register", BASE + "/link"):
            self._enrol_or_link(headers, data, "link" if route.endswith("/link") else "enrol")
            return 200, {}, self._status(headers, peer)
        if method == "POST" and route == BASE + "/logout":
            with self._db(write=True) as db:
                self._authorise(db, headers, True)
                db.execute("DELETE FROM classroom_sessions WHERE token_key=?",
                           (_hash(self._read_cookie(headers, self.cookie_name)),))
            return 200, {"Set-Cookie": self._cookie(self.cookie_name, "", 0)}, {"status": "guest"}
        raise ApiError(405, "method_not_allowed")
