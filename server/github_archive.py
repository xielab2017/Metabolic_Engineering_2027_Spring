"""Copy immutable submissions and per-week snapshots to a configured private GitHub repository."""
import base64
import json
import logging
import os
from pathlib import Path
import re
import sqlite3
import subprocess
from contextlib import closing
from threading import Event, Thread
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import build_opener, HTTPRedirectHandler, Request

from .classroom_learning import alias_for


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class PrivateArchive:
    def __init__(self, repo, token_file):
        if not re.fullmatch(r'[A-Za-z0-9-]+/[A-Za-z0-9_.-]+',repo) or repo.split('/')[1] in ('.','..'):
            raise ValueError('Invalid archive repository.')
        self.repo = repo
        self.token_file = Path(token_file) if token_file else None
        self.http = build_opener(NoRedirect)

    @classmethod
    def configured(cls):
        repo, token = (os.environ.get(k) for k in ('FLUXLAB_ARCHIVE_REPO','FLUXLAB_ARCHIVE_TOKEN_FILE'))
        cli = os.environ.get('FLUXLAB_ARCHIVE_USE_GH') == '1'
        if not repo and not token and not cli:
            return None
        if not repo or bool(token) == cli:
            raise ValueError('Set the archive repository and exactly one credential source (token file or gh CLI).')
        return cls(repo,token)

    def request(self, method, suffix='', body=None):
        if self.token_file:
            token = self.token_file.read_text().strip()
        else:
            token = subprocess.run(['gh','auth','token','--hostname','github.com'],check=True,
                                   stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True,timeout=5).stdout.strip()
        if not token or '\n' in token:
            raise ValueError('Invalid archive credential.')
        headers = {'Authorization':'Bearer '+token, 'Accept':'application/vnd.github+json',
                   'User-Agent':'FluxLab-Classroom', 'Content-Type':'application/json'}
        req = Request('https://api.github.com/repos/' + self.repo + suffix, method=method, headers=headers,
                      data=None if body is None else json.dumps(body).encode())
        with self.http.open(req, timeout=10) as res:
            return json.load(res)

    def put_once(self, path, item):
        metadata = self.request('GET')
        if metadata.get('private') is not True or metadata.get('full_name','').lower() != self.repo.lower():
            raise ValueError('A private archive repository is required.')
        branch = metadata['default_branch']
        route = '/contents/' + quote(path)
        content = json.dumps(item, ensure_ascii=False, sort_keys=True, indent=2).encode() + b'\n'
        try:
            existing = self.request('GET', route+'?ref='+quote(branch,safe=''))
        except HTTPError as e:
            if e.code != 404:
                raise
        else:
            if existing.get('encoding') != 'base64' or base64.b64decode(existing['content']) != content:
                raise ValueError('Existing archive differs from the original.')
            return
        self.request('PUT',route,{'message':'Archive FluxLab course record','branch':branch,
                                  'content':base64.b64encode(content).decode()})


def pending(db, repo):
    saved = {r[0] for r in db.execute('SELECT path FROM github_archives WHERE repo=?',(repo,))}
    has_profiles = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='classroom_profile_exports'").fetchone()
    if has_profiles:
        # Approvals may precede the first lesson visit or assignment.
        profiles = db.execute("""SELECT s.id,s.student_id,s.name,s.email,s.phone,a.alias
                                 FROM classroom_profile_exports q JOIN classroom_students s ON s.id=q.student_fk
                                 LEFT JOIN course_aliases a ON a.owner=CAST(s.id AS TEXT)
                                 WHERE NOT EXISTS (SELECT 1 FROM github_archives g WHERE g.repo=? AND
                                     g.path='spring2027/' || a.alias || '/profile.json')""",(repo,)).fetchall()
        for uid, number, name, email, phone, alias in profiles:
            if alias is None:
                alias = alias_for(db, uid)
                db.commit()
            path = f'spring2027/{alias}/profile.json'
            if path not in saved:
                yield path, dict(courseAlias=alias, studentId=number, name=name, email=email, phone=phone)
    submissions = db.execute("""SELECT a.alias,s.assignment,s.version,s.submitted_at,s.text FROM assignment_submissions s
                                JOIN course_aliases a USING(owner) ORDER BY s.submitted_at""").fetchall()
    for alias, assignment, version, at, text in submissions:
        path = f'spring2027/{alias}/{assignment}/v{version}.json'
        if path not in saved:
            yield path, dict(assignment=assignment, courseAlias=alias, version=version, submittedAt=at, text=text)
    weeks = db.execute("""SELECT a.alias,e.week,SUM(activity='visit'),SUM(activity='practice'),MAX(at)
                          FROM course_events e JOIN course_aliases a USING(owner) GROUP BY a.alias,e.week""").fetchall()
    for alias, week, visits, attempts, at in weeks:
        path = f'spring2027/{alias}/progress/week-{week}/{visits+attempts}.json'
        if path not in saved:
            yield path, dict(courseAlias=alias,week=week,visits=visits,attempts=attempts,lastActivity=at)


def sync(db, target, stop=None):
    for path, item in pending(db,target.repo):
        if stop and stop.is_set():
            break
        target.put_once(path,item)
        db.execute('INSERT OR IGNORE INTO github_archives VALUES (?,?)',(target.repo,path))
        db.commit()


def start_worker(db_path, target):
    stop = Event()
    def run():
        while not stop.is_set():
            try:
                with closing(sqlite3.connect(db_path,timeout=8)) as db:
                    sync(db,target,stop)
            except Exception as exc:
                logging.warning('Classroom archive deferred (%s).',type(exc).__name__)
            stop.wait(60)
    Thread(target=run,daemon=True,name='classroom-archive').start()
    return stop
