// Server activity is scoped to the session that opened this lesson.
export function classEvents() {
  if (!location.pathname.startsWith('/companion/') || location.hostname.endsWith('.github.io')) return () => {};
  const csrf = fetch('/api/classroom/session', {cache:'no-store', credentials:'same-origin'})
    .then(r => r.ok ? r.json() : null)
    .then(s => s?.status === 'registered' ? s.csrf : null).catch(() => null);
  return async (activity, week) => {
    const token = await csrf;
    if (!token || !Number.isInteger(week) || week < 1 || week > 8) return;
    const body = JSON.stringify({week, activity, eventId:crypto.randomUUID()});
    const options = {method:'POST', credentials:'same-origin', keepalive:true, body,
      headers:{'Content-Type':'application/json','X-CSRF-Token':token}};
    for (let attempt=0; attempt<2; attempt++) {
      try {
        const reply=await fetch('/api/classroom/progress', options);
        if (reply.status < 500) return;
      } catch {}
    }
    document.dispatchEvent(new Event('classroom-progress-offline'));
  };
}
