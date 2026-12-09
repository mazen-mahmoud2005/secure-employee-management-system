import {NextResponse} from 'next/server';
import {identity,audit} from '../../../lib/privileged';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(){
 try{
 const c=await identity();if(!c)return reply({error:'Authentication required'},401);
 if(!c.admin){await audit(c.user.id,'report_access','denied');return reply({error:'Access denied'},403);}
 const [employees,departments,totals]=await Promise.all([
 c.s.from('employees').select('id',{count:'exact',head:true}),
 c.s.from('departments').select('id',{count:'exact',head:true}),
 c.s.rpc('securestaff_department_totals')]);
 if(employees.error||departments.error||totals.error)return reply({error:'Report unavailable'},503);
 await audit(c.user.id,'report_access','success');
 return reply({employees:employees.count??0,departments:departments.count??0,departmentTotals:totals.data,generatedAt:new Date().toISOString()});
 }catch{return reply({error:'Report unavailable'},503);}
}
