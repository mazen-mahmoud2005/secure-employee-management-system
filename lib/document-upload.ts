import { readBody, RequestError } from './request.ts';

const fileLimit = 4 * 1024 * 1024;
const requestLimit = 4_300_000;
const formats = {
  'application/pdf': { signature: Buffer.from('%PDF-'), extension: /^pdf$/i },
  'image/png': { signature: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), extension: /^png$/i },
  'image/jpeg': { signature: Buffer.from([255, 216, 255]), extension: /^jpe?g$/i },
};

export async function readDocumentUpload(request: Request) {
  const contentType = request.headers.get('content-type') ?? '';
  if (!/^multipart\/form-data\s*;/i.test(contentType)) throw new RequestError(415);
  const bytes = await readBody(request, requestLimit);
  const form = await new Response(bytes, { headers: { 'Content-Type': contentType } })
    .formData().catch(() => { throw new RequestError(400); });
  const files = form.getAll('file');
  const file = files[0];
  if (files.length !== 1 || !(file instanceof File) || !file.size) throw new RequestError(400);
  if (file.size > fileLimit) throw new RequestError(413);
  const extension = file.name.split('.').at(-1) ?? '';
  if (!/^[-a-zA-Z0-9_ .()]{1,180}\.(pdf|png|jpe?g)$/i.test(file.name) || file.name.includes('..')) {
    throw new RequestError(400);
  }
  const format = Object.hasOwn(formats, file.type) ? formats[file.type as keyof typeof formats] : undefined;
  if (!format || !format.extension.test(extension)) throw new RequestError(400);
  const contents = Buffer.from(await file.arrayBuffer());
  if (!contents.subarray(0, format.signature.length).equals(format.signature)) throw new RequestError(400);
  return { contents, name: file.name, type: file.type };
}
