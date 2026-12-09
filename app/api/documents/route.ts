import {readBody, RequestError} from '../../../lib/request';
import {NextResponse as N} from 'next/server';import {identity,privileged,audit} from '../../../lib/privileged';import {createHash,randomUUID} from 'node:crypto';import {z} from 'zod';
export const runtime='nodejs';
const fail=(status:number)=>N.json({error:'Document request failed'},{status});
const bucket='employee-documents';
function mime(b:Buffer){if(b.subarray(0,5).toString()==='%PDF-')return 'application/pdf';if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';return null}
export async function GET(r:Request){try{const c=await identity();if(!c)return fail(401);const id=new URL(r.url).searchParams.get('id');if(!id){const {data,error}=await c.s.from('documents').select('id,original_name,size_bytes,scan_status,created_at').order('created_at',{ascending:false}).limit(100);return error?fail(500):N.json(data)}if(!z.string().uuid().safeParse(id).success)return fail(400);const {data:d}=await c.s.from('documents').select('*').eq('id',id).single();if(!d||d.scan_status!=='clean')return fail(404);const {data,error}=await privileged().storage.from(bucket).download(d.storage_key);if(error||!data)return fail(404);const bytes=Buffer.from(await data.arrayBuffer());if(createHash('sha256').update(bytes).digest('hex')!==d.sha256){await audit(c.user.id,'document_integrity','denied');return fail(409)}await audit(c.user.id,'document_download','success');return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="document"','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}})}catch(error){return fail(error instanceof RequestError?error.status:503)}}
export async function POST(r:Request){try{const c=await identity();if(!c)return fail(401);if(r.headers.get('origin')!==new URL(r.url).origin)return fail(403);const db=privileged();const limit=await db.rpc('securestaff_take_upload_slot',{actor:c.user.id});if(limit.error)return fail(503);if(limit.data!==true)return N.json({error:'Too many upload attempts'},{status:429,headers:{'Retry-After':'60'}});const contentType=r.headers.get('content-type')||'';if(!/^multipart\/form-data\s*;/i.test(contentType))return fail(415);const bytes=await readBody(r,4300000);const form=await new Response(bytes,{headers:{'Content-Type':contentType}}).formData().catch(()=>{throw new RequestError(400)});const f=form.get('file');if(!(f instanceof File)||!f.size||f.size>4194304||!/^[-a-zA-Z0-9_ .()]{1,180}\.(pdf|png|jpe?g)$/i.test(f.name)||f.name.includes('..'))return fail(400);const b=Buffer.from(await f.arrayBuffer());const type=mime(b);if(!type||type!==f.type)return fail(400);const ext=f.name.split('.').pop()?.toLowerCase();if((type==='application/pdf'&&ext!=='pdf')||(type==='image/png'&&ext!=='png')||(type==='image/jpeg'&&!['jpg','jpeg'].includes(ext||'')))return fail(400);const scanner=process.env.MALWARE_SCANNER_URL,token=process.env.MALWARE_SCANNER_TOKEN;if(!scanner||!token){await audit(c.user.id,'malware_scan','error');return fail(503)}if(new URL(scanner).protocol!=='https:')return fail(503);const scan=await fetch(scanner,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/octet-stream'},body:new Uint8Array(b),signal:AbortSignal.timeout(10000),redirect:'error'}).catch(()=>null);if(!scan?.ok){await audit(c.user.id,'malware_scan','error');return fail(503)}const verdict=await readBody(scan,1024).then(value=>z.object({clean:z.boolean()}).strict().parse(JSON.parse(new TextDecoder().decode(value)))).catch(()=>null);if(!verdict){await audit(c.user.id,'malware_scan','error');return fail(503)}if(!verdict.clean){await audit(c.user.id,'malware_scan','denied');return fail(422)}const key=c.user.id+'/'+randomUUID();const up=await db.storage.from(bucket).upload(key,b,{contentType:type,upsert:false});if(up.error)return fail(503);const {error}=await db.from('documents').insert({owner_id:c.user.id,storage_key:key,original_name:f.name,sha256:createHash('sha256').update(b).digest('hex'),size_bytes:b.length,scan_status:'clean'});if(error){await db.storage.from(bucket).remove([key]);return fail(503)}await audit(c.user.id,'document_upload','success');return N.json({ok:true},{status:201})}catch(error){return fail(error instanceof RequestError?error.status:503)}}
export async function DELETE(request: Request) {
  try {
    const context = await identity();
    if (!context) return fail(401);
    if (request.headers.get('origin') !== new URL(request.url).origin) return fail(403);

    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('id'));
    if (!id.success) return fail(400);
    const db = privileged();
    const { data: document, error } = await db.from('documents')
      .select('id,owner_id,storage_key').eq('id', id.data).maybeSingle();
    if (error) return fail(503);
    if (!document || (document.owner_id !== context.user.id && !context.admin)) return fail(404);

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
