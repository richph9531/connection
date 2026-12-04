-- Trigger list privacy tests. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

create or replace function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create or replace function pg_temp.logout() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

insert into public.invites (code) values ('TRIGGERS-A'), ('TRIGGERS-B');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000007aa', 'ta@test.dev', '{"invite_code":"TRIGGERS-A"}'),
  ('00000000-0000-0000-0000-0000000007bb', 'tb@test.dev', '{"invite_code":"TRIGGERS-B"}');
update public.profiles set display_name = 'Trigger A', recovery_start_date = current_date - 3
  where id = '00000000-0000-0000-0000-0000000007aa';
update public.profiles set display_name = 'Trigger B', recovery_start_date = current_date - 3, role = 'moderator'
  where id = '00000000-0000-0000-0000-0000000007bb';

select pg_temp.login_as('00000000-0000-0000-0000-0000000007aa');
select lives_ok(
  $$ insert into public.member_triggers (user_id, triggers) values (auth.uid(), '{stress,"Social media"}') $$,
  'members can save their own trigger list'
);
select lives_ok(
  $$ insert into public.member_triggers (user_id, triggers) values (auth.uid(), '{"Social media"}')
     on conflict (user_id) do update set triggers = excluded.triggers $$,
  'members can change their own trigger list'
);
select is((select triggers from public.member_triggers), '{"Social media"}'::text[], 'the change is saved');
select throws_ok(
  $$ insert into public.member_triggers (user_id, triggers)
     values (auth.uid(), array(select 'Trigger ' || g from generate_series(1, 31) g))
     on conflict (user_id) do update set triggers = excluded.triggers $$,
  '23514', null, 'a trigger list is limited to 30 entries'
);

-- Member B is a moderator, and still cannot see or change A's list.
select pg_temp.login_as('00000000-0000-0000-0000-0000000007bb');
select is((select count(*)::int from public.member_triggers), 0, 'other members, even moderators, cannot read a trigger list');
select throws_ok(
  $$ insert into public.member_triggers (user_id, triggers) values ('00000000-0000-0000-0000-0000000007aa', '{boredom}') $$,
  '42501', null, 'members cannot create a list for someone else'
);
update public.member_triggers set triggers = '{boredom}' where user_id = '00000000-0000-0000-0000-0000000007aa';
select pg_temp.logout();
select is(
  (select triggers from public.member_triggers where user_id = '00000000-0000-0000-0000-0000000007aa'),
  '{"Social media"}'::text[], 'members cannot change someone else''s list'
);

set local role anon;
select throws_ok($$ select count(*) from public.member_triggers $$, '42501', null, 'anonymous visitors cannot read trigger lists');
reset role;

delete from auth.users where id = '00000000-0000-0000-0000-0000000007aa';
select is((select count(*)::int from public.member_triggers), 0, 'deleting an account deletes its trigger list');

select * from finish();
rollback;
