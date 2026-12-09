import {createClient} from '@supabase/supabase-js';import {supabase} from './supabase';
export function privileged(){const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY;if(!url||!key)throw Error('Server configuration unavailable');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})}
export async function identity(){const s=await supabase();const {data:{user}}=await s.auth.getUser();if(!user)return null;const {data:p}=await s.from('profiles').select('role').eq('user_id',user.id).single();if(!p)return null;return {s,user,admin:p.role==='admin'}}

export async function audit(actor_id: string | null, event_type: string, outcome: 'success' | 'denied' | 'error') {
  try {
    const { error } = await privileged().from('security_logs')
      .insert({ actor_id, event_type, outcome }).abortSignal(AbortSignal.timeout(1500));
    if (!error) return;
  } catch {
    // Keep the original response even if the audit store is unavailable.
  }
  console.error('Security audit storage unavailable', { event_type, outcome });
}
