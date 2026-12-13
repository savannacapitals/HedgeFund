-- ================================================================
-- 00037: Contact messages from the floating "Contact us" button
--   Anyone can send one (through the server, which throttles by address).
--   Only the server (service role) reads or changes them; the admin Messages page uses it.
-- ================================================================

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  email text not null check (
    char_length(email) between 5 and 254
    and email = lower(btrim(email))
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'
  ),
  message text not null check (char_length(btrim(message)) between 5 and 2000),
  -- Set by the server when the sender was signed in; never taken from the browser
  user_id uuid references public.profiles(id) on delete set null,
  -- The page the sender was on, e.g. /pricing (a path only)
  page text check (page is null or char_length(page) <= 200),
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  -- Salted SHA-256 of the sender address, used only for throttling
  ip_hash text check (ip_hash is null or char_length(ip_hash) = 64),
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists contact_messages_status_idx on public.contact_messages (status, created_at desc);
create index if not exists contact_messages_ip_idx on public.contact_messages (ip_hash, created_at desc);
create index if not exists contact_messages_email_idx on public.contact_messages (email, created_at desc);

-- No policies on purpose: with RLS on and no policy, browsers cannot read or write this table at all.
alter table public.contact_messages enable row level security;
