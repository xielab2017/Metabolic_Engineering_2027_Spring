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
            s = Identity(Path(tmp)/'class.db','http://127.0.0.1',env={'FLUXLAB_PRIVATE_CLASS':'1'})
            origin={'Origin':s.origin}
            key=s.roster('TRIAL01',True)
            def login(code):
                _,headers,_=s.handle('POST','/api/classroom/student-login',origin,dict(studentId='TRIAL01',accessCode=code))
                cookie=SimpleCookie(headers['Set-Cookie'])
                h=dict(origin,Cookie=cookie.output(header='',attrs=[]).strip())
                status=s._status(h,'127.0.0.1')
                return dict(h,**{'X-CSRF-Token':status['csrf']}),status
            with self.assertRaises(ApiError): login('wrong')
            h,info=login(key)
            self.assertEqual(info['rosterNumber'],'TRIAL01')
            profile=dict(name='Test learner',studentId='TRIAL01',email='example@example.invalid',phone='+12025550149')
            with self.assertRaises(ApiError): s.handle('POST','/api/classroom/register',h,dict(profile,studentId='OTHER'))
            s.handle('POST','/api/classroom/register',h,profile)
            self.assertEqual(login(key)[1]['status'],'registered')
            s.roster('TRIAL01',False)
            with self.assertRaises(ApiError): s.require_student(h)
            with self.assertRaises(ApiError): login(key)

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
