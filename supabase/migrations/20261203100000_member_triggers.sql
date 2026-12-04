-- Each member's own list of check-in triggers. Members without a row use the default list.
create table public.member_triggers (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  triggers text[] not null
    check (cardinality(triggers) <= 30 and char_length(array_to_string(triggers, '')) <= 1200),
  updated_at timestamptz not null default now()
);

alter table public.member_triggers enable row level security;
revoke all on public.member_triggers from anon;

create policy "Own trigger list" on public.member_triggers for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create trigger member_triggers_touch_updated_at
  before update on public.member_triggers
  for each row execute function public.touch_updated_at();
