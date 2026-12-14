-- ================================================================
-- 00038: Trading journal entries (the journal on /tools/position-size)
--   Each member sees and changes only their own trades. Signed-out visitors keep their journal in their own browser.
-- ================================================================

create table if not exists public.journal_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  trade_date date not null,
  inst text not null check (char_length(btrim(inst)) between 1 and 40),
  dir text not null check (dir in ('Long', 'Short')),
  entry numeric not null,
  exit_price numeric not null,
  size numeric not null,
  pnl numeric not null,
  shot_before text not null check (char_length(shot_before) between 8 and 500 and shot_before ~* '^https?://'),
  shot_after text not null check (char_length(shot_after) between 8 and 500 and shot_after ~* '^https?://'),
  why text check (why is null or char_length(why) <= 2000),
  outcome text check (outcome is null or char_length(outcome) <= 2000),
  risk numeric,
  risk_pct numeric,
  created_ms bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists journal_trades_user_idx on public.journal_trades (user_id, trade_date desc, created_ms desc);

alter table public.journal_trades enable row level security;
drop policy if exists "Members read own trades" on public.journal_trades;
drop policy if exists "Members add own trades" on public.journal_trades;
drop policy if exists "Members delete own trades" on public.journal_trades;
create policy "Members read own trades" on public.journal_trades for select using (auth.uid() = user_id);
create policy "Members add own trades" on public.journal_trades for insert with check (auth.uid() = user_id);
create policy "Members delete own trades" on public.journal_trades for delete using (auth.uid() = user_id);
