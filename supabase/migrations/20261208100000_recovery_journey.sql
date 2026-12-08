-- Separate the recovery journey from streaks.
--
-- A member's journey start and (optional) last fall are private to them. Streaks are derived from these
-- two dates plus the member's "not clean" check-ins, so nothing is stored that could drift.
-- This is deliberately destructive for existing members: the old streak columns are dropped and
-- everyone is sent back through onboarding to enter the two dates. Check-ins are kept.

create table public.member_recovery (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  journey_start date not null,
  last_fall_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (last_fall_date is null or last_fall_date >= journey_start)
);

-- Dates cannot be in the future in the member's own time zone.
create function public.validate_member_recovery() returns trigger
language plpgsql set search_path = '' as $$
declare
  member_today date;
begin
  select (now() at time zone p.timezone)::date into member_today
  from public.profiles p where p.id = new.user_id;
  if member_today is null then
    member_today := (now() at time zone 'UTC')::date;
  end if;
  if new.journey_start > member_today or new.last_fall_date > member_today then
    raise exception 'Recovery dates cannot be in the future' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger member_recovery_validate
  before insert or update on public.member_recovery
  for each row execute function public.validate_member_recovery();

create trigger member_recovery_touch_updated_at
  before update on public.member_recovery
  for each row execute function public.touch_updated_at();

alter table public.member_recovery enable row level security;
revoke all on public.member_recovery from anon, authenticated;
grant select on public.member_recovery to authenticated;
grant insert (user_id, journey_start, last_fall_date) on public.member_recovery to authenticated;
grant update (journey_start, last_fall_date) on public.member_recovery to authenticated;

create policy "Read own recovery" on public.member_recovery for select to authenticated
  using (user_id = auth.uid());
create policy "Create own recovery" on public.member_recovery for insert to authenticated
  with check (user_id = auth.uid());
create policy "Update own recovery" on public.member_recovery for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- The old columns are replaced by member_recovery (no backfill, by design).
alter table public.profiles drop column recovery_start_date, drop column longest_streak;

-- Partner view of a member's recovery. Returns three whole numbers only: never a date, never a note.
-- The maths must match src/lib/streak/journey.ts:
--   falls    = last_fall_date and every "not clean" check-in date, from the journey start up to today
--   anchors  = journey start and every fall; a streak runs from one anchor to the day before the next
--              (the last one runs to today); streaks of zero days are ignored
--   best     = the longest streak, including the current one
create function public.partner_recovery(partner uuid)
returns table (journey_days integer, current_streak integer, best_streak integer)
language sql stable security definer set search_path = '' as $$
  with me as (
    select r.journey_start, r.last_fall_date, (now() at time zone p.timezone)::date as today
    from public.member_recovery r
    join public.profiles p on p.id = r.user_id
    where r.user_id = partner and public.is_active_partner(partner)
  ),
  anchors as (
    select journey_start as a from me
    union
    select m.last_fall_date from me m where m.last_fall_date between m.journey_start and m.today
    union
    select c.date from public.check_ins c join me m on c.user_id = partner
    where not c.clean and c.date between m.journey_start and m.today
  ),
  streaks as (
    select greatest(0, coalesce(lead(anchors.a) over (order by anchors.a), me.today + 1) - 1 - anchors.a) as len,
           lead(anchors.a) over (order by anchors.a) is null as ongoing
    from anchors cross join me
  )
  select greatest(0, me.today - me.journey_start)::integer,
         (select s.len from streaks s where s.ongoing)::integer,
         (select max(s.len) from streaks s)::integer
  from me;
$$;

revoke execute on function public.partner_recovery(uuid) from anon, public;
grant execute on function public.partner_recovery(uuid) to authenticated;
