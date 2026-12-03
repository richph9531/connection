-- "Richard", "richard" and "RICHARD" count as the same display name.
alter table public.profiles drop constraint profiles_display_name_key;
create unique index profiles_display_name_lower_key on public.profiles (lower(display_name));
