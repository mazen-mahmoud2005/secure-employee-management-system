import assert from 'node:assert/strict';

const origin = process.env.SMOKE_URL ?? 'http://127.0.0.1:3100';
async function check(path, status, method = 'GET') {
  const response = await fetch(origin + path, { method, redirect: 'manual' });
  assert.equal(response.status, status, method + ' ' + path);
  return response;
}

await check('/', 200);
const demo = await check('/preview', 200);
const markup = await demo.text();
assert.match(markup, /Preview admin/);
assert.match(markup, /Preview employee/);
assert.doesNotMatch(markup, /type="password"|type="file"/);
for (const path of ['/login', '/register', '/dashboard', '/dashboard/files']) {
  const response = await check(path, 307);
  assert.equal(new URL(response.headers.get('location'), origin).pathname, '/preview');
}
for (const path of ['/api/employees', '/api/documents', '/api/users', '/api/security-logs', '/auth/confirm']) {
  await check(path, 404);
  await check(path, 404, 'POST');
}
await check('/api/documents', 404, 'DELETE');
await check('/login', 404, 'POST');
console.log('PASS demo landing, role selection, auth redirects, and backend route isolation');
