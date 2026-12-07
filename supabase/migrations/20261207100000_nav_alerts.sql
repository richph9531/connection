-- When each member last opened a menu section, so the menu can show a dot for anything newer.
create table public.member_seen (
  user_id uuid not null references public.profiles (id) on delete cascade,
  area text not null check (area in ('partner', 'community', 'moderation')),
  seen_at timestamptz not null default now(),
  primary key (user_id, area)
);

alter table public.member_seen enable row level security;
revoke all on public.member_seen from anon, authenticated;
grant select on public.member_seen to authenticated;

create policy "Own seen times" on public.member_seen for select to authenticated
  using (user_id = auth.uid());

-- Records that the signed-in member has just opened a section; the time always comes from the server.
create function public.mark_seen(section text) returns void
language sql security definer set search_path = '' as $$
  insert into public.member_seen (user_id, area, seen_at)
  select auth.uid(), section, now()
  where public.is_member()
  on conflict (user_id, area) do update set seen_at = excluded.seen_at;
$$;

-- When a member finished onboarding (chose a display name). Signup creates the profile earlier.
alter table public.profiles add column joined_at timestamptz;
update public.profiles set joined_at = created_at where display_name is not null;

create function public.stamp_joined_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.joined_at := old.joined_at;
  else
    new.joined_at := null;
  end if;
  if new.display_name is not null and new.joined_at is null then
    new.joined_at := now();
  end if;
  return new;
end;
$$;

create trigger profiles_stamp_joined_at
  before insert or update on public.profiles
  for each row execute function public.stamp_joined_at();

-- When the partner-visible part of a check-in last changed while shared. Private-note edits leave it alone.
alter table public.check_ins add column shared_at timestamptz;
-- Backfill without touching updated_at, which members' exports report as the last edit time.
alter table public.check_ins disable trigger check_ins_touch_updated_at;
update public.check_ins set shared_at = updated_at where share_with_partner;
alter table public.check_ins enable trigger check_ins_touch_updated_at;

create function public.stamp_shared_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not new.share_with_partner then
    new.shared_at := null;
  elsif tg_op = 'INSERT' then
    new.shared_at := now();
  elsif not old.share_with_partner
    or (new.date, new.clean, new.mood, new.urge_level, new.triggers, new.heart_idols)
       is distinct from (old.date, old.clean, old.mood, old.urge_level, old.triggers, old.heart_idols) then
    new.shared_at := now();
  else
    new.shared_at := old.shared_at;
  end if;
  return new;
end;
$$;

create trigger check_ins_stamp_shared_at
  before insert or update on public.check_ins
  for each row execute function public.stamp_shared_at();

-- Which menu items need a dot for the signed-in member. Sections never opened count from when the member joined.
create function public.nav_alerts()
returns table (partner_request boolean, partner_update boolean, community boolean, moderation boolean)
language sql stable security definer set search_path = '' as $$
  with me as (
    select id, created_at from public.profiles where id = auth.uid()
  ),
  seen as (
    select
      coalesce(max(s.seen_at) filter (where s.area = 'partner'), me.created_at) as partner,
      coalesce(max(s.seen_at) filter (where s.area = 'community'), me.created_at) as community,
      coalesce(max(s.seen_at) filter (where s.area = 'moderation'), me.created_at) as moderation
    from me left join public.member_seen s on s.user_id = me.id
    group by me.created_at
  )
  select
    exists (
      select 1 from public.partnerships p
      where p.partner_id = me.id and p.status = 'pending'
    ),
    exists (
      select 1 from public.partnerships p
      join public.check_ins c
        on c.user_id = case when p.requester_id = me.id then p.partner_id else p.requester_id end
      where p.status = 'active'
        and me.id in (p.requester_id, p.partner_id)
        and c.shared_at > seen.partner
    ),
    exists (
      select 1 from public.posts po
      where po.author_id <> me.id and po.removed_at is null and po.created_at > seen.community
    ),
    public.is_moderator() and (
      exists (select 1 from public.reports r where r.status = 'open')
      or exists (
        select 1 from public.profiles pr
        where pr.id <> me.id and pr.joined_at > seen.moderation
      )
    )
  from me, seen;
$$;

revoke execute on function public.mark_seen(text), public.nav_alerts() from anon, public;
revoke execute on function public.stamp_joined_at(), public.stamp_shared_at() from anon, authenticated, public;
grant execute on function public.mark_seen(text), public.nav_alerts() to authenticated;
