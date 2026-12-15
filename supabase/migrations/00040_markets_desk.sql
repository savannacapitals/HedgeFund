-- ================================================================
-- 00040: Kenya rates desk and chart of the week
--   Staff enter figures on the admin Markets page. Only the server (service role)
--   reads or writes these tables; the public /markets pages are rendered by it.
-- ================================================================

create table if not exists public.market_indicators (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(btrim(label)) between 2 and 80),
  value numeric not null,
  unit text not null default '%' check (unit in ('%', 'KES', '')),
  as_of date not null,
  -- The reading before this one, filled in by the server when the date moves forward
  previous_value numeric,
  previous_as_of date,
  source_name text not null check (char_length(btrim(source_name)) between 2 and 100),
  source_url text check (source_url is null or (source_url ~* '^https?://' and char_length(source_url) <= 500)),
  comment text check (comment is null or char_length(comment) <= 400),
  position int not null default 0,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.market_charts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 5 and 110),
  takeaway text not null check (char_length(btrim(takeaway)) between 5 and 400),
  kind text not null default 'bar' check (kind in ('bar', 'line')),
  unit text not null default '%' check (unit in ('%', 'KES', '')),
  points jsonb not null check (jsonb_typeof(points) = 'array' and jsonb_array_length(points) between 2 and 24),
  source_name text not null check (char_length(btrim(source_name)) between 2 and 100),
  source_url text check (source_url is null or (source_url ~* '^https?://' and char_length(source_url) <= 500)),
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists market_charts_published_idx on public.market_charts (published, published_at desc);

-- No policies on purpose: with RLS on and no policy, browsers cannot read or write these tables at all.
alter table public.market_indicators enable row level security;
alter table public.market_charts enable row level security;
