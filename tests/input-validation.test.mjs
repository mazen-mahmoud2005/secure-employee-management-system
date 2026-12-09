import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCredentials } from '../lib/credentials.ts';
import { employeeFields } from '../lib/employee-fields.ts';
import { readJson } from '../lib/request.ts';

const record = { full_name: 'Employee Example', position: 'Coordinator', department_id: null, salary: 1250 };

test('TC01 registration rejects a malformed email', () => {
  const data = new FormData();
  data.set('email', 'not-an-email');
  data.set('password', 'fictional-input-only');
  assert.equal(parseCredentials(data).success, false);
  data.set('email', 'employee@example.test');
  assert.equal(parseCredentials(data).success, true);
});

test('TC02 rejects a negative salary', () => {
  assert.equal(employeeFields.safeParse({ ...record, salary: -1 }).success, false);
});

test('TC03 rejects a whitespace-only employee name', () => {
  assert.equal(employeeFields.safeParse({ ...record, full_name: '   ' }).success, false);
});

test('TC04 rejects a 101-character employee name', () => {
  assert.equal(employeeFields.safeParse({ ...record, full_name: 'A'.repeat(101) }).success, false);
});

test('TC05 rejects a JSON body over 16 KiB', async () => {
  const request = new Request('http://localhost/api/employees', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ full_name: 'A'.repeat(16 * 1024) }),
  });
  await assert.rejects(readJson(request), { status: 413 });
});

test('TC06 rejects a salary above the supported maximum', () => {
  assert.equal(employeeFields.safeParse({ ...record, salary: 10_000_001 }).success, false);
  assert.equal(employeeFields.safeParse(record).success, true);
});
