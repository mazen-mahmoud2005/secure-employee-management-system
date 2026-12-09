import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [origin, eicarPath] = process.argv.slice(2);
const token = process.env.MALWARE_SCANNER_TOKEN;
assert.ok(origin && eicarPath && token, 'Provide scanner origin, EICAR file and scanner token');

function send(body, key = token) {
  return fetch(new URL('/scan', origin), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/octet-stream' },
    body,
  });
}

const clean = await send('SecureStaff benign integration test');
assert.equal(clean.status, 200);
assert.deepEqual(await clean.json(), { clean: true });
console.log('PASS ClamAV adapter returned a clean verdict for a benign fixture');

const infected = await send(await readFile(eicarPath));
assert.equal(infected.status, 200);
assert.deepEqual(await infected.json(), { clean: false });
console.log('PASS ClamAV adapter returned a negative verdict for the EICAR fixture');

const denied = await send('SecureStaff benign integration test', 'wrong-token');
assert.equal(denied.status, 401);
console.log('PASS scanner denied a request with an invalid token');
