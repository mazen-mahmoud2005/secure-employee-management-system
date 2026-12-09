import {NextResponse} from 'next/server';
import {z} from 'zod';
import {identity,privileged,audit} from '../../../lib/privileged';
import {decryptSalary} from '../../../lib/crypto';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(request:Request){
 try{
 const c=await identity();if(!c)return reply({error:'Authentication required'},401);
 const id=z.uuid().safeParse(new URL(request.url).searchParams.get('id'));if(!id.success)return reply({error:'Invalid record'},400);
 let query=privileged().from('employees').select('salary_ciphertext').eq('id',id.data);
 if(!c.admin)query=query.eq('user_id',c.user.id);
 const {data,error}=await query.maybeSingle();
 if(error)return reply({error:'Salary unavailable'},503);
 if(!data){await audit(c.user.id,'salary_access','denied');return reply({error:'Record unavailable'},404);}
 const salary=decryptSalary(data.salary_ciphertext);
 await audit(c.user.id,'salary_access','success');
 return reply({salary,currency:'EGP'});
 }catch{return reply({error:'Salary unavailable'},503);}
}
