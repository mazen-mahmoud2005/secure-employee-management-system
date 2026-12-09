import { NextResponse } from 'next/server';
import { audit, identity } from '../../../lib/privileged';

export async function GET() {
  try {
    const context = await identity();
    if (!context) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!context.admin) {
      await audit(context.user.id, 'authorization_denied', 'denied');
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const { data, error } = await context.s.from('security_logs')
      .select('id,actor_id,event_type,outcome,created_at')
      .order('created_at', { ascending: false }).limit(100);
    if (!error) return NextResponse.json(data);
  } catch {
    // Keep provider errors out of the response.
  }
  return NextResponse.json({ error: 'Unavailable' }, { status: 503 });
}
