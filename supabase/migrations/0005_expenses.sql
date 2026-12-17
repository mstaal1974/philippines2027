-- Shared costs: who paid for what, who it's split between, and who has paid whom back.
-- Run in Supabase → SQL Editor after 0004.
--
-- Amounts are kept in the currency they were paid in, together with the peso rate
-- on the day, so balances can be added up in pesos and shown in AUD or INR.
-- Ids are made on the phone, so a save that's retried after losing signal can't
-- be recorded twice.

-- ───────────── Expenses ─────────────
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null check (char_length(description) between 1 and 120),
  category text not null default 'Other'
    check (category in ('Golf', 'Food', 'Drinks', 'Transport', 'Accommodation', 'Tips', 'Other')),
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'PHP' check (currency in ('PHP', 'AUD', 'INR')),
  php_rate numeric(14, 6) not null default 1 check (php_rate > 0),  -- pesos per 1 unit of currency
  paid_by uuid not null references public.profiles (id) on delete cascade,
  spent_on date not null default current_date,
  split_mode text not null default 'equal' check (split_mode in ('equal', 'shares', 'exact')),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists expenses_spent_on_idx on public.expenses (spent_on desc, created_at desc);

-- One row per person the cost is split between.
--   equal:  share is 1
--   shares: share is how many shares they take (e.g. 0.5, 2)
--   exact:  share is their amount, in the expense's currency
create table if not exists public.expense_shares (
  expense_id uuid not null references public.expenses (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  share numeric(12, 2) not null check (share > 0),
  primary key (expense_id, user_id)
);

-- ───────────── Settlements (paying someone back) ─────────────
create table if not exists public.settlements (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'PHP' check (currency in ('PHP', 'AUD', 'INR')),
  php_rate numeric(14, 6) not null default 1 check (php_rate > 0),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

-- ───────────── Who can do what ─────────────
-- Everyone in the group sees every cost. Anyone can add one. The person who
-- added it, the person who paid, or an admin can change or delete it.
create or replace function public.can_edit_expense(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.expenses e
    where e.id = eid and (e.created_by = auth.uid() or e.paid_by = auth.uid() or public.is_admin())
  )
$$;

alter table public.expenses       enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements    enable row level security;

create policy "members read expenses" on public.expenses for select to authenticated using (true);
create policy "members add expenses" on public.expenses for insert to authenticated
  with check (created_by = auth.uid());
create policy "editors change expenses" on public.expenses for update to authenticated
  using (created_by = auth.uid() or paid_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or paid_by = auth.uid() or public.is_admin());
create policy "editors delete expenses" on public.expenses for delete to authenticated
  using (created_by = auth.uid() or paid_by = auth.uid() or public.is_admin());

create policy "members read shares" on public.expense_shares for select to authenticated using (true);
create policy "editors add shares" on public.expense_shares for insert to authenticated
  with check (public.can_edit_expense(expense_id));
create policy "editors remove shares" on public.expense_shares for delete to authenticated
  using (public.can_edit_expense(expense_id));

-- Either person in a repayment can record it; whoever recorded it (or an admin) can undo it.
create policy "members read settlements" on public.settlements for select to authenticated using (true);
create policy "either side records settlement" on public.settlements for insert to authenticated
  with check (created_by = auth.uid() and (auth.uid() in (from_user, to_user) or public.is_admin()));
create policy "recorder undoes settlement" on public.settlements for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- ───────────── Saving a cost and its split together ─────────────
-- Adds or replaces an expense and its shares in one step, so nobody ever sees
-- a cost with half its split missing. Runs with the caller's own permissions.
create or replace function public.save_expense(e jsonb, shares jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare
  eid uuid := (e ->> 'id')::uuid;
begin
  if jsonb_array_length(shares) = 0 then
    raise exception 'Pick at least one person to split with';
  end if;

  insert into public.expenses (id, description, category, amount, currency, php_rate, paid_by, spent_on, split_mode)
  values (eid, e ->> 'description', e ->> 'category', (e ->> 'amount')::numeric, e ->> 'currency',
          (e ->> 'php_rate')::numeric, (e ->> 'paid_by')::uuid, (e ->> 'spent_on')::date, e ->> 'split_mode')
  on conflict (id) do update set
    description = excluded.description, category = excluded.category, amount = excluded.amount,
    currency = excluded.currency, php_rate = excluded.php_rate, paid_by = excluded.paid_by,
    spent_on = excluded.spent_on, split_mode = excluded.split_mode, updated_at = now();

  delete from public.expense_shares where expense_id = eid;
  insert into public.expense_shares (expense_id, user_id, share)
  select eid, (s ->> 'user_id')::uuid, (s ->> 'share')::numeric from jsonb_array_elements(shares) s;

  if (e ->> 'split_mode') = 'exact' and
     abs((select sum(share) from public.expense_shares where expense_id = eid) - (e ->> 'amount')::numeric) > 0.01 then
    raise exception 'The amounts must add up to the total';
  end if;
end
$$;
grant execute on function public.save_expense(jsonb, jsonb) to authenticated;

alter publication supabase_realtime add table public.expenses;
alter publication supabase_realtime add table public.expense_shares;
alter publication supabase_realtime add table public.settlements;
