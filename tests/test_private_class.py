import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from http.cookies import SimpleCookie
from pathlib import Path
from unittest.mock import Mock

from server.classroom_identity import Identity, ApiError
from server import classroom_learning as learning, classroom_progress as progress, github_archive as archive


class PrivateClass(unittest.TestCase):
    def test_admission_profile_return_revocation(self):
        with tempfile.TemporaryDirectory() as tmp:
            s = Identity(Path(tmp)/'class.db','http://127.0.0.1',env={'FLUXLAB_PRIVATE_CLASS':'1','FLUXLAB_DEV_LOGIN':'1'})
            origin={'Origin':s.origin}
            key=s.roster('TRIAL01',True)
            def login(code):
                _,headers,_=s.handle('POST','/api/classroom/student-login',origin,dict(studentId='TRIAL01',accessCode=code))
                cookie=SimpleCookie(headers['Set-Cookie'])
                h=dict(origin,Cookie=cookie.output(header='',attrs=[]).strip())
                status=s._status(h,'127.0.0.1')
                return dict(h,**{'X-CSRF-Token':status['csrf']}),status
            with self.assertRaises(ApiError): login('wrong')
            with self.assertRaises(ApiError): login(key)
            _, initial, _ = s.handle('GET','/api/classroom/login',{},peer='127.0.0.1')
            _, callback, _ = s.handle('GET',initial['Location'],{'Cookie':initial['Set-Cookie'].split(';')[0]},peer='127.0.0.1')
            h = dict(origin,Cookie=callback['Set-Cookie'].split(';')[0])
            h['X-CSRF-Token'] = s._status(h,'127.0.0.1')['csrf']
            profile=dict(name='Test learner',studentId='TRIAL01',email='example@example.invalid',phone='+12025550149')
            s.handle('POST','/api/classroom/register',h,profile)
            self.assertEqual(s._status(h,'127.0.0.1')['status'],'pending_approval')
            with self.assertRaises(ApiError): login(key)
            s.review(s.pending_report()[0]['requestId'],approve=True)
            self.assertEqual(login(key)[1]['status'],'registered')
            s.roster('TRIAL01',False)
            with self.assertRaises(ApiError): s.require_student(h)
            with self.assertRaises(ApiError): login(key)

    def test_profile_and_coursework_stay_in_each_students_directory(self):
        from server.classroom_identity import SQL
        with closing(sqlite3.connect(':memory:', isolation_level=None)) as db:
            db.executescript(SQL)
            learning.init_db(db)
            for student in (1, 2, 3):
                number = f'TEST-{student}'
                db.execute("INSERT INTO classroom_students VALUES (?,?,?,?,?,0)",
                           (student, number, f'Example {student}', f's{student}@example.invalid', '+12025550170'))
                if student < 3:
                    db.execute("INSERT INTO classroom_profile_exports VALUES (?)", (student,))
                for assignment in ('A1','A5'):
                    learning.submit_work(db, student, dict(revision=0, text=number, submissionId='example-request-01'), assignment)
            target = Mock(repo='instructor/private')
            archive.sync(db, target)
            files = {path: item for (path, item), _ in target.put_once.call_args_list}
            for student in (1, 2, 3):
                folder = 'spring2027/'+learning.alias_for(db, student)
                number = f'TEST-{student}'
                self.assertEqual(files[folder+'/A5/v1.json']['text'], number)
                self.assertEqual(files[folder+'/A1/v1.json']['text'], number)
                if student < 3:
                    self.assertEqual(files[folder+'/profile.json']['studentId'], number)
                else:
                    self.assertNotIn(folder+'/profile.json', files)
            self.assertEqual(len(files), 8)

    def test_progress_and_private_archive(self):
        with closing(sqlite3.connect(':memory:',isolation_level=None)) as db:
            learning.init_db(db)
            event=dict(week=2,activity='practice',eventId='example-event-0001')
            for _ in range(2):progress.record(db,5,event)
            self.assertEqual(progress.summary(db,5)['weeks'][0]['attempts'],1)
            self.assertEqual(progress.summary(db,8)['weeks'],[])
            learning.submit_a2(db,5,dict(revision=0,text='Synthetic course evidence',submissionId='sample-submission-0001'))
            target=Mock(repo='example/private')
            target.put_once.side_effect=OSError()
            with self.assertRaises(OSError): archive.sync(db,target)
            self.assertEqual(len(list(archive.pending(db,target.repo))),2)
            target.put_once.side_effect=None
            archive.sync(db,target)
            self.assertEqual(list(archive.pending(db,target.repo)),[])
            docs=[args.args[1] for args in target.put_once.call_args_list[-2:]]
            self.assertEqual(docs[0]['courseAlias'],docs[1]['courseAlias'])
            self.assertNotIn('studentId',json.dumps(docs))
        t=archive.PrivateArchive('example/private',None)
        t.request=Mock(return_value={'private':False})
        with self.assertRaises(ValueError):t.put_once('one.json',{})
        t.request.assert_called_once_with('GET')
