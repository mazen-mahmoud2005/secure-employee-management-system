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
