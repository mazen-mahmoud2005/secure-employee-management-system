import { isSameOrigin } from '../../../lib/origin';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { audit, identity, privileged } from '../../../lib/privileged';
import { readJson, RequestError } from '../../../lib/request';

const changeRole = z.strictObject({ user_id: z.uuid(), role: z.enum(['admin', 'employee']) });
const failure = (status: number) => NextResponse.json({ error: 'Account request failed' }, { status });

export async function GET() {
  try {
    const context = await identity();
    if (!context) return failure(401);
    if (!context.admin) {
      await audit(context.user.id, 'authorization_denied', 'denied');
      return failure(403);
    }
    const { data, error } = await privileged().from('profiles')
      .select('user_id, display_name, role').order('display_name').order('user_id').limit(100);
    return error ? failure(503) : NextResponse.json({ accounts: data, currentUser: context.user.id });
  } catch {
    return failure(503);
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await identity();
    if (!context) return failure(401);
    if (!context.admin || !isSameOrigin(request)) {
      await audit(context.user.id, 'authorization_denied', 'denied');
      return failure(403);
    }
    const result = changeRole.safeParse(await readJson(request));
    if (!result.success) return failure(400);
    const { data, error } = await privileged().rpc('securestaff_change_role', {
      actor: context.user.id,
      target: result.data.user_id,
      new_role: result.data.role,
    });
    if (error) return failure(503);
    if (data !== true) await audit(context.user.id, 'account_role_changed', 'denied');
    return data === true ? NextResponse.json({ ok: true }) : failure(403);
  } catch (error) {
    return failure(error instanceof RequestError ? error.status : 503);
  }
}
