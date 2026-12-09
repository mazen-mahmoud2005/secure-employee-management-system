begin;
set local role service_role;
do $verify$
declare dept uuid; person uuid;
begin
 insert into public.departments(name) values ('SecureStaff rollback fixture ' || gen_random_uuid()) returning id into dept;
 insert into public.employees(department_id, full_name, position) values (dept,'Fictional Fixture','Coordinator') returning id into person;
 begin
  delete from public.departments where id=dept;
  raise exception 'referenced department deletion did not fail';
 exception when foreign_key_violation then null;
 end;
 update public.employees set position='Supervisor' where id=person;
 if not exists (select 1 from public.employees where id=person and position='Supervisor') then raise exception 'employee update missing'; end if;
 update public.departments set name='SecureStaff rollback rename ' || dept where id=dept;
 if not exists (select 1 from public.departments where id=dept and name='SecureStaff rollback rename ' || dept) then raise exception 'department update missing'; end if;
 delete from public.employees where id=person;
 delete from public.departments where id=dept;
 if exists (select 1 from public.departments where id=dept) or exists (select 1 from public.employees where id=person) then raise exception 'fixture deletion failed'; end if;
end $verify$;
rollback;
