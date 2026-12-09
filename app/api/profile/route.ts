import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isSameOrigin } from '../../../lib/origin';
import { audit, identity } from '../../../lib/privileged';
import { readJson, RequestError } from '../../../lib/request';

const profileFields = z.strictObject({ display_name: z.string().trim().min(1).max(100) });
const failure = (status: number) => NextResponse.json({ error: 'Profile request failed' }, { status });

export async function GET() {
  try {
    const context = await identity();
    if (!context) return failure(401);
    const { data, error } = await context.s.from('profiles')
      .select('display_name,role').eq('user_id', context.user.id).maybeSingle();
    if (error) return failure(503);
    return data ? NextResponse.json(data) : failure(404);
  } catch {
    return failure(503);
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await identity();
    if (!context) return failure(401);
    if (!isSameOrigin(request)) {
      await audit(context.user.id, 'authorization_denied', 'denied');
      return failure(403);
    }
    const fields = profileFields.parse(await readJson(request));
    const { data, error } = await context.s.from('profiles')
      .update(fields).eq('user_id', context.user.id).select('user_id').maybeSingle();
    if (error) return failure(503);
    if (!data) return failure(404);
    await audit(context.user.id, 'profile_update', 'success');
    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error instanceof RequestError ? error.status : error instanceof z.ZodError ? 400 : 503);
  }
}
