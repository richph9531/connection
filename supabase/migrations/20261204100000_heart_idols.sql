-- Heart idols: a fixed second layer of triggers under the member's own surface-level list.
alter table public.check_ins
  add column heart_idols text[] not null default '{}'
    check (heart_idols <@ array[
      'anger', 'fear', 'self_pity', 'discontentment',
      'comfort', 'power', 'control', 'flattery', 'status', 'pleasure', 'self_reward'
    ]);

-- Partner view of shared check-ins, now with heart idols. Never returns the private journal note.
drop function public.partner_check_ins(uuid, date);
create function public.partner_check_ins(partner uuid, since date default current_date - 30)
returns table (date date, clean boolean, mood smallint, urge_level smallint, triggers text[], heart_idols text[])
language sql stable security definer set search_path = '' as $$
  select c.date, c.clean, c.mood, c.urge_level, c.triggers, c.heart_idols
  from public.check_ins c
  where c.user_id = partner
    and c.share_with_partner
    and c.date >= since
    and public.is_active_partner(partner)
  order by c.date desc;
$$;
revoke execute on function public.partner_check_ins(uuid, date) from anon, public;
grant execute on function public.partner_check_ins(uuid, date) to authenticated;
