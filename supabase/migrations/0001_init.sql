-- Philippines Golf Tour 2027 — database schema
-- Run in Supabase → SQL Editor (or `supabase db push`).

-- ───────────── Profiles ─────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  handicap_index numeric(3,1) check (handicap_index between -10 and 54),
  home_city text,
  updated_at timestamptz not null default now()
);

-- Create a profile row automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── Group chat ─────────────
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text check (char_length(body) <= 2000),
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  constraint message_has_content check (body is not null or (lat is not null and lng is not null))
);
create index if not exists messages_created_at_idx on public.messages (created_at desc);

-- ───────────── Scores ─────────────
-- One row per player, per round, per hole. Any member can mark a card
-- (one marker per group is common), entered_by records who did.
create table if not exists public.scores (
  player_id uuid not null references public.profiles (id) on delete cascade,
  round_no smallint not null check (round_no between 1 and 3),
  hole smallint not null check (hole between 1 and 18),
  strokes smallint check (strokes between 1 and 20),
  entered_by uuid default auth.uid() references public.profiles (id),
  updated_at timestamptz not null default now(),
  primary key (player_id, round_no, hole)
);

-- ───────────── Live locations ─────────────
create table if not exists public.locations (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  accuracy double precision,
  updated_at timestamptz not null default now()
);

-- ───────────── Row level security ─────────────
alter table public.profiles  enable row level security;
alter table public.messages  enable row level security;
alter table public.scores    enable row level security;
alter table public.locations enable row level security;

-- Everyone signed in is on the tour, so everyone signed in can read.
create policy "members read profiles"  on public.profiles  for select to authenticated using (true);
create policy "members read messages"  on public.messages  for select to authenticated using (true);
create policy "members read scores"    on public.scores    for select to authenticated using (true);
create policy "members read locations" on public.locations for select to authenticated using (true);

-- Own profile only.
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Messages: post as yourself, delete your own.
create policy "post own messages" on public.messages for insert to authenticated
  with check (user_id = auth.uid());
create policy "delete own messages" on public.messages for delete to authenticated
  using (user_id = auth.uid());

-- Scores: any member can mark any card.
create policy "members write scores" on public.scores for insert to authenticated
  with check (entered_by = auth.uid());
create policy "members update scores" on public.scores for update to authenticated
  using (true) with check (entered_by = auth.uid());
create policy "members delete scores" on public.scores for delete to authenticated
  using (true);

-- Locations: your own row only.
create policy "share own location" on public.locations for insert to authenticated
  with check (user_id = auth.uid());
create policy "update own location" on public.locations for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "stop sharing location" on public.locations for delete to authenticated
  using (user_id = auth.uid());

-- ───────────── Realtime ─────────────
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.scores;
alter publication supabase_realtime add table public.locations;
alter publication supabase_realtime add table public.profiles;
