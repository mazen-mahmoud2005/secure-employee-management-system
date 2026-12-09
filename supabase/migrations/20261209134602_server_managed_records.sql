-- Apply after securestaff_foundation. Employee and department mutations
-- go through the server so validation and salary encryption always run.
revoke insert, update, delete on public.employees, public.departments
  from public, anon, authenticated;
drop policy if exists employee_admin_write on public.employees;
drop policy if exists department_admin_write on public.departments;
grant select, insert, update, delete on public.employees, public.departments to service_role;

-- Serialize role changes and recheck the actor inside the transaction.
create function public.securestaff_change_role(actor uuid, target uuid, new_role text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(31982271);
  if actor = target or new_role not in ('admin', 'employee')
    or not exists (select 1 from public.profiles where user_id = actor and role = 'admin') then
    return false;
  end if;
  update public.profiles set role = new_role where user_id = target;
  if not found then return false; end if;
  insert into public.security_logs(actor_id,event_type,outcome)
    values(actor,'account_role_changed','success');
  return true;
end;
$$;
revoke all on function public.securestaff_change_role(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.securestaff_change_role(uuid, uuid, text) to service_role;

-- A single bounded state row per authenticated account across app instances.
create table private.document_upload_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  attempts integer not null check (attempts between 1 and 5)
);
alter table private.document_upload_limits enable row level security;

create function public.securestaff_take_upload_slot(actor uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  opened_at timestamptz := pg_catalog.date_trunc('minute', pg_catalog.clock_timestamp());
begin
  insert into private.document_upload_limits(user_id, window_start, attempts)
    values(actor, opened_at, 1)
  on conflict (user_id) do update
  set window_start = opened_at,
      attempts = case when document_upload_limits.window_start < opened_at
                      then 1 else document_upload_limits.attempts + 1 end
  where document_upload_limits.window_start < opened_at
     or (document_upload_limits.window_start = opened_at and document_upload_limits.attempts < 5);
  return found;
end;
$$;
revoke all on function public.securestaff_take_upload_slot(uuid) from public, anon, authenticated;
grant execute on function public.securestaff_take_upload_slot(uuid) to service_role;
create function public.securestaff_department_totals()
returns table(department_id uuid, department_name text, employee_count bigint)
language sql stable security invoker set search_path = '' as $$
  select e.department_id, coalesce(d.name, 'Unassigned'), count(*)
  from public.employees e
  left join public.departments d on d.id = e.department_id
  group by e.department_id, d.name
  order by count(*) desc, coalesce(d.name, 'Unassigned'), e.department_id;
$$;
revoke all on function public.securestaff_department_totals() from public, anon, authenticated;
grant execute on function public.securestaff_department_totals() to authenticated;
