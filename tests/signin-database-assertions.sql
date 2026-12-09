do $$
declare key_a text := repeat('a',64); key_b text := repeat('b',64);
begin
 if has_function_privilege('anon','public.securestaff_take_signin_slot(text)','execute') or has_function_privilege('authenticated','public.securestaff_take_signin_slot(text)','execute') then raise exception 'public privilege'; end if;
 for i in 1..8 loop
  if not public.securestaff_take_signin_slot(key_a) then raise exception 'early denial'; end if;
 end loop;
 if public.securestaff_take_signin_slot(key_a) then raise exception 'ninth attempt allowed'; end if;
 if not public.securestaff_take_signin_slot(key_b) then raise exception 'distinct account denied'; end if;
 update private.signin_limits set window_start=window_start-interval '5 minutes' where target_key=key_a;
 if not public.securestaff_take_signin_slot(key_a) then raise exception 'window did not reset'; end if;
end $$;
