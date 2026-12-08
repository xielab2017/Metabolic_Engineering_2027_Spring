"""Minimal, account-scoped learning records for the eight-week course."""
import re
from datetime import datetime, timezone

from .classroom_learning import LearningError, alias_for


def record(db, owner, data):
    week, kind, key = (data.get(k) for k in ('week','activity','eventId'))
    if (type(week) is not int or not 1 <= week <= 8 or kind not in ('visit','practice')
            or not isinstance(key,str) or not re.fullmatch('[a-zA-Z0-9_-]{16,80}',key)):
        raise LearningError(422,'invalid_activity')
    db.execute('BEGIN IMMEDIATE')
    try:
        alias_for(db, owner)
        db.execute('INSERT OR IGNORE INTO course_events VALUES (?,?,?,?,?)',
                   (str(owner), key, week, kind, datetime.now(timezone.utc).isoformat(timespec='seconds')))
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {'saved':True}


def summary(db, owner):
    rows = db.execute("""SELECT week, SUM(activity='visit'), SUM(activity='practice'), MAX(at)
                         FROM course_events WHERE owner=? GROUP BY week ORDER BY week""", (str(owner),))
    return {'weeks':[dict(week=w, visits=v, attempts=a, lastActivity=t) for w,v,a,t in rows]}
