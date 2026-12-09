begin;
insert into auth.users(id) values ('88fc9dfb-a4aa-411c-8a7d-5dbc056e228a'),('f3cec570-b37b-48d4-87dc-2af68c12c153');
update public.profiles set role='admin' where user_id='88fc9dfb-a4aa-411c-8a7d-5dbc056e228a';
set local role service_role;
do $$declare a uuid := '88fc9dfb-a4aa-411c-8a7d-5dbc056e228a'; e uuid := 'f3cec570-b37b-48d4-87dc-2af68c12c153'; begin
if public.securestaff_change_role(e,a,'employee') then raise exception 'non-admin allowed'; end if;
if public.securestaff_change_role(a,a,'employee') then raise exception 'self-demotion allowed'; end if;
if not public.securestaff_change_role(a,e,'admin') then raise exception 'promotion failed'; end if;
if not exists(select 1 from public.profiles where user_id=e and role='admin') then raise exception 'promotion not persisted'; end if;
if not public.securestaff_change_role(a,e,'employee') then raise exception 'demotion failed'; end if;
if not exists(select 1 from public.security_logs where actor_id=a and event_type='account_role_changed' and outcome='success') then raise exception 'role audit absent'; end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','f3cec570-b37b-48d4-87dc-2af68c12c153',true);
do $$begin
update public.profiles set display_name='Fictional Self' where user_id='f3cec570-b37b-48d4-87dc-2af68c12c153';
if not found then raise exception 'self profile was not updated'; end if;
update public.profiles set display_name='Unauthorized' where user_id='88fc9dfb-a4aa-411c-8a7d-5dbc056e228a';
if found then raise exception 'cross account update allowed'; end if;
if has_column_privilege(current_user,'public.profiles','role','update') then raise exception 'direct role writes allowed'; end if;
end$$;
rollback;
