-- ================================================================
-- 00039: Email signup for research updates
--   Anyone can sign up (through the server, which throttles by address).
--   Only the server (service role) reads or changes the list; the admin Subscribers page uses it.
-- ================================================================

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (
    char_length(email) between 5 and 254
    and email = lower(btrim(email))
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
  ),
  -- The page the person signed up on (a path only)
  page text check (page is null or char_length(page) <= 200),
  -- Salted SHA-256 of the sender address, used only for throttling
  ip_hash text check (ip_hash is null or char_length(ip_hash) = 64),
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists newsletter_subscribers_created_idx on public.newsletter_subscribers (created_at desc);
create index if not exists newsletter_subscribers_ip_idx on public.newsletter_subscribers (ip_hash, created_at desc);

-- No policies on purpose: with RLS on and no policy, browsers cannot read or write this table at all.
alter table public.newsletter_subscribers enable row level security;
