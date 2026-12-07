-- Menu "new" dots: nav_alerts() and mark_seen(). Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

create or replace function pg_temp.login_as(uid uuid) returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create or replace function pg_temp.logout() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;

insert into public.invites (code) values ('TEST-N-A'), ('TEST-N-B'), ('TEST-N-C');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000009a1', 'na@test.dev', '{"invite_code":"TEST-N-A"}'),
  ('00000000-0000-0000-0000-0000000009b2', 'nb@test.dev', '{"invite_code":"TEST-N-B"}'),
  ('00000000-0000-0000-0000-0000000009c3', 'nc@test.dev', '{"invite_code":"TEST-N-C"}');
-- A joined yesterday and moderates; B and C join today.
update public.profiles set display_name = 'Nav A', role = 'moderator', created_at = now() - interval '1 day'
  where id = '00000000-0000-0000-0000-0000000009a1';
update public.profiles set display_name = 'Nav B' where id = '00000000-0000-0000-0000-0000000009b2';
update public.profiles set display_name = 'Nav C' where id = '00000000-0000-0000-0000-0000000009c3';

select pg_temp.login_as('00000000-0000-0000-0000-0000000009b2');
insert into public.posts (author_id, body) values (auth.uid(), 'Hello from B');
select is((select community from public.nav_alerts()), false, 'a member''s own post does not dot Community');

select pg_temp.login_as('00000000-0000-0000-0000-0000000009a1');
select is((select community from public.nav_alerts()), true, 'a new post by someone else dots Community');
select is((select moderation from public.nav_alerts()), true, 'new members dot Moderation for moderators');
select is((select partner_request from public.nav_alerts()), false, 'no partner request yet');

select public.mark_seen('community');
select public.mark_seen('moderation');
select is((select community from public.nav_alerts()), false, 'opening Community clears its dot');
select is((select moderation from public.nav_alerts()), false, 'opening Moderation clears its dot');
select throws_ok($$ select public.mark_seen('streak') $$, '23514', null, 'only known sections can be marked seen');
select throws_ok(
  $$ insert into public.member_seen (user_id, area, seen_at) values (auth.uid(), 'community', now() + interval '1 year') $$,
  '42501', null, 'members cannot write seen times directly'
);

select pg_temp.logout();
insert into public.invites (code) values ('TEST-N-D');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000009d4', 'nd@test.dev', '{"invite_code":"TEST-N-D"}');
update public.profiles set created_at = now() - interval '2 hours' where id = '00000000-0000-0000-0000-0000000009d4';
select is((select joined_at from public.profiles where id = '00000000-0000-0000-0000-0000000009d4'), null,
  'a member who has not chosen a name has not joined yet');
update public.profiles set display_name = 'Nav D' where id = '00000000-0000-0000-0000-0000000009d4';
select is((select joined_at from public.profiles where id = '00000000-0000-0000-0000-0000000009d4'), now(),
  'finishing onboarding counts as joining, even after a slow signup');

select pg_temp.login_as('00000000-0000-0000-0000-0000000009c3');
select is((select count(*)::int from public.member_seen), 0, 'members cannot read other members'' seen times');
insert into public.reports (post_id, reporter_id, reason)
  select id, auth.uid(), 'Please check' from public.posts where body = 'Hello from B';
insert into public.partnerships (requester_id, partner_id) values (auth.uid(), '00000000-0000-0000-0000-0000000009a1');
select is((select moderation from public.nav_alerts()), false, 'members never get a Moderation dot');

select pg_temp.login_as('00000000-0000-0000-0000-0000000009a1');
select is((select moderation from public.nav_alerts()), true, 'an open report dots Moderation');
select is((select partner_request from public.nav_alerts()), true, 'an incoming partner request dots Partner');
update public.partnerships set status = 'active' where partner_id = auth.uid();
select is((select partner_request from public.nav_alerts()), false, 'accepting the request clears it');

select pg_temp.login_as('00000000-0000-0000-0000-0000000009c3');
insert into public.check_ins (user_id, date, clean, mood, urge_level, note, share_with_partner)
  values (auth.uid(), current_date, true, 4, 2, 'private words', true);
select pg_temp.login_as('00000000-0000-0000-0000-0000000009a1');
select is((select partner_update from public.nav_alerts()), true, 'a check-in shared by my partner dots Partner');
select public.mark_seen('partner');
select is((select partner_update from public.nav_alerts()), false, 'opening Partner clears the shared-update dot');

select pg_temp.logout();
update public.member_seen set seen_at = now() - interval '1 hour'
  where user_id = '00000000-0000-0000-0000-0000000009a1' and area = 'partner';
set local session_replication_role = replica; -- skip triggers to backdate the share
update public.check_ins set shared_at = now() - interval '2 hours'
  where user_id = '00000000-0000-0000-0000-0000000009c3';
set local session_replication_role = origin;
select pg_temp.login_as('00000000-0000-0000-0000-0000000009c3');
update public.check_ins set note = 'more private words' where user_id = auth.uid();
select pg_temp.login_as('00000000-0000-0000-0000-0000000009a1');
select is((select partner_update from public.nav_alerts()), false, 'editing only the private note never dots Partner');
select pg_temp.login_as('00000000-0000-0000-0000-0000000009c3');
update public.check_ins set mood = 2 where user_id = auth.uid();
select pg_temp.login_as('00000000-0000-0000-0000-0000000009a1');
select is((select partner_update from public.nav_alerts()), true, 'changing a shared answer dots Partner');
select pg_temp.login_as('00000000-0000-0000-0000-0000000009c3');
update public.check_ins set share_with_partner = false where user_id = auth.uid();
select pg_temp.login_as('00000000-0000-0000-0000-0000000009a1');
select is((select partner_update from public.nav_alerts()), false, 'check-ins not shared with me never dot Partner');

select * from finish();
rollback;
