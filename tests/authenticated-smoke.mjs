import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const adminId = '1f5adfad-0a80-42c8-9f7b-384cea218cf1';
const employeeId = 'eef81908-9d17-4c9e-be45-1a204750b7ce';
const departmentId = 'da7383a4-32cd-490a-8353-b57377fc104a';
const documentId = 'f607caae-8c81-42db-a5cb-0600d04844e2';
function emptyPdf() {
  const entries = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] >>',
  ];
  let pdf = '%PDF-1.7\n';
  const offsets = [];
  for (const [index, object] of entries.entries()) {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += 'xref\n0 4\n0000000000 65535 f \n';
  for (const offset of offsets) pdf += String(offset).padStart(10, '0') + ' 00000 n \n';
  return pdf + `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}
const goodDocument = emptyPdf();
const originalHash = createHash('sha256').update(goodDocument).digest('hex');
const scannerUrl = process.env.AUTH_SMOKE_SCANNER_URL;
if (scannerUrl) {
  const endpoint = new URL(scannerUrl);
  assert.equal(endpoint.protocol, 'https:');
  assert.equal(endpoint.hostname, '127.0.0.1');
  assert.ok(process.env.AUTH_SMOKE_SCANNER_TOKEN);
}
let document = { id: documentId, owner_id: employeeId, scan_status: 'clean', storage_key: 'fictional/file', sha256: originalHash };
const audits = [];
let storageReads = 0;
let storageWrites = 0;
let storageDeletes = 0;
let providerSigninCalls = 0;
let signups = 0;
let verifications = 0;
let recoveryCalls = 0;
const signinAttempts = new Map();
const employeeWrites = [];
let employeeRecord;
let employeeListQuery;
let departmentRecord;
const profiles = new Map([
  [adminId, { user_id: adminId, role: 'admin', display_name: 'Fictional Admin' }],
  [employeeId, { user_id: employeeId, role: 'employee', display_name: 'Fictional Employee' }],
]);
let storedDocument = goodDocument;

async function body(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
}

const supabaseFixture = createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url, 'http://localhost');
  const admin = request.headers.authorization === 'Bearer local-admin-session';
  const id = admin ? adminId : employeeId;
  const json = (status, body) => response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  if (pathname === '/auth/v1/signup') {
    signups++;
    return json(200, { id: employeeId, email: 'employee@example.test', user_metadata: {}, app_metadata: {} });
  }
  if (pathname === '/auth/v1/recover') {
    recoveryCalls++;
    return recoveryCalls === 1 ? json(200, {}) : json(400, { code: 'user_not_found', message: 'Fixture user absent' });
  }
  if (pathname === '/auth/v1/verify') {
    verifications++;
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const { token_hash } = JSON.parse(Buffer.concat(chunks));
    if (token_hash !== 'fixture-valid') return json(400, { code: 'otp_expired', message: 'Fixture token expired' });
    return json(200, {
      access_token: 'local-employee-session', refresh_token: 'local-fixture-refresh',
      token_type: 'bearer', expires_in: 3600,
      user: { id: employeeId, email: 'employee@example.test', user_metadata: {}, app_metadata: {} },
    });
  }
  if (pathname === '/auth/v1/token') {
    providerSigninCalls++;
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    if (JSON.parse(Buffer.concat(chunks)).email === 'valid-signin@example.test') {
      return json(200, {
        access_token: 'local-employee-session', refresh_token: 'local-fixture-refresh',
        token_type: 'bearer', expires_in: 3600,
        user: { id: employeeId, email: 'valid-signin@example.test', app_metadata: {}, user_metadata: {} },
      });
    }
    return json(400, { code: 'invalid_credentials', message: 'Fixture credentials rejected' });
  }
  if (pathname === '/rest/v1/rpc/securestaff_take_signin_slot') {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const { account_key: key } = JSON.parse(Buffer.concat(chunks));
    assert.match(key, /^[0-9a-f]{64}$/);
    const attempts = (signinAttempts.get(key) ?? 0) + 1;
    signinAttempts.set(key, attempts);
    return json(200, attempts <= 8);
  }
  if (pathname === '/auth/v1/user') {
    if (!admin && request.headers.authorization !== 'Bearer local-employee-session') return json(401, {});
    return json(200, { id, email: 'fixture@example.test', aud: 'authenticated', app_metadata: {}, user_metadata: {} });
  }
  if (pathname === '/rest/v1/profiles') {
    const profile = profiles.get(id);
    if (request.method === 'PATCH') {
      if (searchParams.get('user_id') !== 'eq.' + id) {
        return json(406, { code: 'PGRST116', details: 'The result contains 0 rows' });
      }
      const values = JSON.parse(await body(request));
      assert.deepEqual(Object.keys(values), ['display_name']);
      profile.display_name = values.display_name;
      return json(200, { user_id: id });
    }
    if (!searchParams.has('user_id')) return json(200, [...profiles.values()]);
    return json(200, Object.fromEntries(searchParams.get('select').split(',').map(key => [key, profile[key]])));
  }
  if (pathname === '/rest/v1/rpc/securestaff_change_role') {
    const { actor, target, new_role: role } = JSON.parse(await body(request));
    if (profiles.get(actor)?.role !== 'admin' || actor === target || !profiles.has(target)) return json(200, false);
    profiles.get(target).role = role;
    return json(200, true);
  }
  if (pathname === '/rest/v1/rpc/securestaff_department_totals') {
    return json(200, [{ department_id: null, department_name: 'Research <Operations>', employee_count: 2 }]);
  }
  if (pathname === '/rest/v1/departments') {
    if (request.method === 'GET') return json(200, departmentRecord ? [departmentRecord] : []);
    if (request.method === 'POST') {
      departmentRecord = { ...JSON.parse(await body(request)), id: departmentId };
      return json(201, {});
    }
    if (!departmentRecord || searchParams.get('id') !== 'eq.' + departmentId) {
      return json(406, { code: 'PGRST116', details: 'The result contains 0 rows' });
    }
    if (request.method === 'PATCH') Object.assign(departmentRecord, JSON.parse(await body(request)));
    if (request.method === 'DELETE') departmentRecord = undefined;
    return json(200, { id: departmentId });
  }

  if (pathname === '/rest/v1/rpc/securestaff_take_upload_slot') return json(200, true);
  if (pathname === '/rest/v1/documents') {
    if (request.method === 'POST') {
      document = { id: documentId, ...JSON.parse(await body(request)) };
      return json(201, {});
    }
    if (request.method === 'PATCH') {
      Object.assign(document, JSON.parse(await body(request)));
      return json(204);
    }
    if (request.method === 'DELETE') {
      document = null;
      return json(204);
    }
    if (!document) return json(406, { code: 'PGRST116' });
    return json(200, document);
  }
  if (pathname === '/rest/v1/employees') {
    if (request.method === 'POST') {
      const values = JSON.parse(await body(request));
      employeeWrites.push(values);
      employeeRecord = { ...values, id: employeeId };
      return json(201, { id: employeeId });
    }
    if (request.method === 'GET') {
      employeeListQuery = Object.fromEntries(searchParams);
      const rows = employeeRecord && (!searchParams.has('id') || searchParams.get('id') === 'eq.'+employeeRecord.id) && (!searchParams.has('user_id') || searchParams.get('user_id') === 'eq.'+employeeRecord.user_id) ? [employeeRecord] : [];
      const columns = searchParams.get('select').split(',');
      response.setHeader('Content-Range', rows.length ? '0-0/1' : '*/0');
      return json(200, rows.map(row => Object.fromEntries(columns.map(key => [key, row[key]]))));
    }
    if (!employeeRecord || searchParams.get('id') !== 'eq.' + employeeId) {
      return json(406, { code: 'PGRST116', details: 'The result contains 0 rows' });
    }
    if (request.method === 'PATCH') Object.assign(employeeRecord, JSON.parse(await body(request)));
    if (request.method === 'DELETE') employeeRecord = undefined;
    return json(200, { id: employeeId });
  }
  if (pathname === '/rest/v1/security_logs' && request.method === 'GET') {
    return json(200, audits.map((event, index) => ({ ...event, id: String(index), created_at: '2026-01-01T12:00:00Z' })));
  }
  if (pathname === '/rest/v1/security_logs' && request.method === 'POST') {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    audits.push(JSON.parse(Buffer.concat(chunks)));
    return json(201, {});
  }
  if (pathname.startsWith('/storage/v1/object/')) {
    if (request.method === 'POST') {
      storageWrites++;
      storedDocument = await body(request);
      return json(200, { Key: pathname.split('/object/')[1] });
    }
    if (request.method === 'DELETE') {
      storageDeletes++;
      assert.deepEqual(JSON.parse(await body(request)).prefixes, [document.storage_key]);
      storedDocument = null;
      return json(200, []);
    }
    storageReads++;
    return response.writeHead(200, { 'Content-Type': 'application/pdf' }).end(storedDocument);
  }
  return json(404, {});
});

supabaseFixture.listen(0, '127.0.0.1');
await once(supabaseFixture, 'listening');
const port = Number(process.env.AUTH_SMOKE_PORT || 3101);
const site = 'http://127.0.0.1:' + port;
const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:' + supabaseFixture.address().port,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'fixture-key',
    SUPABASE_SECRET_KEY: 'fixture-service-key',
    APP_ORIGIN: '',
    AUTH_RATE_LIMIT_KEY: '22'.repeat(32),
    MALWARE_SCANNER_URL: scannerUrl ?? '',
    MALWARE_SCANNER_TOKEN: process.env.AUTH_SMOKE_SCANNER_TOKEN ?? '',
    SALARY_ENCRYPTION_KEY: '1a'.repeat(32),
  },
  stdio: ['ignore', 'ignore', 'inherit'],
});
const exited = once(child, 'exit');

function call(path, role, body, json = false, origin = site, returnedHeaders, method) {
  // Both session values are issued by the loopback fixture and have no hosted credentials.
  const session = Buffer.from(JSON.stringify({
    access_token: 'local-' + role + '-session',
    refresh_token: 'local-refresh-session',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: role === 'admin' ? adminId : employeeId },
  })).toString('base64url');
  const headers = { Origin: origin, Cookie: 'sb-127-auth-token=base64-' + session };
  returnedHeaders?.set('cookie', headers.Cookie);
  if (json) headers['Content-Type'] = 'application/json';
  return fetch(site + path, { method: method ?? (body === undefined ? 'GET' : 'POST'), headers, body });
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch(site + '/').catch(() => null);
    if (response?.ok) { ready = true; break; }
    await delay(200);
  }
  assert.ok(ready, 'Next.js production build did not start');
  async function submit(path, fields) {
    const markup = await fetch(site + path).then(response => response.text());
    const action = markup.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
    assert.ok(action, 'Missing action for ' + path);
    const form = new FormData();
    form.set(action, '');
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    const response = await fetch(site + path, { method: 'POST', redirect: 'manual', headers: { Origin: site }, body: form });
    assert.equal(response.status, 303);
    return response.headers.get('location');
  }

  const password = 'fixture-only-password';
  assert.equal(await submit('/register', { email: 'not-an-email', password }), '/register?status=error');
  assert.equal(signups, 0);
  assert.equal(await submit('/register', { email: 'employee@example.test', password }), '/verify-email');
  assert.equal(signups, 1);
  console.log('PASS TC01 invalid signup never reached Auth, and valid signup proceeded to email verification');

  for (const email of ['employee@example.test', 'missing@example.test']) {
    assert.equal(await submit('/forgot-password', { email }), '/forgot-password?status=sent');
  }
  assert.equal(recoveryCalls, 2);
  console.log('PASS recovery requests produced the same public response for both fictional addresses');

  const prefetched = await fetch(site + '/auth/confirm?token_hash=fixture-valid&type=email');
  assert.equal(prefetched.status, 200);
  assert.equal(prefetched.headers.get('referrer-policy'), 'strict-origin');
  assert.match(await prefetched.text(), /Confirm your email/);
  assert.equal(verifications, 0);
  function confirm(type, token, origin = site) {
    return fetch(site + '/auth/confirm', {
      method: 'POST', redirect: 'manual', headers: { Origin: origin },
      body: new URLSearchParams({ token_hash: token, type }),
    });
  }
  const external = await confirm('email', 'fixture-valid', 'https://unrelated.example.test');
  assert.equal(external.status, 403);
  assert.equal(verifications, 0);
  const confirmed = await confirm('email', 'fixture-valid');
  assert.equal(confirmed.status, 303);
  assert.equal(confirmed.headers.get('location'), '/dashboard');
  assert.ok(confirmed.headers.get('set-cookie')?.includes('sb-127-auth-token'));
  assert.match(confirmed.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(confirmed.headers.get('set-cookie'), /SameSite=Lax/i);
  const recovered = await confirm('recovery', 'fixture-valid');
  assert.equal(recovered.headers.get('location'), '/reset-password');
  const expired = await confirm('recovery', 'fixture-expired');
  assert.equal(expired.headers.get('location'), '/forgot-password?status=invalid-link');
  assert.equal(verifications, 3);
  console.log('PASS email and recovery tokens require same-origin submission and handle expired links');
    const loginPage = await fetch(site + '/login').then(response => response.text());
  const actionName = loginPage.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(actionName, 'Expected login server action form');
  for (let attempt = 1; attempt <= 9; attempt++) {
    const form = new FormData();
    form.set(actionName, '');
    form.set('email', attempt % 2 ? 'employee@example.test' : 'Employee@EXAMPLE.test');
    form.set('password', 'fixture-only-password');
    const response = await fetch(site + '/login', { method: 'POST', redirect: 'manual', headers: { Origin: site }, body: form });
    assert.equal(response.status, 303);
    const destination = new URL(response.headers.get('location'), site);
    assert.equal(destination.searchParams.get('status'), attempt === 9 ? 'limited' : 'error');
  }
  assert.equal(providerSigninCalls, 8);
  assert.equal(signinAttempts.size, 1);
  console.log('PASS TC11 ninth sign-in stopped before Supabase Auth across email case variations');

  assert.equal(await submit('/login', { email: 'valid-signin@example.test', password }), '/employee/dashboard');
  console.log('PASS valid fixture credentials reached the authenticated workspace');

  const dashboard = await call('/admin/dashboard', 'admin');
  assert.equal(dashboard.status, 200);
  const adminMarkup = await dashboard.text();
  assert.match(adminMarkup, /Employees by department/);
  assert.match(adminMarkup, /<meter[^>]+value="2"/);
  assert.match(adminMarkup, /Research &lt;Operations&gt;/);
  assert.doesNotMatch(adminMarkup, /Research <Operations>/);
  console.log('PASS TC17 dashboard rendered angle brackets in a stored department label as text');
  const employeeDashboard = await call('/employee/dashboard', 'employee');
  assert.equal(employeeDashboard.status, 200);
  const forbiddenPortal = await call('/admin/dashboard', 'employee');
  assert.ok(forbiddenPortal.url.endsWith('/unauthorized'));
  assert.equal((await call('/api/reports', 'employee')).status,403);
  assert.doesNotMatch(await employeeDashboard.text(), /Employees by department/);
  console.log('PASS dashboard renders authorized department totals only for the administrator');
  const record = { full_name: 'Fictional Employee', position: 'Staff', department_id: null, salary: 1250 };
  const variants = [
    ['TC02', { salary: -1 }, 400],
    ['TC03', { full_name: '   ' }, 400],
    ['TC04', { full_name: 'A'.repeat(101) }, 400],
    ['TC05', { full_name: 'A'.repeat(16 * 1024) }, 413],
    ['TC06', { salary: 10_000_001 }, 400],
  ];
  for (const [name, change, expected] of variants) {
    const response = await call('/api/employees', 'admin', JSON.stringify({ ...record, ...change }), true);
    assert.equal(response.status, expected, name);
    console.log('PASS', name, 'employee API returned', expected, 'for invalid input');
  }
  const denied = await call('/api/employees', 'employee', JSON.stringify(record), true);
  assert.equal(denied.status, 403);
  assert.equal(employeeWrites.length, 0);
  console.log('PASS TC18 employee received 403 and the fixture received no database writes');

  const foreign = await call('/api/employees', 'admin', JSON.stringify(record), true, 'https://unrelated.example.test');
  assert.equal(foreign.status, 403);
  assert.equal(employeeWrites.length, 0);
  console.log('PASS cross-origin administrative write returned 403');

  const valid = await call('/api/employees', 'admin', JSON.stringify(record), true);
  assert.equal(valid.status, 201);
  assert.equal(employeeWrites.length, 1);
  assert.equal(Object.hasOwn(employeeWrites[0], 'salary'), false);
  assert.match(employeeWrites[0].salary_ciphertext, /^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
  console.log('PASS TC12 admin-created record sent authenticated ciphertext and omitted plaintext salary');

  const rejectedFiles = [
    ['TC13', 'sample.exe', 'application/octet-stream', 'MZ fixture', 400],
    ['TC14', 'sample.pdf', 'application/pdf', new Uint8Array(4 * 1024 * 1024 + 1), 413],
    ['TC15', 'annual..pdf', 'application/pdf', goodDocument, 400],
  ];
  for (const [name, filename, type, contents, expected] of rejectedFiles) {
    const invalid = new FormData();
    invalid.set('file', new File([contents], filename, { type }));
    const response = await call('/api/documents', 'employee', invalid);
    assert.equal(response.status, expected, name);
    console.log('PASS', name, 'document API returned', expected, 'for invalid upload');
  }

  const jsonRequest = (path, role, method, data) =>
    call(path, role, JSON.stringify(data), true, site, undefined, method);
  const deptPath = '/api/departments';
  assert.equal((await jsonRequest(deptPath, 'employee', 'POST', { name: 'Training' })).status, 403);
  assert.equal((await jsonRequest(deptPath, 'admin', 'POST', { name: 'Training' })).status, 201);
  assert.deepEqual(await (await call(deptPath, 'admin')).json(), [{ id: departmentId, name: 'Training' }]);
  assert.equal((await jsonRequest(deptPath, 'admin', 'PATCH', { id: departmentId, name: 'Learning' })).status, 200);
  assert.equal((await (await call(deptPath, 'employee')).json())[0].name, 'Learning');

  const employeePath = '/api/employees';
  const patched = await jsonRequest(employeePath, 'admin', 'PATCH', {
    id: employeeId, full_name: 'Fictional Employee', position: 'Supervisor', department_id: departmentId,
  });
  assert.equal(patched.status, 200);
  const listing = await call(employeePath + '?page=0&department=' + departmentId + '&q=Fictional&order=descending', 'admin');
  assert.equal(listing.status, 200);
  const { records, total } = await listing.json();
  assert.equal(total, 1);
  assert.equal(records[0].position, 'Supervisor');
  assert.equal(records[0].department_id, departmentId);
  assert.equal(employeeListQuery.department_id, 'eq.' + departmentId);
  assert.equal(employeeListQuery.full_name, 'ilike.%Fictional%');
  assert.match(employeeListQuery.order, /^full_name\.desc/);
  assert.equal(employeeListQuery.limit, '10');
  assert.equal(employeeListQuery.offset, '0');
  assert.ok(!Object.hasOwn(records[0], 'salary_ciphertext'));
  assert.equal(employeeRecord.salary_ciphertext, employeeWrites[0].salary_ciphertext);
  const salaryPath='/api/salary?id='+employeeId;
  const salaryResponse=await call(salaryPath,'admin');
  assert.equal(salaryResponse.status,200);
  assert.equal((await salaryResponse.json()).salary,1250);
  assert.equal((await call(salaryPath,'employee')).status,404);
  console.log('PASS salary retrieval and unlinked employee denial');
  assert.equal((await jsonRequest(employeePath, 'admin', 'DELETE', { id: employeeId })).status, 200);
  assert.equal((await jsonRequest(employeePath, 'admin', 'DELETE', { id: employeeId })).status, 404);
  assert.equal((await jsonRequest(deptPath, 'admin', 'DELETE', { id: departmentId })).status, 200);
  assert.deepEqual(await (await call(deptPath, 'admin')).json(), []);
  console.log('PASS employee and department CRUD, search and pagination parameters, salary preservation, and repeated-delete response');

  function pdfUpload(contents) {
    const file = new FormData();
    file.set('file', new File([contents], 'sample.pdf', { type: 'application/pdf' }));
    return file;
  }
  if (!scannerUrl) {
    const file = pdfUpload(goodDocument);
    const unavailable = await call('/api/documents', 'employee', file);
    assert.equal(unavailable.status, 503);
    assert.equal(storageReads, 0);
    assert.equal(audits.at(-1)?.event_type, 'malware_scan');
    assert.equal(audits.at(-1)?.outcome, 'error');
    console.log('PASS TC21 document API returned 503 and recorded an error when scanner was unavailable');
  }

  const original = await call('/api/documents?id=' + documentId, 'employee');
  assert.equal(original.status, 200);
  assert.equal(await original.text(), goodDocument);
  storedDocument = goodDocument + '\nModified fixture';
  const modified = await call('/api/documents?id=' + documentId, 'employee');
  assert.equal(modified.status, 409);
  assert.equal(audits.at(-1)?.event_type, 'document_integrity');
  assert.equal(audits.at(-1)?.outcome, 'denied');
  console.log('PASS TC20 original document downloaded and changed fixture returned 409 with an audit denial');
  if (scannerUrl) {
    const testPdf = process.env.AUTH_SMOKE_EICAR_PDF;
    const rejectedContents = testPdf ? await readFile(testPdf) : '%PDF-1.7\nSecureStaff scanner test marker';
    const deniedDocument = await call('/api/documents', 'employee', pdfUpload(rejectedContents));
    assert.equal(deniedDocument.status, 422);
    assert.equal(storageWrites, 0);
    assert.equal(audits.at(-1)?.event_type, 'malware_scan');
    console.log(testPdf ? 'PASS TC19 scanner rejected the PDF with the EICAR test attachment before storage' : 'PASS real ClamAV denied the harmless signature fixture over TLS before storage');

    const uploaded = await call('/api/documents', 'employee', pdfUpload(goodDocument));
    assert.equal(uploaded.status, 201);
    assert.equal(storageWrites, 1);
    assert.match(document.storage_key, new RegExp('^' + employeeId + '/[0-9a-f-]{36}$'));
    assert.equal(document.sha256, originalHash);
    assert.equal((await call('/api/documents?id=' + documentId, 'employee')).status, 200);
    const deleted = await call('/api/documents?id=' + documentId, 'employee', undefined, false, site, undefined, 'DELETE');
    assert.equal(deleted.status, 204);
    assert.equal(storageDeletes, 1);
    assert.equal(document, null);
    assert.equal((await call('/api/documents?id=' + documentId, 'employee')).status, 404);
    console.log('PASS real ClamAV accepted the clean fixture; the API uploaded, downloaded and deleted it using loopback Storage');
  }
  const adminLog = await call('/api/security-logs', 'admin');
  assert.equal(adminLog.status, 200);
  const employeeLog = await call('/api/security-logs', 'employee');
  assert.equal(employeeLog.status, 403);
  const logEvents = await adminLog.json();
  assert.ok(logEvents.some(event => event.event_type === 'auth_login_rate_limit' && event.outcome === 'denied' && event.actor_id === null));
  assert.ok(logEvents.some(event => event.event_type === 'auth_login' && event.outcome === 'success' && event.actor_id === employeeId));
  assert.ok(logEvents.some(event => event.event_type === 'auth_email_confirm' && event.actor_id === employeeId));
  assert.ok(logEvents.some(event => event.event_type === 'employee_create' && event.actor_id === adminId));
  assert.ok(logEvents.some(event => event.event_type === 'document_rejected' && event.actor_id === employeeId));
  for (const event of audits) assert.deepEqual(Object.keys(event).sort(), ['actor_id', 'event_type', 'outcome']);
  console.log('PASS audited events contain only actor, type and outcome; the log API denies employee access');
  if (!scannerUrl) {
    const documentPage = await call('/dashboard/files', 'employee');
    assert.equal(documentPage.status, 200);
    const markup = await documentPage.text();
    assert.match(markup, /New uploads are temporarily unavailable/);
    assert.doesNotMatch(markup, /type="file"/);
    console.log('PASS document workspace hides the upload form when a scanner is unavailable');
  }
  const profilePath = '/api/profile';
  assert.equal((await jsonRequest(profilePath, 'employee', 'PATCH', { display_name: 'Fictional Updated Staff' })).status, 200);
  const profile = await (await call(profilePath, 'employee')).json();
  assert.deepEqual(profile, { display_name: 'Fictional Updated Staff', role: 'employee' });
  assert.equal((await jsonRequest(profilePath, 'employee', 'PATCH', { display_name: 'Fictional Staff', role: 'admin' })).status, 400);
  assert.equal(profiles.get(employeeId).role, 'employee');
  assert.equal((await call('/api/users', 'employee')).status, 403);
  const accounts = await (await call('/api/users', 'admin')).json();
  assert.equal(accounts.accounts.length, 2);
  assert.equal((await jsonRequest('/api/users', 'admin', 'PATCH', { user_id: adminId, role: 'employee' })).status, 403);
  assert.equal((await jsonRequest('/api/users', 'admin', 'PATCH', { user_id: employeeId, role: 'admin' })).status, 200);
  assert.equal((await call('/api/users', 'employee')).status, 200);
  assert.equal((await jsonRequest('/api/users', 'admin', 'PATCH', { user_id: employeeId, role: 'employee' })).status, 200);
  assert.equal((await call('/api/users', 'employee')).status, 403);
  console.log('PASS profile edit, protected role field, administrator-only listing, and promotion/revocation on existing sessions');
  if (process.env.AUTH_SMOKE_BROWSER_SCRIPT) {
    const { default: checkBrowser } = await import(process.env.AUTH_SMOKE_BROWSER_SCRIPT);
    const authHeaders = new Headers();
    await call('/dashboard', 'admin', undefined, false, site, authHeaders);
    await checkBrowser(site, authHeaders.get('cookie'));
  }
} finally {
  child.kill();
  await exited;
  supabaseFixture.close();
}
