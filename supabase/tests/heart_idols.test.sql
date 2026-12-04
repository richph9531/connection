-- Heart idol tests. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

create or replace function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create or replace function pg_temp.logout() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

insert into public.invites (code) values ('HEART-A'), ('HEART-B');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000008aa', 'ha@test.dev', '{"invite_code":"HEART-A"}'),
  ('00000000-0000-0000-0000-0000000008bb', 'hb@test.dev', '{"invite_code":"HEART-B"}');
update public.profiles set display_name = 'Heart A', recovery_start_date = current_date - 3
  where id = '00000000-0000-0000-0000-0000000008aa';
update public.profiles set display_name = 'Heart B', recovery_start_date = current_date - 3
  where id = '00000000-0000-0000-0000-0000000008bb';
insert into public.partnerships (requester_id, partner_id, status)
  values ('00000000-0000-0000-0000-0000000008aa', '00000000-0000-0000-0000-0000000008bb', 'active');

select pg_temp.login_as('00000000-0000-0000-0000-0000000008aa');
select lives_ok(
  $$ insert into public.check_ins (user_id, date, clean, mood, urge_level, heart_idols, note)
     values (auth.uid(), current_date, true, 4, 2, '{fear,self_reward}', 'private') $$,
  'members can record heart idols'
);
select throws_ok(
  $$ insert into public.check_ins (user_id, date, clean, mood, urge_level, heart_idols)
     values (auth.uid(), current_date - 1, true, 4, 2, '{greed}') $$,
  '23514', null, 'only the fixed heart idols can be saved'
);
insert into public.check_ins (user_id, date, clean, mood, urge_level) values (auth.uid(), current_date - 2, true, 3, 1);
select is(
  (select heart_idols from public.check_ins where date = current_date - 2), '{}'::text[],
  'check-ins without heart idols default to none'
);

select pg_temp.login_as('00000000-0000-0000-0000-0000000008bb');
select is(
  (select heart_idols from public.partner_check_ins('00000000-0000-0000-0000-0000000008aa') where date = current_date),
  '{fear,self_reward}'::text[], 'partners see heart idols on shared check-ins'
);
select pg_temp.logout();

set local role anon;
select throws_ok(
  $$ select * from public.partner_check_ins('00000000-0000-0000-0000-0000000008aa') $$,
  '42501', null, 'anonymous visitors cannot call partner_check_ins'
);
reset role;

select * from finish();
rollback;
