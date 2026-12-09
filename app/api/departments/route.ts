import { isSameOrigin } from '../../../lib/origin';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { audit, identity, privileged } from '../../../lib/privileged';
import { readJson, RequestError } from '../../../lib/request';

const fields = z.object({ name: z.string().trim().min(1).max(100) }).strict();
const identifier = z.object({ id: z.string().uuid() }).strict();
const fail = (status: number) =>
  NextResponse.json({ error: 'Department request could not be completed' }, { status });

export async function GET() {
  try {
    const context = await identity();
    if (!context) return fail(401);
    const { data, error } = await context.s.from('departments').select('id,name').order('name').limit(100);
    return error ? fail(503) : NextResponse.json(data);
  } catch {
    return fail(503);
  }
}

async function change(request: Request, method: 'POST' | 'PATCH' | 'DELETE') {
  try {
    const context = await identity();
    if (!context) return fail(401);
    if (!context.admin || !isSameOrigin(request)) {
      await audit(context.user.id, 'authorization_denied', 'denied');
      return fail(403);
    }
    const body = await readJson(request);
    const departments = privileged().from('departments');
    if (method === 'POST') {
      const { error } = await departments.insert(fields.parse(body));
      if (!error) await audit(context.user.id, 'department_create', 'success');
      return error ? fail(error.code === '23505' ? 409 : 503) : NextResponse.json({ ok: true }, { status: 201 });
    }
    const result = method === 'PATCH' ? fields.merge(identifier).parse(body) : identifier.parse(body);
    const mutation = 'name' in result
      ? departments.update({ name: result.name }).eq('id', result.id)
      : departments.delete().eq('id', result.id);
    const { data, error } = await mutation.select('id').maybeSingle();
    if (error) return fail(['23505', '23503'].includes(error.code) ? 409 : 503);
    if (data) await audit(context.user.id, method === 'PATCH' ? 'department_update' : 'department_delete', 'success');
    return data ? NextResponse.json({ ok: true }) : fail(404);
  } catch (error) {
    if (error instanceof RequestError) return fail(error.status);
    return fail(error instanceof z.ZodError ? 400 : 503);
  }
}

export const POST = (request: Request) => change(request, 'POST');
export const PATCH = (request: Request) => change(request, 'PATCH');
export const DELETE = (request: Request) => change(request, 'DELETE');
