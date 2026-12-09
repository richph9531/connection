-- Mood scale goes from 5 to 6 options (an even number, so there is no neutral middle).
-- Existing entries keep their meaning: old 1,2,3,4,5 become 1,2,4,5,6.
alter table public.check_ins drop constraint check_ins_mood_check;

-- The backfill must not rewrite updated_at on real data.
alter table public.check_ins disable trigger check_ins_touch_updated_at;
update public.check_ins set mood = case mood when 3 then 4 when 4 then 5 when 5 then 6 else mood end;
alter table public.check_ins enable trigger check_ins_touch_updated_at;

alter table public.check_ins add constraint check_ins_mood_check check (mood between 1 and 6);
