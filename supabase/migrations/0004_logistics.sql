-- Flights, documents and polls. Run in Supabase → SQL Editor after 0003.

-- ───────────── Individual flights ─────────────
create table if not exists public.flights (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  direction text not null default 'out' check (direction in ('out', 'return', 'other')),
  airline text,
  flight_no text not null check (char_length(flight_no) <= 12),
  from_code text not null check (char_length(from_code) <= 4),
  to_code text not null check (char_length(to_code) <= 4),
  depart_date date not null,
  depart_time time,             -- local time at the departure airport
  arrive_date date,
  arrive_time time,             -- local time at the arrival airport
  notes text check (char_length(notes) <= 200),
  updated_at timestamptz not null default now()
);
create index if not exists flights_user_idx on public.flights (user_id);

alter table public.flights enable row level security;
create policy "members read flights" on public.flights for select to authenticated using (true);
create policy "add own flights" on public.flights for insert to authenticated
  with check (user_id = auth.uid() or public.is_admin());
create policy "edit own flights" on public.flights for update to authenticated
  using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "delete own flights" on public.flights for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
alter publication supabase_realtime add table public.flights;

-- ───────────── Documents ─────────────
-- Files live in the private "documents" storage bucket:
--   shared/<file>            visible to every member
--   private/<user id>/<file> visible only to the uploader
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/heic', 'image/webp'])
on conflict (id) do nothing;

create policy "members read tour documents" on storage.objects for select to authenticated
  using (
    bucket_id = 'documents' and (
      (storage.foldername(name))[1] = 'shared'
      or ((storage.foldername(name))[1] = 'private' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );
create policy "members upload tour documents" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documents' and (
      (storage.foldername(name))[1] = 'shared'
      or ((storage.foldername(name))[1] = 'private' and (storage.foldername(name))[2] = auth.uid()::text)
    )
  );
create policy "owners delete tour documents" on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (owner_id = auth.uid()::text or public.is_admin()));

create table if not exists public.documents (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) <= 120),
  category text not null default 'Other' check (category in ('Flights', 'Hotels', 'Golf', 'Transport', 'Other')),
  path text not null unique,
  is_private boolean not null default false,
  uploaded_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.documents enable row level security;
create policy "members read documents" on public.documents for select to authenticated
  using (not is_private or uploaded_by = auth.uid());
create policy "add own documents" on public.documents for insert to authenticated
  with check (uploaded_by = auth.uid());
create policy "delete own documents" on public.documents for delete to authenticated
  using (uploaded_by = auth.uid() or (public.is_admin() and not is_private));

-- ───────────── Polls ─────────────
create table if not exists public.polls (
  id bigint generated always as identity primary key,
  question text not null check (char_length(question) between 1 and 200),
  multi boolean not null default false,   -- allow more than one choice
  closed boolean not null default false,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.poll_options (
  id bigint generated always as identity primary key,
  poll_id bigint not null references public.polls (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  position smallint not null default 0
);

create table if not exists public.poll_votes (
  poll_id bigint not null references public.polls (id) on delete cascade,
  option_id bigint not null references public.poll_options (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, option_id, user_id)
);

alter table public.polls        enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes   enable row level security;

create policy "members read polls"   on public.polls        for select to authenticated using (true);
create policy "members read options" on public.poll_options for select to authenticated using (true);
create policy "members read votes"   on public.poll_votes   for select to authenticated using (true);

create policy "members create polls" on public.polls for insert to authenticated
  with check (created_by = auth.uid());
create policy "creator closes poll" on public.polls for update to authenticated
  using (created_by = auth.uid() or public.is_admin()) with check (created_by = auth.uid() or public.is_admin());
create policy "creator deletes poll" on public.polls for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

create policy "creator adds options" on public.poll_options for insert to authenticated
  with check (exists (select 1 from public.polls p where p.id = poll_id and p.created_by = auth.uid()));

create policy "vote on open polls" on public.poll_votes for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.polls p where p.id = poll_id and not p.closed));
create policy "change own vote" on public.poll_votes for delete to authenticated
  using (user_id = auth.uid());

alter publication supabase_realtime add table public.polls;
alter publication supabase_realtime add table public.poll_options;
alter publication supabase_realtime add table public.poll_votes;

-- Polls are posted into the chat as a message.
alter table public.messages add column if not exists poll_id bigint references public.polls (id) on delete cascade;
alter table public.messages drop constraint if exists message_has_content;
alter table public.messages add constraint message_has_content
  check (body is not null or (lat is not null and lng is not null) or poll_id is not null);
