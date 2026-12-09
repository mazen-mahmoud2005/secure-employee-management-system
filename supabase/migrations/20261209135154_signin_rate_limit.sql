create table private.signin_limits (
  target_key text primary key check (target_key ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  attempts smallint not null check (attempts between 1 and 8)
);
alter table private.signin_limits enable row level security;
create index signin_limits_window_idx on private.signin_limits(window_start);

create function public.securestaff_take_signin_slot(account_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_window timestamptz := pg_catalog.date_bin('5 minutes', pg_catalog.clock_timestamp(), '2000-01-01 UTC'::timestamptz);
begin
  if account_key is null or account_key !~ '^[0-9a-f]{64}$' then return false; end if;
  delete from private.signin_limits where window_start < current_window - interval '5 minutes';
  insert into private.signin_limits(target_key,window_start,attempts)
    values(account_key,current_window,1)
  on conflict (target_key) do update
    set window_start=excluded.window_start,
        attempts=case when signin_limits.window_start < excluded.window_start then 1 else signin_limits.attempts+1 end
    where signin_limits.window_start < excluded.window_start
       or (signin_limits.window_start = excluded.window_start and signin_limits.attempts < 8);
  return found;
end;
$$;
revoke all on function public.securestaff_take_signin_slot(text) from public, anon, authenticated;
grant execute on function public.securestaff_take_signin_slot(text) to service_role;
