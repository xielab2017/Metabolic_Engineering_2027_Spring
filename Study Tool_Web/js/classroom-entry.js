// On the public course site, set this to the school's HTTPS account.html URL.
export const CLASSROOM_PORTAL = '';

export function classroomUrl() {
  if (CLASSROOM_PORTAL) {
    const url = new URL(CLASSROOM_PORTAL);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid classroom portal URL');
    return url.href;
  }
  return 'account.html';
}
