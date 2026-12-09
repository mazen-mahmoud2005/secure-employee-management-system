export class RequestError extends Error {
  readonly status: number;

  constructor(status: number) {
    super('Invalid request');
    this.status = status;
  }
}

export async function readBody(request: Request | Response, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const declared = request.headers.get('content-length');
  if (declared !== null && !/^[0-9]+$/.test(declared)) throw new RequestError(400);
  if (declared !== null && Number(declared) > limit) throw new RequestError(413);
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400);

  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        void reader.cancel().catch(() => {});
        throw new RequestError(413);
      }
      if (value.byteLength) chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

export async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') throw new RequestError(415);
  const bytes = await readBody(request, 16_384);
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new RequestError(400);
  }
}
