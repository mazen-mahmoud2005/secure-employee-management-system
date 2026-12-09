import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import Portal from './portal';
import './workspace.css';



export async function Workspace({expectedRole}:{expectedRole?:'admin'|'employee'}) {
  const client = await supabase();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await client.from('profiles').select('display_name,role').eq('user_id', user.id).single();
  if (!profile) redirect('/login?status=error');

  if (profile.role !== 'admin' && profile.role !== 'employee') redirect('/unauthorized');
  if (expectedRole && profile.role !== expectedRole) redirect('/unauthorized');
  if (!expectedRole) redirect(profile.role === 'admin' ? '/admin/dashboard' : '/employee/dashboard');
  const admin = profile.role === 'admin';
  const { data, error } = admin ? await client.rpc('securestaff_department_totals') : { data: null, error: null };

  return <Portal admin={admin} name={profile.display_name || user.email || 'Employee'} departmentTotals={error ? null : data} />;
}
