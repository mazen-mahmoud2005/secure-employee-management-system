import assert from 'node:assert/strict';

const origin = process.env.SMOKE_URL ?? 'http://127.0.0.1:3100';
const cases = [
  ['/', 200], ['/login', 200], ['/register', 200], ['/forgot-password', 200],
  ['/verify-email', 200], ['/unauthorized', 200], ['/missing-securestaff-page', 404],
  ['/dashboard', 307, '/login'], ['/dashboard/files', 307, '/login'],
  ['/dashboard/users', 307, '/login'], ['/dashboard/settings', 307, '/login'],
  ['/dashboard/security', 307, '/login'], ['/reset-password', 307, '/forgot-password'],
  ['/auth/confirm', 307, '/verify-email?status=error'], ['/api/departments', 401],
  ['/api/documents', 401], ['/api/employees', 401], ['/api/profile', 401],
  ['/api/security-logs', 401], ['/api/users', 401],
];

for (const [path, status, redirect] of cases) {
  const response = await fetch(origin + path, { redirect: 'manual' });
  assert.equal(response.status, status, path);
  if (redirect) assert.equal(new URL(response.headers.get('location'), origin).href, origin + redirect, path);
  if (path.startsWith('/api/')) assert.equal(response.headers.get('cache-control'), 'no-store', path);
  if (path === '/') assert.equal(response.headers.get('x-content-type-options'), 'nosniff', path);
  console.log('PASS', path, status);
}
