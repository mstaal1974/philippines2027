-- Tee times, groupings and push notifications.
-- Run in Supabase → SQL Editor after 0002_admin.sql.

-- ───────────── Tee times ─────────────
-- One row per group per round.
create table if not exists public.tee_times (
  round_no smallint not null check (round_no between 1 and 3),
  group_no smallint not null check (group_no between 1 and 20),
  tee_time time,               -- local time at the course
  start_hole smallint not null default 1 check (start_hole in (1, 10)),
  notes text,
  updated_at timestamptz not null default now(),
  primary key (round_no, group_no)
);

-- Who plays in which group. A player is in at most one group per round.
create table if not exists public.pairings (
  round_no smallint not null check (round_no between 1 and 3),
  player_id uuid not null references public.profiles (id) on delete cascade,
  group_no smallint not null,
  primary key (round_no, player_id),
  foreign key (round_no, group_no) references public.tee_times (round_no, group_no) on delete cascade
);

alter table public.tee_times enable row level security;
alter table public.pairings  enable row level security;

create policy "members read tee times" on public.tee_times for select to authenticated using (true);
create policy "members read pairings"  on public.pairings  for select to authenticated using (true);

create policy "admins manage tee times" on public.tee_times for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "admins manage pairings" on public.pairings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

alter publication supabase_realtime add table public.tee_times;
alter publication supabase_realtime add table public.pairings;

-- ───────────── Push subscriptions ─────────────
-- One row per device that has turned on notifications.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- Members manage only their own devices. Sending is done server-side with
-- the service role key, which bypasses RLS.
create policy "read own subscriptions" on public.push_subscriptions for select to authenticated
  using (user_id = auth.uid());
create policy "add own subscription" on public.push_subscriptions for insert to authenticated
  with check (user_id = auth.uid());
create policy "update own subscription" on public.push_subscriptions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "remove own subscription" on public.push_subscriptions for delete to authenticated
  using (user_id = auth.uid());
