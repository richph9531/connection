-- Recovery journey tests: member_recovery is private to its owner, and partner_recovery() returns numbers only.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

create or replace function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create or replace function pg_temp.logout() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

insert into public.invites (code) values ('REC-ANN'), ('REC-BO'), ('REC-CY'), ('REC-DI'), ('REC-ED');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000009a1', 'ra@test.dev', '{"invite_code":"REC-ANN"}'),
  ('00000000-0000-0000-0000-0000000009b1', 'rb@test.dev', '{"invite_code":"REC-BO"}'),
  ('00000000-0000-0000-0000-0000000009c1', 'rc@test.dev', '{"invite_code":"REC-CY"}'),
  ('00000000-0000-0000-0000-0000000009d1', 'rd@test.dev', '{"invite_code":"REC-DI"}'),
  ('00000000-0000-0000-0000-0000000009e1', 're@test.dev', '{"invite_code":"REC-ED"}');
update public.profiles set display_name = 'Rec Ann' where id = '00000000-0000-0000-0000-0000000009a1';
update public.profiles set display_name = 'Rec Bo' where id = '00000000-0000-0000-0000-0000000009b1';
update public.profiles set display_name = 'Rec Cy', role = 'moderator' where id = '00000000-0000-0000-0000-0000000009c1';
update public.profiles set display_name = 'Rec Di' where id = '00000000-0000-0000-0000-0000000009d1';
update public.profiles set display_name = 'Rec Ed' where id = '00000000-0000-0000-0000-0000000009e1';

insert into public.partnerships (requester_id, partner_id, status) values
  ('00000000-0000-0000-0000-0000000009a1', '00000000-0000-0000-0000-0000000009b1', 'active'),
  ('00000000-0000-0000-0000-0000000009a1', '00000000-0000-0000-0000-0000000009d1', 'pending'),
  ('00000000-0000-0000-0000-0000000009a1', '00000000-0000-0000-0000-0000000009e1', 'ended');

-- Ann: journey 30 days, last fall entered 10 days ago, plus a "not clean" check-in 3 days ago (a fall) and one
-- before her journey started (ignored). Falls are -10 and -3, so the streaks are 19, 6 and a current 3.
insert into public.check_ins (user_id, date, clean, mood, urge_level, note, share_with_partner) values
  ('00000000-0000-0000-0000-0000000009a1', current_date - 3, false, 2, 8, 'ann private fall note', false),
  ('00000000-0000-0000-0000-0000000009a1', current_date - 20, true, 4, 1, 'ann clean', true),
  ('00000000-0000-0000-0000-0000000009a1', current_date - 40, false, 2, 7, 'before the journey', true);

-- The privilege model.
select ok(
  not has_table_privilege('anon', 'public.member_recovery', 'select'), 'anon has no access to member_recovery'
);
select ok(
  not has_table_privilege('authenticated', 'public.member_recovery', 'delete'),
  'members have no delete grant on member_recovery'
);
select is(
  (select relrowsecurity from pg_class where oid = 'public.member_recovery'::regclass), true,
  'member_recovery has row level security'
);

-- Ann saves her own dates.
select pg_temp.login_as('00000000-0000-0000-0000-0000000009a1');
select lives_ok(
  $$ insert into public.member_recovery (journey_start, last_fall_date)
     values (current_date - 30, current_date - 10) $$,
  'members can create their own recovery row (user_id defaults to them)'
);
select is((select count(*)::int from public.member_recovery), 1, 'members read their own recovery row');
select lives_ok(
  $$ update public.member_recovery set last_fall_date = null where user_id = auth.uid() $$,
  'members can clear their last fall'
);
select is(
  (select last_fall_date from public.member_recovery where user_id = auth.uid()), null::date,
  'a blank last fall is saved as null'
);
select lives_ok(
  $$ update public.member_recovery set last_fall_date = current_date - 10 where user_id = auth.uid() $$,
  'members can set their last fall'
);
select throws_ok(
  $$ update public.member_recovery set journey_start = current_date + 2 where user_id = auth.uid() $$,
  '23514', null, 'the journey start cannot be in the future'
);
select throws_ok(
  $$ update public.member_recovery set last_fall_date = current_date + 2 where user_id = auth.uid() $$,
  '23514', null, 'the last fall cannot be in the future'
);
select throws_ok(
  $$ update public.member_recovery set last_fall_date = current_date - 31 where user_id = auth.uid() $$,
  '23514', null, 'the last fall cannot be before the journey start'
);
select throws_ok(
  $$ insert into public.member_recovery (user_id, journey_start) values ('00000000-0000-0000-0000-0000000009c1', current_date) $$,
  '42501', null, 'members cannot create a recovery row for someone else'
);
select throws_ok(
  $$ update public.member_recovery set user_id = '00000000-0000-0000-0000-0000000009c1' $$,
  '42501', null, 'members cannot hand their recovery row to someone else'
);
select throws_ok(
  $$ delete from public.member_recovery $$, '42501', null, 'members cannot delete their recovery row'
);
select is(
  (select count(*)::int from public.partner_recovery('00000000-0000-0000-0000-0000000009a1')), 0,
  'members get nothing from partner_recovery() about themselves'
);

-- Bo (Ann's active partner) cannot read or change her dates, but sees her numbers.
select pg_temp.login_as('00000000-0000-0000-0000-0000000009b1');
select lives_ok(
  $$ insert into public.member_recovery (journey_start) values (current_date - 5) $$,
  'another member can create their own row'
);
select is(
  (select count(*)::int from public.member_recovery where user_id = '00000000-0000-0000-0000-0000000009a1'), 0,
  'active partners cannot read journey dates'
);
update public.member_recovery set journey_start = current_date, last_fall_date = current_date
  where user_id = '00000000-0000-0000-0000-0000000009a1';
select results_eq(
  $$ select journey_days, current_streak, best_streak from public.partner_recovery('00000000-0000-0000-0000-0000000009a1') $$,
  $$ values (30, 3, 19) $$,
  'active partners see journey length, current streak and best streak (falls from the entered date and check-ins)'
);
select is(
  pg_get_function_result('public.partner_recovery(uuid)'::regprocedure),
  'TABLE(journey_days integer, current_streak integer, best_streak integer)',
  'partner_recovery returns whole numbers only, never dates or notes'
);
select is(
  (select count(*)::int from public.partner_recovery('00000000-0000-0000-0000-0000000009c1')), 0,
  'partner_recovery returns nothing for a member who is not a partner'
);

-- Cy (moderator) has no extra access.
select pg_temp.login_as('00000000-0000-0000-0000-0000000009c1');
select is((select count(*)::int from public.member_recovery), 0, 'moderators cannot read members'' journey dates');
select is(
  (select count(*)::int from public.partner_recovery('00000000-0000-0000-0000-0000000009a1')), 0,
  'moderators cannot use partner_recovery() on non-partners'
);

-- Pending and ended partners get nothing.
select pg_temp.login_as('00000000-0000-0000-0000-0000000009d1');
select is(
  (select count(*)::int from public.partner_recovery('00000000-0000-0000-0000-0000000009a1')), 0,
  'pending partners get no recovery numbers'
);
select pg_temp.login_as('00000000-0000-0000-0000-0000000009e1');
select is(
  (select count(*)::int from public.partner_recovery('00000000-0000-0000-0000-0000000009a1')), 0,
  'ended partners get no recovery numbers'
);

-- Nobody else changed Ann's dates.
select pg_temp.logout();
select results_eq(
  $$ select journey_start, last_fall_date from public.member_recovery where user_id = '00000000-0000-0000-0000-0000000009a1' $$,
  $$ values (current_date - 30, current_date - 10) $$,
  'other members cannot change someone''s journey dates'
);

-- Signed-out visitors have no access.
set local role anon;
select throws_ok($$ select count(*) from public.member_recovery $$, '42501', null, 'anonymous visitors cannot read recovery rows');
select throws_ok(
  $$ select * from public.partner_recovery('00000000-0000-0000-0000-0000000009a1') $$,
  '42501', null, 'anonymous visitors cannot call partner_recovery()'
);
reset role;

-- Deleting an account removes the recovery row.
select pg_temp.login_as('00000000-0000-0000-0000-0000000009b1');
select lives_ok($$ select public.delete_my_account() $$, 'a member can delete their account');
select pg_temp.logout();
select is(
  (select count(*)::int from public.member_recovery where user_id = '00000000-0000-0000-0000-0000000009b1'), 0,
  'deleting an account removes the recovery row'
);
select is(
  (select count(*)::int from public.member_recovery where user_id = '00000000-0000-0000-0000-0000000009a1'), 1,
  'deleting one account leaves other members'' rows alone'
);

select * from finish();
rollback;
