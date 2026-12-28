-- 00046: Savanna's own books (money the company spends and receives, and month-end balances).
--
-- Separate from the fund ledger, which holds investors' money. Only the server (service role) can reach these tables,
-- and the website lets one person, the founder, use them. Nothing is edited or deleted: a mistake is cancelled
-- (with who and when) and recorded again. The audit log notes that something happened, never the amounts.
-- Safe to run more than once.

create table if not exists public.company_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  direction text not null check (direction in ('in', 'out')),
  category text not null check (char_length(category) between 2 and 60),
  unit text not null check (unit in ('investment', 'general')),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null check (currency in ('KES', 'USD')),
  note text check (note is null or char_length(note) <= 300),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.profiles(id) on delete restrict,
  constraint company_entry_void_shape check ((voided_at is null) = (voided_by is null))
);
create index if not exists company_entries_date_idx on public.company_entries (entry_date) where voided_at is null;

create table if not exists public.company_balances (
  id uuid primary key default gen_random_uuid(),
  as_of date not null,
  kind text not null check (kind in ('cash', 'owed_to_us', 'we_owe')),
  unit text not null check (unit in ('investment', 'general')),
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null check (currency in ('KES', 'USD')),
  note text check (note is null or char_length(note) <= 300),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  voided_at timestamptz,
  voided_by uuid references public.profiles(id) on delete restrict,
  constraint company_balance_void_shape check ((voided_at is null) = (voided_by is null))
);
create unique index if not exists company_balance_one_live on public.company_balances (as_of, kind, unit, currency) where voided_at is null;

-- The only change ever allowed to a record is cancelling it, once.
create or replace function public.company_books_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op in ('DELETE', 'TRUNCATE') then
    raise exception 'Company records are not deleted. Cancel the record instead.' using errcode = '42501';
  end if;
  if old.voided_at is not null or new.voided_at is null
     or (to_jsonb(new) - 'voided_at' - 'voided_by') <> (to_jsonb(old) - 'voided_at' - 'voided_by') then
    raise exception 'Company records cannot be changed, only cancelled once.' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function public.company_books_audit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_events (actor_id, action, metadata)
  values (
    case when tg_op = 'INSERT' then new.created_by else new.voided_by end,
    'company_books.' || case when tg_op = 'INSERT' then 'recorded' else 'cancelled' end,
    jsonb_build_object('target', tg_table_name || ' ' || new.id)
  );
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['company_entries', 'company_balances'] loop
    execute format('drop trigger if exists guard_row on public.%I', t);
    execute format('create trigger guard_row before update or delete on public.%I for each row execute function public.company_books_guard()', t);
    execute format('drop trigger if exists guard_truncate on public.%I', t);
    execute format('create trigger guard_truncate before truncate on public.%I for each statement execute function public.company_books_guard()', t);
    execute format('drop trigger if exists audit_row on public.%I', t);
    execute format('create trigger audit_row after insert or update on public.%I for each row execute function public.company_books_audit()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end $$;
revoke all on function public.company_books_audit() from public, anon, authenticated;
