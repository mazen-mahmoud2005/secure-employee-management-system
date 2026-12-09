import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { createConnection } from 'node:net';

const maxBytes = 4 * 1024 * 1024;
const maxConcurrent = 2;
const timeoutMs = 8_000;
const scanTimeoutMs = 7_000;
const run = promisify(execFile);

async function hasNoPdfAttachments(bytes) {
  if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') return true;
  const directory = await mkdtemp(join(tmpdir(), 'securestaff-scan-'));
  try {
    const path = join(directory, 'document.pdf');
    await writeFile(path, bytes, { mode: 0o600 });
    const { stdout } = await run('pdfdetach', ['-list', path], {
      timeout: 2500,
      maxBuffer: 4096,
      env: { ...process.env, LC_ALL: 'C' },
    });
    const firstLine = stdout.split('\n', 1)[0];
    if (!/^\d+ embedded files?$/.test(firstLine)) throw new Error('Invalid PDF inspection response');
    return firstLine === '0 embedded files';
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function scan(bytes) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(clamdAddress);
    const timer = setTimeout(() => socket.destroy(new Error('Scan timed out')), scanTimeoutMs);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(bytes.length);
    let reply = '';
    socket.once('connect', () => {
      socket.write('zINSTREAM\0');
      socket.write(length);
      socket.write(bytes);
      socket.write(Buffer.alloc(4));
    });
    socket.on('data', chunk => {
      reply += chunk.toString('utf8');
      if (reply.length > 1024) socket.destroy(new Error('Invalid scanner response'));
      else if (reply.endsWith('\0')) {
        socket.destroy();
        if (reply === 'stream: OK\0') resolve(true);
        else if (/^stream: [^\0\r\n]+ FOUND\0$/.test(reply)) resolve(false);
        else reject(new Error('Invalid scanner response'));
      }
    });
    socket.on('error', reject);
    socket.once('close', () => {
      clearTimeout(timer);
      reject(new Error('Scanner disconnected'));
    });
  });
}

const token = process.env.MALWARE_SCANNER_TOKEN;
if (!token || token.length < 32) throw new Error('Set a scanner token of at least 32 characters');
const authorization = Buffer.from('Bearer ' + token);
const clamdPort = process.env.CLAMD_LOOPBACK_PORT;
if (clamdPort && (!/^\d+$/.test(clamdPort) || Number(clamdPort) < 1 || Number(clamdPort) > 65535)) {
  throw new Error('Invalid ClamAV loopback port');
}
const clamdAddress = clamdPort
  ? { host: '127.0.0.1', port: Number(clamdPort) }
  : { path: process.env.CLAMD_SOCKET || '/run/clamav/clamd.ctl' };
let active = 0;

const server = createServer({ requestTimeout: timeoutMs, headersTimeout: 5_000 }, async (request, response) => {
  function reply(status, verdict) {
    response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(verdict));
  }

  if (request.method !== 'POST' || request.url !== '/scan') return reply(404, {});
  const candidate = Buffer.from(request.headers.authorization ?? '');
  if (candidate.length !== authorization.length || !timingSafeEqual(candidate, authorization)) return reply(401, {});
  if (request.headers['content-type'] !== 'application/octet-stream') return reply(415, {});
  if (active >= maxConcurrent) return reply(503, {});
  const declared = request.headers['content-length'];
  if (declared === undefined) return reply(411, {});
  if (!/^\d+$/.test(declared) || Number(declared) === 0) return reply(400, {});
  if (Number(declared) > maxBytes) return reply(413, {});

  active++;
  request.setTimeout(timeoutMs, () => request.destroy());
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > maxBytes) return reply(413, {});
      chunks.push(chunk);
    }
    if (size !== Number(declared)) return reply(400, {});
    const bytes = Buffer.concat(chunks, size);
    const clean = await scan(bytes) && await hasNoPdfAttachments(bytes);
    return reply(200, { clean });
  } catch {
    return reply(503, {});
  } finally {
    active--;
  }
});

server.listen(Number(process.env.SCANNER_PORT || 3311), '127.0.0.1');
