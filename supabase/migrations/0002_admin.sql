-- Admin role. Run in Supabase → SQL Editor after 0001_init.sql.

alter table public.profiles add column if not exists is_admin boolean not null default false;

-- True when the signed-in user is an admin. security definer so policies can
-- call it without tripping over profiles' own RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Nobody can make themselves admin from the app: signed-in users may only
-- update these profile columns. is_admin is changed in SQL (below) only.
revoke update on public.profiles from authenticated;
grant update (display_name, handicap_index, home_city, updated_at) on public.profiles to authenticated;

-- Admins can edit anyone's name, handicap and city.
create policy "admins update any profile" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Admins can delete any chat message.
create policy "admins delete any message" on public.messages for delete to authenticated
  using (public.is_admin());

-- Admins can clear anyone's shared location.
create policy "admins clear any location" on public.locations for delete to authenticated
  using (public.is_admin());

-- ─────────────────────────────────────────────────────────────
-- Make yourself admin (sign in to the app once first, then run
-- this with your own email address):
--
--   update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'you@example.com');
-- ─────────────────────────────────────────────────────────────
