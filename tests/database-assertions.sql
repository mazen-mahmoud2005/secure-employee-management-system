-- Run inside a transaction after loading the hardening migration. Roll back after verification.
do $verify$
declare fictional_user uuid := gen_random_uuid();
begin
if has_table_privilege('authenticated','public.employees','INSERT, UPDATE, DELETE')
or has_table_privilege('authenticated','public.departments','INSERT, UPDATE, DELETE') then raise exception 'direct writes still granted'; end if;
if has_function_privilege('authenticated','public.securestaff_change_role(uuid,uuid,text)','EXECUTE')
or has_function_privilege('authenticated','public.securestaff_take_upload_slot(uuid)','EXECUTE') then raise exception 'function grant too broad'; end if;
if not has_function_privilege('service_role','public.securestaff_change_role(uuid,uuid,text)','EXECUTE')
or not has_function_privilege('service_role','public.securestaff_take_upload_slot(uuid)','EXECUTE') then raise exception 'missing server role grant'; end if;
insert into auth.users(id) values (fictional_user);
for attempt in 1..5 loop
 if not public.securestaff_take_upload_slot(fictional_user) then raise exception 'early limit'; end if;
end loop;
if public.securestaff_take_upload_slot(fictional_user) then raise exception 'sixth request allowed'; end if;
update private.document_upload_limits set window_start = window_start - interval '1 minute' where user_id = fictional_user;
if not public.securestaff_take_upload_slot(fictional_user) then raise exception 'window did not reset'; end if;
end $verify$;
