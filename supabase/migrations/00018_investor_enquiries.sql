-- ================================================================
-- 00018: Investor enquiries (Phase 1 of the investment platform: receive-only)
--
-- Purpose
--   Stores expressions of interest from the public /investments pages. It is NOT a subscription,
--   commitment, deposit or investor record. Nothing here moves money or creates ownership.
--
-- Design rules
--   * RLS is enabled and NO policy is created for anon or authenticated. With RLS on and no
--     policy, those roles can neither read nor write this table. Submissions arrive only through
--     the server route /api/investments/enquiries, which validates input, screens for secrets,
--     throttles by email and hashed address, and writes with the service role.
--     (Deliberate tightening of the Phase 0 sketch, which allowed direct anonymous inserts: a
--     direct insert from the browser would skip server validation and throttling.)
--   * Staff read and workflow policies arrive in Phase 2 together with the permission system.
--     Until then, only the service role can read these rows.
--   * The database repeats the length and enum checks so a bug in the route cannot store junk.
--   * Additive only. No existing table, policy or function is changed.
--
-- Apply with the Supabase CLI (supabase db push) or paste into the SQL editor.
-- ================================================================

create table public.investor_enquiries (
  id uuid primary key default gen_random_uuid(),

  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (
    char_length(email) between 5 and 254
    and email = lower(btrim(email))
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
  ),
  country text not null check (char_length(btrim(country)) between 2 and 80),

  -- Self-declared. Not verified at this stage.
  investor_category text not null check (
    investor_category in ('Individual investor', 'Family office', 'Institutional investor', 'Adviser or intermediary', 'Other')
  ),
  investment_interests text[] not null default '{}' check (cardinality(investment_interests) between 1 and 7),
  -- Free text on purpose: a number here could be mistaken for a commitment.
  indicative_capacity text check (indicative_capacity is null or char_length(indicative_capacity) <= 120),
  message text check (message is null or char_length(message) <= 2000),

  -- Full workflow enum is declared now so Phase 2 needs no constraint change. Phase 1 only ever writes 'received'.
  status text not null default 'received' check (
    status in ('received', 'under_review', 'qualified', 'consultation_requested', 'due_diligence', 'not_proceeding', 'closed')
  ),

  source text not null default 'investments_page' check (source in ('investments_page', 'investor_relations_page')),

  -- The visitor ticked the "enquiry only, not an offer or commitment" acknowledgement.
  consent_acknowledged_at timestamptz not null,

  -- Salted SHA-256 of the requester address, used only for throttling. The raw address is not stored.
  ip_hash text check (ip_hash is null or char_length(ip_hash) = 64),

  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index investor_enquiries_status_created_idx on public.investor_enquiries (status, created_at desc);
create index investor_enquiries_email_created_idx on public.investor_enquiries (email, created_at desc);
create index investor_enquiries_ip_created_idx on public.investor_enquiries (ip_hash, created_at desc) where ip_hash is not null;

-- Keeps updated_at honest. Named for this table so it cannot collide with any existing helper.
create or replace function public.investor_enquiries_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

create trigger investor_enquiries_touch_updated_at
  before update on public.investor_enquiries
  for each row execute function public.investor_enquiries_touch_updated_at();

alter table public.investor_enquiries enable row level security;
alter table public.investor_enquiries force row level security;

-- Defence in depth: take the default Supabase grants away from the browser-facing roles too.
revoke all on public.investor_enquiries from anon, authenticated;

comment on table public.investor_enquiries is
  'Public expressions of interest in proposed investment products. Receive-only. Not a subscription, commitment or investor record. No anon/authenticated policies by design.';
