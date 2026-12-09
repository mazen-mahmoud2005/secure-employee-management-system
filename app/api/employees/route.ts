import { isSameOrigin } from '../../../lib/origin';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { employeeFields } from '../../../lib/employee-fields';
import { encryptSalary } from '../../../lib/crypto';
import { audit, identity, privileged } from '../../../lib/privileged';
import { readJson, RequestError } from '../../../lib/request';

const identifier = z.strictObject({ id: z.uuid() });
const listing = z.strictObject({
  page: z.coerce.number().int().min(0).max(999),
  q: z.string().trim().max(100),
  department: z.uuid().or(z.literal('')),
  order: z.enum(['ascending', 'descending']),
});
const pageSize = 10;
const employeeColumns = 'id,full_name,position,department_id,user_id';
const failure = (status: number) =>
  NextResponse.json({ error: 'Employee request could not be completed' }, { status });

export async function GET(request: Request) {
  try {
    const context = await identity();
    if (!context) return failure(401);
    const params = new URL(request.url).searchParams;
    if (!params.has('page')) {
      const { data, error } = await context.s.from('employees')
        .select(employeeColumns).order('full_name').limit(100);
      return error ? failure(503) : NextResponse.json(data);
    }

    const options = listing.safeParse({
      page: params.get('page'),
      q: params.get('q') ?? '',
      department: params.get('department') ?? '',
      order: params.get('order') ?? 'ascending',
    });
    if (!options.success) return failure(400);
    const { page, q, department, order } = options.data;
    let query = context.s.from('employees').select(employeeColumns, { count: 'exact' });
    if (department) query = query.eq('department_id', department);
    if (q) {
      const literal = q.replace(/[\\%_*]/g, character => '\\' + character);
      query = query.ilike('full_name', '%' + literal + '%');
    }
    const { data, count, error } = await query.order('full_name', { ascending: order === 'ascending' })
      .order('id').range(page * pageSize, (page + 1) * pageSize - 1);
    return error ? failure(503) : NextResponse.json({ records: data, total: count ?? 0 });
  } catch {
    return failure(503);
  }
}

async function mutate(request: Request, method: 'POST' | 'PATCH' | 'DELETE') {
  try {
    const context = await identity();
    if (!context) return failure(401);
    if (!context.admin || !isSameOrigin(request)) {
      await audit(context.user.id, 'authorization_denied', 'denied');
      return failure(403);
    }
    const body = await readJson(request);
    const employees = privileged().from('employees');
    if (method === 'DELETE') {
      const { id } = identifier.parse(body);
      const { error, data } = await employees.delete().eq('id', id).select('id').maybeSingle();
      if (error) return failure(503);
      await audit(context.user.id, 'employee_delete', data ? 'success' : 'denied');
      return data ? NextResponse.json({ ok: true }) : failure(404);
    }

    const values = method === 'PATCH' ? employeeFields.extend(identifier.shape).parse(body) : employeeFields.parse(body);
    const { salary, ...inputs } = values;
    const { id, ...record } = 'id' in inputs ? inputs : { ...inputs, id: undefined };
    if (method === 'POST' && salary === undefined) return failure(400);
    const employee = { ...record, ...(salary === undefined ? {} : { salary_ciphertext: encryptSalary(salary) }) };
    const mutation = typeof id === 'string'
      ? employees.update(employee).eq('id', id)
      : employees.insert(employee);
    const { data, error } = await mutation.select('id').maybeSingle();
    if (error) return failure(['23503', '23505'].includes(error.code) ? 409 : 503);
    if (!data) return failure(404);
    await audit(context.user.id, method === 'POST' ? 'employee_create' : 'employee_update', 'success');
    return NextResponse.json({ ok: true }, { status: method === 'POST' ? 201 : 200 });
  } catch (error) {
    if (error instanceof RequestError) return failure(error.status);
    return failure(error instanceof z.ZodError ? 400 : 503);
  }
}

export const POST = (request: Request) => mutate(request, 'POST');
export const PATCH = (request: Request) => mutate(request, 'PATCH');
export const DELETE = (request: Request) => mutate(request, 'DELETE');
