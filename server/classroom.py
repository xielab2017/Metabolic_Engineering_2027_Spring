"""Same-origin FluxLab classroom pilot. Run from project root with python3 -m server.classroom."""
import argparse
import contextlib
import json
import mimetypes
import os
import shutil
import sqlite3
import sys
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from . import classroom_learning as learning
from . import classroom_progress as progress
from . import github_archive
from .classroom_identity import ApiError, Identity

PROJECT = Path(__file__).resolve().parents[1]
SITE_DIR = 'Study Tool_Web'
PUBLIC_FOLDERS = {'assets', 'css', 'data', 'js', 'materials', 'vendor'}
PUBLIC_FILES = {'index.html', 'account.html', 'lab.html', 'figure.html', 'experiment.html',
                'example.html', 'sources.html', 'build-info.json', 'tutor-runtime.json'}
PUBLIC_FILES.update(f'week{n}.html' for n in range(1, 9))
ACCOUNT = '/companion/account.html'
API = '/api/classroom'
MAX_BODY = 128 * 1024


def origin_for(value):
    parts = urlsplit(value)
    if not parts.hostname or parts.username or parts.password or parts.path not in ('', '/') or parts.query or parts.fragment:
        raise ValueError('Use a standalone origin without a path, credentials or query.')
    loopback = parts.hostname in ('localhost', '127.0.0.1', '::1')
    if parts.scheme != 'https' and not (loopback and parts.scheme == 'http'):
        raise ValueError('Public classroom origins require HTTPS.')
    return f'{parts.scheme}://{parts.netloc}'


def private_database(directory, demo):
    root = directory.expanduser().resolve()
    if root == PROJECT or PROJECT in root.parents:
        raise ValueError('Choose a private data directory outside the course workspace.')
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    if root.stat().st_uid != os.getuid() or root.stat().st_mode & 0o077:
        raise ValueError('Use an owner-only classroom data directory (mode 0700).')
    db = root / ('classroom-demo.sqlite3' if demo else 'classroom.sqlite3')
    fd = os.open(db, os.O_CREAT | os.O_NOFOLLOW | os.O_RDWR, 0o600)
    os.close(fd)
    return db


@contextlib.contextmanager
def connection(db):
    with contextlib.closing(sqlite3.connect(db, isolation_level=None, timeout=8)) as conn:
        conn.execute('PRAGMA foreign_keys = ON')
        yield conn


class CourseHTTP(BaseHTTPRequestHandler):
    server_version = 'FluxLab'
    sys_version = ''

    def __init__(self, *args, identity, db, origin, web_root, **kwargs):
        self.identity = identity
        self.db = db
        self.origin = origin
        self.authority = urlsplit(origin).netloc.lower()
        self.web_root = web_root
        super().__init__(*args, **kwargs)

    def log_message(self, fmt, *args):
        # OAuth callback URLs and request bodies never belong in an access log.
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(20)

    def reply(self, status, headers=None, result=None):
        raw = b'' if result is None else json.dumps(result, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        for k, v in (headers or {}).items():
            if isinstance(v, (tuple, list)):
                for item in v:
                    self.send_header(k, item)
            else:
                self.send_header(k, v)
        self.send_header('Cache-Control', 'private, no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        if self.command != 'HEAD' and raw:
            self.wfile.write(raw)

    def payload(self):
        if self.headers.get_content_type() != 'application/json':
            raise ApiError(415, 'json_required')
        size = self.headers.get('Content-Length', '')
        if not size.isdecimal() or len(size) > 7 or int(size) > MAX_BODY:
            raise ApiError(413, 'invalid_size')
        try:
            value = json.loads(self.rfile.read(int(size)).decode('utf-8'))
        except (ValueError, RecursionError):
            raise ApiError(400, 'invalid_json')
        if not isinstance(value, dict):
            raise ApiError(400, 'invalid_json')
        return value

    def api(self, path):
        writing = self.command in ('PUT', 'POST')
        if writing and self.headers.get('Origin') != self.origin:
            raise ApiError(403, 'invalid_origin')
        payload = self.payload() if writing else None
        auth = self.identity.handle(self.command, self.path, self.headers, payload, peer=self.client_address[0])
        if auth is not None:
            return self.reply(*auth)
        parts = path[len(API)+1:].split('/')
        assignment = parts[0].upper()
        uid = self.identity.require_student(self.headers, write=writing)
        with connection(self.db) as conn:
            if parts == ['progress'] and self.command in ('GET', 'POST'):
                result = progress.record(conn, uid, payload) if writing else progress.summary(conn, uid)
            elif assignment in learning.ASSIGNMENTS:
                if self.command == 'GET' and len(parts) == 1:
                    result = learning.get_work(conn, uid, assignment)
                elif self.command == 'PUT' and parts[1:] == ['draft']:
                    result = learning.save_draft(conn, uid, payload, assignment)
                elif self.command == 'POST' and parts[1:] == ['submit']:
                    result = learning.submit_work(conn, uid, payload, assignment)
                else:
                    raise ApiError(404, 'not_found')
                archive = getattr(self.server, 'archive_target', None)
                result['archiveStatus'] = 'unconfigured' if archive is None else 'ready'
                if archive and result['receipt']:
                    alias = conn.execute("SELECT alias FROM course_aliases WHERE owner=?", (str(uid),)).fetchone()[0]
                    path = f"spring2027/{alias}/{assignment}/v{result['receipt']['version']}.json"
                    synced = conn.execute('SELECT 1 FROM github_archives WHERE repo=? AND path=?',
                                          (archive.repo,path)).fetchone()
                    result['archiveStatus'] = 'archived' if synced else 'pending'
            else:
                raise ApiError(404, 'not_found')
        return self.reply(200, result=result)

    def static(self, route):
        if self.command not in ('GET', 'HEAD'):
            raise ApiError(405, 'method_not_allowed')
        if route == '/':
            return self.reply(302, {'Location': '/companion/index.html'})
        path = unquote(route)
        if '\x00' in path or '\\' in path or any(part.startswith('.') for part in path.split('/')):
            raise ApiError(404, 'not_found')
        if path.endswith('/'):
            path += 'index.html'
        components = path.strip('/').split('/')
        if len(components) < 2 or any(not item for item in components):
            raise ApiError(404, 'not_found')
        mount, *tail = components
        if mount == 'companion' and (tail[0] in PUBLIC_FOLDERS or
                                     (len(tail) == 1 and tail[0] in PUBLIC_FILES)):
            root = (self.web_root / SITE_DIR).resolve()
        elif mount == 'reading' and len(tail) == 2 and tail[0] in ('en', 'zh') and tail[1].lower().endswith('.docx'):
            root = (self.web_root / 'reading').resolve()
        else:
            raise ApiError(404, 'not_found')
        if self.identity.private_class:
            entry_assets = {'/companion/account.html', '/companion/js/classroom.js', '/companion/js/classroom-entry.js',
                            '/companion/js/course-storage.js', '/companion/js/i18n.js', '/companion/js/state.js', '/companion/css/site.css',
                            '/companion/css/classroom.css', '/companion/assets/atlas/w02.webp'}
            if path not in entry_assets:
                try:
                    self.identity.require_student(self.headers)
                except ApiError:
                    if path.endswith('.html'):
                        return self.reply(303, {'Location': ACCOUNT})
                    raise
        file = root.joinpath(*tail).resolve()
        if root not in file.parents or not file.is_file():
            raise ApiError(404, 'not_found')
        kind = mimetypes.guess_type(file.name)[0] or 'application/octet-stream'
        with file.open('rb') as stream:
            private_html = self.identity.private_class and path.endswith('.html') and path != ACCOUNT
            content = None
            if private_html:
                scope = self.identity.storage_scope(self.headers)
                marker = f'<meta name="fluxlab-session" content="{scope}">'.encode()
                content = stream.read().replace(b'<head>',b'<head>'+marker,1)
            self.send_response(200)
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(content) if content is not None else os.fstat(stream.fileno()).st_size))
            self.send_header('Referrer-Policy', 'no-referrer')
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Cache-Control', 'private, no-store' if self.identity.private_class else 'no-cache')
            self.end_headers()
            if self.command != 'HEAD':
                if content is not None:
                    self.wfile.write(content)
                else:
                    shutil.copyfileobj(stream, self.wfile)

    def dispatch(self):
        try:
            if self.headers.get('Host', '').lower() != self.authority:
                raise ApiError(400, 'unexpected_host')
            uri = urlsplit(self.path)
            if uri.scheme or uri.netloc or not uri.path.startswith('/'):
                raise ApiError(400, 'invalid_target')
            if uri.path.startswith(API + '/'):
                return self.api(uri.path)
            return self.static(uri.path)
        except (ApiError, learning.LearningError) as err:
            if self.command == 'GET' and self.path.split('?', 1)[0] == API + '/callback':
                codes = {'wechat_authorization_incomplete', 'invalid_oauth_state', 'provider_unavailable', 'identity_conflict'}
                code = err.code if err.code in codes else 'login_unavailable'
                return self.reply(303, {'Location': ACCOUNT + '?login_error=' + code})
            return self.reply(err.status, result={'error': err.code})
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            return
        except Exception as err:
            print('Classroom request failed:', type(err).__name__, file=sys.stderr)
            return self.reply(500, result={'error':'server_error'})

    do_GET = do_HEAD = do_POST = do_PUT = dispatch


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-dir', type=Path, required=True, help='Owner-only folder outside the course workspace')
    parser.add_argument('--port', type=int, default=8788)
    parser.add_argument('--origin', help='Exact public HTTPS origin or loopback HTTP preview')
    parser.add_argument('--web-root', type=Path, default=PROJECT, help='Course repository root containing Study Tool_Web/ and reading/')
    sub = parser.add_subparsers(dest='action',required=True)
    sub.add_parser('serve')
    sub.add_parser('serve-private', help='Require an admitted student for lessons and readings')
    for cmd in ('invite', 'link', 'admit', 'revoke'):
        sub.add_parser(cmd).add_argument('student_id')
    sub.add_parser('pending', help='List registration requests for instructor review')
    for cmd in ('approve', 'decline'):
        sub.add_parser(cmd).add_argument('request_id')
    sub.add_parser('logins')
    sub.add_parser('progress')
    args = parser.parse_args()
    os.umask(0o077)
    try:
        origin = origin_for(args.origin or f'http://127.0.0.1:{args.port}')
        db = private_database(args.data_dir, os.environ.get('FLUXLAB_DEV_LOGIN') == '1')
        ident = Identity(str(db), origin, classroom_path=ACCOUNT)
        if args.action == 'serve-private' or (PROJECT / '.fluxlab-private').is_file():
            ident.private_class = True
        with connection(db) as conn:
            learning.init_db(conn)
        if args.action in ('admit','revoke'):
            print(ident.roster(args.student_id,args.action=='admit'))
            return
        if args.action in ('invite','link'):
            print((ident.invite if args.action=='invite' else ident.link_code)(args.student_id))
            return
        if args.action == 'pending':
            print(json.dumps(ident.pending_report(), ensure_ascii=False, indent=2))
            return
        if args.action in ('approve', 'decline'):
            ident.review(args.request_id, args.action == 'approve')
            print('Approved' if args.action == 'approve' else 'Declined')
            return
        if args.action == 'progress':
            with connection(db) as conn:
                rows = conn.execute('SELECT owner,alias FROM course_aliases ORDER BY alias').fetchall()
                print(json.dumps([dict(courseAlias=a, **progress.summary(conn,u)) for u,a in rows],indent=2))
            return
        if args.action == 'logins':
            print(json.dumps(ident.login_report(), ensure_ascii=False, indent=2))
            return
        root = args.web_root.resolve()
        if any((root / asset).resolve() in db.parents for asset in (SITE_DIR, 'reading')):
            raise ValueError('Use separate private storage and public site directories.')
        if not (root / SITE_DIR / 'account.html').is_file():
            raise ValueError('Student account page missing from web root.')
        handler = partial(CourseHTTP, identity=ident, db=db, origin=origin, web_root=root)
        with ThreadingHTTPServer(('127.0.0.1', args.port), handler) as http:
            print(f'FluxLab classroom: {origin}{ACCOUNT}',flush=True)
            http.archive_target = github_archive.PrivateArchive.configured()
            if http.archive_target and ident.demo:
                raise ValueError('Use a separate production configuration for GitHub archiving.')
            stop = github_archive.start_worker(db,http.archive_target) if http.archive_target else None
            try:
                http.serve_forever()
            finally:
                if stop:
                    stop.set()
    except (ValueError, OSError, ApiError) as err:
        parser.exit(1, f'Classroom: {err}\n')


if __name__ == '__main__':
    main()
