import { isSameOrigin } from '../../../lib/origin';
import { readDocumentUpload } from '../../../lib/document-upload';
import {readBody, RequestError} from '../../../lib/request';
import {NextResponse as N} from 'next/server';import {identity,privileged,audit} from '../../../lib/privileged';import {createHash,randomUUID} from 'node:crypto';import {z} from 'zod';
export const runtime='nodejs';
const fail=(status:number)=>N.json({error:'Document request failed'},{status});
const bucket='employee-documents';
export async function GET(r:Request){try{const c=await identity();if(!c)return fail(401);const id=new URL(r.url).searchParams.get('id');if(!id){const {data,error}=await c.s.from('documents').select('id,original_name,size_bytes,scan_status,created_at').order('created_at',{ascending:false}).limit(100);return error?fail(500):N.json(data)}if(!z.string().uuid().safeParse(id).success)return fail(400);const {data:d}=await c.s.from('documents').select('*').eq('id',id).single();if(!d||d.scan_status!=='clean')return fail(404);const {data,error}=await privileged().storage.from(bucket).download(d.storage_key);if(error||!data)return fail(404);const bytes=Buffer.from(await data.arrayBuffer());if(createHash('sha256').update(bytes).digest('hex')!==d.sha256){await audit(c.user.id,'document_integrity','denied');return fail(409)}await audit(c.user.id,'document_download','success');return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="document"','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}})}catch(error){return fail(error instanceof RequestError?error.status:503)}}
export async function POST(request: Request) {
  let actor: string | null = null;
  try {
    const context = await identity();
    if (!context) return fail(401);
    actor = context.user.id;
    if (!isSameOrigin(request)) {
      await audit(actor, 'authorization_denied', 'denied');
      return fail(403);
    }
    const db = privileged();
    const limit = await db.rpc('securestaff_take_upload_slot', { actor });
    if (limit.error) {
      await audit(actor, 'document_rate_limit', 'error');
      return fail(503);
    }
    if (limit.data !== true) {
      await audit(actor, 'document_rate_limit', 'denied');
      return N.json({ error: 'Too many upload attempts' }, { status: 429, headers: { 'Retry-After': '60' } });
    }

    const { contents, name, type } = await readDocumentUpload(request);
    const scanner = process.env.MALWARE_SCANNER_URL;
    const token = process.env.MALWARE_SCANNER_TOKEN;
    const url = scanner ? URL.parse(scanner) : null;
    if (!url || url.protocol !== 'https:' || url.username || url.password || !token) {
      await audit(actor, 'malware_scan', 'error');
      return fail(503);
    }
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array(contents),
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
    }).catch(() => null);
    const verdict = response?.ok
      ? await readBody(response, 1024).then(value => z.strictObject({ clean: z.boolean() })
        .parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(value)))).catch(() => null)
      : null;
    if (!verdict) {
      await audit(actor, 'malware_scan', 'error');
      return fail(503);
    }
    if (!verdict.clean) {
      await audit(actor, 'malware_scan', 'denied');
      return fail(422);
    }

    const key = actor + '/' + randomUUID();
    const upload = await db.storage.from(bucket).upload(key, contents, { contentType: type, upsert: false });
    if (upload.error) {
      await audit(actor, 'document_upload', 'error');
      return fail(503);
    }
    const { error } = await db.from('documents').insert({
      owner_id: actor, storage_key: key, original_name: name,
      sha256: createHash('sha256').update(contents).digest('hex'),
      size_bytes: contents.length, scan_status: 'clean',
    });
    if (error) {
      const cleanup = await db.storage.from(bucket).remove([key]);
      if (cleanup.error) await audit(actor, 'document_cleanup', 'error');
      await audit(actor, 'document_upload', 'error');
      return fail(503);
    }
    await audit(actor, 'document_upload', 'success');
    return N.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (actor) await audit(actor, error instanceof RequestError ? 'document_rejected' : 'document_upload',
      error instanceof RequestError ? 'denied' : 'error');
    return fail(error instanceof RequestError ? error.status : 503);
  }
}
export async function DELETE(request: Request) {
  try {
    const context = await identity();
    if (!context) return fail(401);
    if (!isSameOrigin(request)) return fail(403);

    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'));
    if (!id.success) return fail(400);
    const db = privileged();
    const { data: document, error } = await db.from('documents')
      .select('id,owner_id,storage_key').eq('id', id.data).maybeSingle();
    if (error) return fail(503);
    if (!document || (document.owner_id !== context.user.id && !context.admin)) {
      await audit(context.user.id, 'document_delete', 'denied');
      return fail(404);
    }

    // Block new downloads while removing the object. If either service fails,
    // keep the metadata and key so the deletion can be retried.
    const blocked = await db.from('documents').update({ scan_status: 'blocked' }).eq('id', document.id);
    if (blocked.error) return fail(503);
    const removed = await db.storage.from(bucket).remove([document.storage_key]);
    if (removed.error) return fail(503);
    const deleted = await db.from('documents').delete().eq('id', document.id);
    if (deleted.error) return fail(503);

    await audit(context.user.id, 'document_delete', 'success');
    return new Response(null, { status: 204 });
  } catch {
    return fail(503);
  }
}
