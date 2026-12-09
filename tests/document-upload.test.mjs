import assert from 'node:assert/strict';
import test from 'node:test';
import { readDocumentUpload } from '../lib/document-upload.ts';

function upload(contents, name, type, copies = 1) {
  const form = new FormData();
  for (let i = 0; i < copies; i++) form.append('file', new File([contents], name, { type }));
  return new Request('http://localhost/api/documents', { method: 'POST', body: form });
}

test('accepts a PDF with matching name, content type and signature', async () => {
  const result = await readDocumentUpload(upload('%PDF-1.7\n', 'sample.pdf', 'application/pdf'));
  assert.equal(result.name, 'sample.pdf');
  assert.equal(result.type, 'application/pdf');
});

test('TC13 rejects an executable file type before scanning', async () => {
  await assert.rejects(readDocumentUpload(upload('MZ example', 'sample.exe', 'application/octet-stream')), { status: 400 });
});

test('rejects a mismatched document signature', async () => {
  await assert.rejects(readDocumentUpload(upload('ordinary text', 'sample.pdf', 'application/pdf')), { status: 400 });
});

test('TC14 rejects a file one byte over 4 MiB with status 413', async () => {
  await assert.rejects(readDocumentUpload(upload(new Uint8Array(4 * 1024 * 1024 + 1), 'sample.pdf', 'application/pdf')), { status: 413 });
});

test('rejects more than one file under the upload field', async () => {
  await assert.rejects(readDocumentUpload(upload('%PDF-1.7', 'sample.pdf', 'application/pdf', 2)), { status: 400 });
});

test('TC15 rejects a PDF filename containing a dot-dot sequence', async () => {
  await assert.rejects(readDocumentUpload(upload('%PDF-1.7', 'annual..pdf', 'application/pdf')), { status: 400 });
});
