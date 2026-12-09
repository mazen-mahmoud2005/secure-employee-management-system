import assert from 'node:assert/strict';
import test from 'node:test';
import { createDecipheriv } from 'node:crypto';
import { readBody, readJson } from '../lib/request.ts';
import { encryptSalary } from '../lib/crypto.ts';

function request(body, headers = { 'content-type': 'application/json' }) {
  return new Request('http://localhost/api/profile', { method: 'PATCH', headers, body });
}

test('accepts a bounded JSON request', async () => {
  assert.deepEqual(await readJson(request('{"display_name":"Alex Example"}')), { display_name: 'Alex Example' });
});

test('rejects malformed JSON', async () => {
  await assert.rejects(readJson(request('{')), { status: 400 });
});

test('rejects invalid UTF-8', async () => {
  await assert.rejects(readJson(request(Uint8Array.of(0xff))), { status: 400 });
});

test('rejects an unsupported media type', async () => {
  await assert.rejects(readJson(request('{}', { 'content-type': 'text/plain' })), { status: 415 });
});

test('rejects a declared oversize body before reading', async () => {
  await assert.rejects(readBody(request('x', { 'content-length': '11' }), 10), { status: 413 });
});

test('enforces the byte limit even when no size is advertised', async () => {
  await assert.rejects(readBody(request('ééé'), 5), { status: 413 });
});

test('accepts a body exactly at the limit', async () => {
  assert.equal((await readBody(request('éé'), 4)).byteLength, 4);
});

test('rejects an invalid content length', async () => {
  await assert.rejects(readBody(request('x', { 'content-length': 'oops' }), 10), { status: 400 });
});

test('salary encryption uses fresh IVs and an authenticated tag', () => {
  process.env.SALARY_ENCRYPTION_KEY = 'ab'.repeat(32);
  try {
    const first = encryptSalary(1234);
    const second = encryptSalary(1234);
    assert.match(first, /^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]{8}$/);
    assert.notEqual(first.split(':')[1], second.split(':')[1]);
  } finally {
    delete process.env.SALARY_ENCRYPTION_KEY;
  }
});

test('salary encryption fails closed when no key is configured', () => {
  assert.throws(() => encryptSalary(1234), /Encryption key unavailable/);
});

test('TC12 salary ciphertext decrypts using AES-GCM and rejects a modified tag', () => {
  const key = Buffer.alloc(32, 0x23);
  process.env.SALARY_ENCRYPTION_KEY = key.toString('hex');
  try {
    const [, iv, tag, ciphertext] = encryptSalary(1250).split(':');
    const decode = authenticationTag => {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'hex'));
      decipher.setAuthTag(authenticationTag);
      return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'hex')), decipher.final()]).toString();
    };
    assert.equal(decode(Buffer.from(tag, 'hex')), '1250');
    const modified = Buffer.from(tag, 'hex');
    modified[0] ^= 1;
    assert.throws(() => decode(modified));
  } finally {
    delete process.env.SALARY_ENCRYPTION_KEY;
  }
});
