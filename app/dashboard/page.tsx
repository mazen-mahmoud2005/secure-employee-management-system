import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import Portal from './portal';
import '../preview/preview.css';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  const client = await supabase();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await client.from('profiles').select('display_name,role').eq('user_id', user.id).single();
  if (!profile) redirect('/login?status=error');

  const admin = profile.role === 'admin';
  const { data, error } = admin ? await client.rpc('securestaff_department_totals') : { data: null, error: null };

  return <Portal admin={admin} name={profile.display_name || user.email || 'Employee'} departmentTotals={error ? null : data} />;
}
