-- ================================================================
-- 00036: Department KPIs set by the administrator
--   One row = one target given to one staff member for one calendar month.
--   The advisor suggests targets; only an administrator can create, change or close them (through the server).
--   Staff can read their own targets. Nobody can write from the browser.
-- ================================================================

create table if not exists public.department_kpis (
  id uuid primary key default gen_random_uuid(),
  department text not null check (department in ('finance', 'academy', 'investor_relations')),
  metric_key text not null check (char_length(metric_key) between 2 and 60),
  target numeric not null check (target >= 0),
  month date not null check (extract(day from month) = 1),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  note text check (note is null or char_length(note) <= 500),
  advice_id text check (advice_id is null or char_length(advice_id) <= 80),
  status text not null default 'active' check (status in ('active', 'closed')),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- The same person cannot be given the same target twice in the same month
create unique index if not exists department_kpis_one_active
  on public.department_kpis (department, metric_key, month, owner_id) where status = 'active';
create index if not exists department_kpis_month_idx on public.department_kpis (month, status);
create index if not exists department_kpis_owner_idx on public.department_kpis (owner_id, month);

alter table public.department_kpis enable row level security;
drop policy if exists "Staff read own KPIs" on public.department_kpis;
create policy "Staff read own KPIs" on public.department_kpis for select using (auth.uid() = owner_id);
