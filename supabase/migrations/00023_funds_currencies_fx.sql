-- ================================================================
-- 00023: Funds, currencies and FX rates  (Phase 3)
--
-- SIMULATED UNTIL ACTIVATED. A fund can only be created as 'proposed'. No function in this phase can
-- set a fund to 'active', and every financial record carries data_status ('simulated' or
-- 'operational'). 'operational' records are refused unless the fund is 'active'. So nothing created
-- in Phase 3 can be mistaken for real fund data. Activating a fund needs a future, explicitly
-- approved migration and function; none is provided here on purpose.
--
-- RULES
--   * Monetary values are NUMERIC. Rates are numeric(20,10) and are never rounded on write.
--   * fx_rates is INSERT-only history. A correction is a NEW VERSION of the same key, never an
--     update. The only permitted change to a row is draft -> approved/rejected by a DIFFERENT person.
--     DELETE is blocked for every role.
--   * get_fx_rate never guesses: approved rates only, a stated maximum age, and an error (not a
--     silent pick) if two sources disagree on the chosen date.
--   * Every change is a SECURITY DEFINER function that re-checks auth.uid(), pins search_path, and
--     writes an audit row in the same transaction. Clients can only SELECT, through policies.
-- ================================================================

-- ---------------------------------------------------------------- permissions for Phase 3
insert into public.investment_permissions (role, resource, action) values
  ('investment_admin','funds','read'), ('investment_admin','funds','create'), ('investment_admin','funds','manage'),
  ('investment_admin','currencies','read'), ('investment_admin','currencies','manage'),
  ('investment_admin','fx_rates','read'), ('investment_admin','fx_rates','create'), ('investment_admin','fx_rates','approve'),
  ('investment_admin','accounting_periods','read'), ('investment_admin','accounting_periods','manage'),
  ('investment_admin','chart_of_accounts','read'), ('investment_admin','chart_of_accounts','manage'),
  ('investment_admin','journals','read'), ('investment_admin','journals','create'), ('investment_admin','journals','post'),
  ('investment_admin','commitments','read'), ('investment_admin','commitments','create'), ('investment_admin','commitments','approve'),
  ('investment_admin','capital_calls','read'), ('investment_admin','capital_calls','create'), ('investment_admin','capital_calls','approve'),
  ('investment_admin','capital_receipts','read'), ('investment_admin','capital_receipts','record'), ('investment_admin','capital_receipts','confirm'),
  ('investment_admin','subscriptions','read'), ('investment_admin','subscriptions','create'), ('investment_admin','subscriptions','approve'), ('investment_admin','subscriptions','issue'),
  ('investment_admin','unit_register','read'),

  ('fund_accountant','funds','read'), ('fund_accountant','currencies','read'),
  ('fund_accountant','fx_rates','read'), ('fund_accountant','fx_rates','create'), ('fund_accountant','fx_rates','approve'),
  ('fund_accountant','accounting_periods','read'), ('fund_accountant','accounting_periods','manage'),
  ('fund_accountant','chart_of_accounts','read'), ('fund_accountant','chart_of_accounts','manage'),
  ('fund_accountant','journals','read'), ('fund_accountant','journals','create'), ('fund_accountant','journals','post'),
  ('fund_accountant','commitments','read'),
  ('fund_accountant','capital_calls','read'), ('fund_accountant','capital_calls','create'),
  ('fund_accountant','capital_receipts','read'), ('fund_accountant','capital_receipts','confirm'),
  ('fund_accountant','subscriptions','read'), ('fund_accountant','unit_register','read'),

  ('compliance_officer','funds','read'), ('compliance_officer','fx_rates','read'), ('compliance_officer','journals','read'),
  ('compliance_officer','commitments','read'), ('compliance_officer','commitments','approve'),
  ('compliance_officer','capital_calls','read'), ('compliance_officer','capital_receipts','read'),
  ('compliance_officer','subscriptions','read'), ('compliance_officer','subscriptions','approve'),
  ('compliance_officer','unit_register','read'),

  ('operations_officer','funds','read'), ('operations_officer','currencies','read'),
  ('operations_officer','commitments','read'), ('operations_officer','commitments','create'),
  ('operations_officer','capital_calls','read'), ('operations_officer','capital_calls','create'),
  ('operations_officer','capital_receipts','read'), ('operations_officer','capital_receipts','record'),
  ('operations_officer','subscriptions','read'), ('operations_officer','subscriptions','create'), ('operations_officer','subscriptions','issue'),
  ('operations_officer','unit_register','read'),

  ('portfolio_manager','funds','read'), ('portfolio_manager','currencies','read'), ('portfolio_manager','fx_rates','read'),
  ('investment_analyst','funds','read'), ('investment_analyst','currencies','read'), ('investment_analyst','fx_rates','read'),

  ('auditor','funds','read'), ('auditor','currencies','read'), ('auditor','fx_rates','read'),
  ('auditor','accounting_periods','read'), ('auditor','chart_of_accounts','read'), ('auditor','journals','read'),
  ('auditor','commitments','read'), ('auditor','capital_calls','read'), ('auditor','capital_receipts','read'),
  ('auditor','subscriptions','read'), ('auditor','unit_register','read');

-- ---------------------------------------------------------------- currencies
create table public.currencies (
  code text primary key check (code ~ '^[A-Z]{3}$'),            -- ISO 4217 alphabetic code
  name text not null check (char_length(btrim(name)) between 2 and 80),
  minor_unit smallint not null check (minor_unit between 0 and 4),  -- decimal places, e.g. 2 for KES/USD
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);
insert into public.currencies (code, name, minor_unit) values
  ('KES', 'Kenyan shilling', 2), ('USD', 'United States dollar', 2), ('EUR', 'Euro', 2), ('GBP', 'Pound sterling', 2);

alter table public.currencies enable row level security;
revoke all on public.currencies from anon, authenticated;
grant select on public.currencies to authenticated;
create policy currencies_select on public.currencies for select to authenticated
  using (public.investment_has_permission('currencies', 'read'));

create or replace function public.create_currency(p_code text, p_name text, p_minor_unit int, p_correlation uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_code text := upper(btrim(coalesce(p_code, '')));
begin
  if v_actor is null or not public.investment_has_permission('currencies', 'manage') then
    raise exception 'You do not have permission to manage currencies.' using errcode = '42501';
  end if;
  if v_code !~ '^[A-Z]{3}$' then raise exception 'Use a 3-letter ISO 4217 currency code.' using errcode = '22023'; end if;
  if p_minor_unit is null or p_minor_unit not between 0 and 4 then raise exception 'Minor units must be between 0 and 4.' using errcode = '22023'; end if;
  begin
    insert into public.currencies (code, name, minor_unit) values (v_code, btrim(p_name), p_minor_unit);
  exception when unique_violation then
    raise exception 'That currency already exists.' using errcode = '23505';
  end;
  perform public.investment_audit_write(v_actor, 'currency.created', 'currency', v_code, null,
    jsonb_build_object('name', btrim(p_name), 'minor_unit', p_minor_unit), null, p_correlation);
  return v_code;
end;
$$;
revoke all on function public.create_currency(text, text, int, uuid) from public, anon;
grant execute on function public.create_currency(text, text, int, uuid) to authenticated;

-- ---------------------------------------------------------------- funds
create table public.funds (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 3 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  description text check (description is null or char_length(description) <= 1000),
  -- 'active' exists so a later, explicitly approved phase can use it. NO function here can set it.
  status text not null default 'proposed' check (status in ('proposed', 'active', 'closed')),
  -- How many days old an approved FX rate may be when used for a posting date. 0 = same day only.
  fx_max_age_days smallint not null default 0 check (fx_max_age_days between 0 and 30),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create or replace function public.funds_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := timezone('utc', now()); return new; end;
$$;
create trigger funds_touch_updated_at before update on public.funds for each row execute function public.funds_touch_updated_at();

-- One functional currency at a time per fund. History is kept: a change closes the open row.
create table public.fund_currency_settings (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  functional_currency text not null references public.currencies(code),
  effective_from date not null,
  effective_to date,
  set_by uuid references public.profiles(id) on delete set null,
  reason text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint fund_currency_period check (effective_to is null or effective_to >= effective_from)
);
create unique index fund_currency_one_open on public.fund_currency_settings (fund_id) where effective_to is null;

alter table public.funds enable row level security;
alter table public.fund_currency_settings enable row level security;
revoke all on public.funds, public.fund_currency_settings from anon, authenticated;
grant select on public.funds, public.fund_currency_settings to authenticated;
create policy funds_select on public.funds for select to authenticated using (public.investment_has_permission('funds', 'read'));
create policy fund_currency_select on public.fund_currency_settings for select to authenticated using (public.investment_has_permission('funds', 'read'));

create or replace function public.investment_fund_functional_currency(p_fund uuid)
returns text language sql stable security definer set search_path = '' as $$
  select functional_currency from public.fund_currency_settings where fund_id = p_fund and effective_to is null;
$$;
revoke all on function public.investment_fund_functional_currency(uuid) from public, anon, authenticated;

-- Internal guard used by every Phase 3 write: 'operational' data needs an 'active' fund.
create or replace function public.investment_resolve_data_status(p_fund uuid, p_requested text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_status text; v_req text := coalesce(nullif(btrim(p_requested), ''), 'simulated');
begin
  if v_req not in ('simulated', 'operational') then
    raise exception 'data_status must be simulated or operational.' using errcode = '22023';
  end if;
  select status into v_status from public.funds where id = p_fund;
  if not found then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  if v_req = 'operational' and v_status <> 'active' then
    raise exception 'This fund is not active. Only simulated records can be created until it is activated.' using errcode = '22023';
  end if;
  return v_req;
end;
$$;
revoke all on function public.investment_resolve_data_status(uuid, text) from public, anon, authenticated;

create or replace function public.create_fund(
  p_name text, p_slug text, p_description text default null, p_functional_currency text default 'KES',
  p_effective_from date default null, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_cur text := upper(btrim(coalesce(p_functional_currency, 'KES'))); v_from date := coalesce(p_effective_from, current_date);
begin
  if v_actor is null or not public.investment_has_permission('funds', 'create') then
    raise exception 'You do not have permission to create funds.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.currencies where code = v_cur and is_active) then
    raise exception 'Unknown or inactive functional currency.' using errcode = '22023';
  end if;
  begin
    insert into public.funds (name, slug, description, status, created_by)
    values (btrim(p_name), btrim(p_slug), nullif(btrim(coalesce(p_description, '')), ''), 'proposed', v_actor) returning id into v_id;
  exception when unique_violation then
    raise exception 'A fund with that name or slug already exists.' using errcode = '23505';
  end;
  if v_from > current_date or v_from < date '2000-01-01' then
    raise exception 'The inception date must be between 2000-01-01 and today.' using errcode = '22023';
  end if;
  insert into public.fund_currency_settings (fund_id, functional_currency, effective_from, set_by, reason)
  values (v_id, v_cur, v_from, v_actor, 'Initial functional currency');
  perform public.investment_audit_write(v_actor, 'fund.created', 'fund', v_id::text, null,
    jsonb_build_object('name', btrim(p_name), 'status', 'proposed', 'functional_currency', v_cur, 'effective_from', v_from), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.create_fund(text, text, text, text, date, uuid) from public, anon;
grant execute on function public.create_fund(text, text, text, text, date, uuid) to authenticated;

create or replace function public.set_fund_fx_max_age(p_fund uuid, p_days int, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_old smallint;
begin
  if v_actor is null or not public.investment_has_permission('funds', 'manage') then
    raise exception 'You do not have permission to manage funds.' using errcode = '42501';
  end if;
  if p_days is null or p_days not between 0 and 30 then raise exception 'Maximum FX age must be 0 to 30 days.' using errcode = '22023'; end if;
  select fx_max_age_days into v_old from public.funds where id = p_fund for update;
  if not found then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  update public.funds set fx_max_age_days = p_days where id = p_fund;
  perform public.investment_audit_write(v_actor, 'fund.fx_max_age_changed', 'fund', p_fund::text,
    jsonb_build_object('fx_max_age_days', v_old), jsonb_build_object('fx_max_age_days', p_days), null, p_correlation);
end;
$$;
revoke all on function public.set_fund_fx_max_age(uuid, int, uuid) from public, anon;
grant execute on function public.set_fund_fx_max_age(uuid, int, uuid) to authenticated;

-- ---------------------------------------------------------------- fx_rates
create table public.fx_rates (
  id uuid primary key default gen_random_uuid(),
  base_currency text not null references public.currencies(code),
  quote_currency text not null references public.currencies(code),
  -- 1 unit of base = rate units of quote. Full precision, never rounded on write.
  rate numeric(20,10) not null check (rate > 0),
  effective_date date not null,
  source text not null check (char_length(btrim(source)) between 2 and 80),   -- always identifiable, never implicit
  rate_type text not null check (rate_type in ('spot', 'closing', 'average', 'budget')),
  version int not null default 1 check (version >= 1),                         -- a correction is a new version
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  approval_status text not null default 'draft' check (approval_status in ('draft', 'approved', 'rejected')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),             -- the timestamp the rate was recorded
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  decision_note text,
  constraint fx_rates_pair check (base_currency <> quote_currency),
  constraint fx_rates_unique_version unique (base_currency, quote_currency, effective_date, rate_type, source, version),
  constraint fx_rates_decision_shape check (
    (approval_status = 'draft' and approved_by is null and approved_at is null)
    or (approval_status in ('approved', 'rejected') and approved_at is not null)
  ),
  -- Maker-checker in the table itself: the decider can never be the creator.
  constraint fx_rates_maker_checker check (approved_by is null or created_by is null or approved_by <> created_by)
);
create index fx_rates_lookup_idx on public.fx_rates (base_currency, quote_currency, rate_type, effective_date desc) where approval_status = 'approved';

create or replace function public.fx_rates_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'FX rates are history and cannot be deleted. Record a new version instead.' using errcode = '42501';
  end if;
  -- Only draft -> approved/rejected, and nothing else may differ.
  if old.approval_status <> 'draft' or new.approval_status not in ('approved', 'rejected') then
    raise exception 'A recorded FX rate cannot be changed. Record a new version instead.' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'approval_status' - 'approved_by' - 'approved_at' - 'decision_note')
     is distinct from (to_jsonb(old) - 'approval_status' - 'approved_by' - 'approved_at' - 'decision_note') then
    raise exception 'A recorded FX rate cannot be changed. Record a new version instead.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger fx_rates_guard_row before update or delete on public.fx_rates for each row execute function public.fx_rates_guard();
create trigger fx_rates_guard_truncate before truncate on public.fx_rates for each statement execute function public.fx_rates_guard();

alter table public.fx_rates enable row level security;
revoke all on public.fx_rates from anon, authenticated;
grant select on public.fx_rates to authenticated;
create policy fx_rates_select on public.fx_rates for select to authenticated using (public.investment_has_permission('fx_rates', 'read'));

create or replace function public.create_fx_rate(
  p_base text, p_quote text, p_rate numeric, p_effective_date date, p_source text, p_rate_type text,
  p_data_status text default 'simulated', p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_version int; v_base text := upper(btrim(coalesce(p_base, ''))); v_quote text := upper(btrim(coalesce(p_quote, '')));
begin
  if v_actor is null or not public.investment_has_permission('fx_rates', 'create') then
    raise exception 'You do not have permission to record FX rates.' using errcode = '42501';
  end if;
  if p_rate is null or p_rate <= 0 then raise exception 'The rate must be greater than zero.' using errcode = '22023'; end if;
  if p_rate >= 1000000000 then raise exception 'The rate is out of range.' using errcode = '22023'; end if;
  if p_effective_date is null then raise exception 'An effective date is required.' using errcode = '22023'; end if;
  if p_rate_type not in ('spot', 'closing', 'average', 'budget') then raise exception 'Unknown rate type.' using errcode = '22023'; end if;
  if p_data_status not in ('simulated', 'operational') then raise exception 'data_status must be simulated or operational.' using errcode = '22023'; end if;
  if v_base = v_quote then raise exception 'Base and quote currencies must differ.' using errcode = '22023'; end if;
  if (select count(*) from public.currencies where code in (v_base, v_quote) and is_active) <> 2 then
    raise exception 'Both currencies must exist and be active.' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_version from public.fx_rates
   where base_currency = v_base and quote_currency = v_quote and effective_date = p_effective_date
     and rate_type = p_rate_type and source = btrim(p_source);
  insert into public.fx_rates (base_currency, quote_currency, rate, effective_date, source, rate_type, version, data_status, created_by)
  values (v_base, v_quote, p_rate, p_effective_date, btrim(p_source), p_rate_type, v_version, p_data_status, v_actor)
  returning id into v_id;
  perform public.investment_audit_write(v_actor, 'fx_rate.created', 'fx_rate', v_id::text, null,
    jsonb_build_object('base', v_base, 'quote', v_quote, 'rate', p_rate, 'effective_date', p_effective_date,
      'source', btrim(p_source), 'rate_type', p_rate_type, 'version', v_version, 'data_status', p_data_status), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.create_fx_rate(text, text, numeric, date, text, text, text, uuid) from public, anon;
grant execute on function public.create_fx_rate(text, text, numeric, date, text, text, text, uuid) to authenticated;

create or replace function public.decide_fx_rate(p_rate_id uuid, p_approve boolean, p_note text default null, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_r public.fx_rates%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('fx_rates', 'approve') then
    raise exception 'You do not have permission to approve FX rates.' using errcode = '42501';
  end if;
  select * into v_r from public.fx_rates where id = p_rate_id for update;
  if not found then raise exception 'FX rate not found.' using errcode = 'P0002'; end if;
  if v_r.approval_status <> 'draft' then raise exception 'This rate has already been decided.' using errcode = '22023'; end if;
  if v_r.created_by = v_actor then raise exception 'You cannot approve a rate you recorded. A second person must decide.' using errcode = '22023'; end if;
  if not p_approve and (v_note is null or char_length(v_note) < 3) then raise exception 'A reason is required to reject a rate.' using errcode = '22023'; end if;
  update public.fx_rates
     set approval_status = case when p_approve then 'approved' else 'rejected' end,
         approved_by = v_actor, approved_at = timezone('utc', now()), decision_note = v_note
   where id = p_rate_id;
  perform public.investment_audit_write(v_actor, case when p_approve then 'fx_rate.approved' else 'fx_rate.rejected' end, 'fx_rate', p_rate_id::text,
    jsonb_build_object('approval_status', 'draft'), jsonb_build_object('approval_status', case when p_approve then 'approved' else 'rejected' end),
    p_rate_id::text, p_correlation);
end;
$$;
revoke all on function public.decide_fx_rate(uuid, boolean, text, uuid) from public, anon;
grant execute on function public.decide_fx_rate(uuid, boolean, text, uuid) to authenticated;

-- Historical lookup. Approved rates only. Direct pair only (no implied inverse or cross rate).
-- Picks the latest approved version per source on the nearest effective date within p_max_age_days.
-- If two different sources have approved rates on that date and no p_source is given, it raises
-- rather than choosing one silently.
create or replace function public.get_fx_rate(
  p_base text, p_quote text, p_date date, p_rate_type text, p_max_age_days int default 0, p_source text default null
) returns table (id uuid, rate numeric, effective_date date, source text, rate_type text, version int, data_status text)
language plpgsql stable set search_path = '' as $$
declare v_date date; v_n int;
begin
  select max(r.effective_date) into v_date from public.fx_rates r
   where r.base_currency = p_base and r.quote_currency = p_quote and r.rate_type = p_rate_type
     and r.approval_status = 'approved' and r.effective_date <= p_date
     and r.effective_date >= p_date - greatest(coalesce(p_max_age_days, 0), 0)
     and (p_source is null or r.source = p_source);
  if v_date is null then return; end if;
  select count(distinct r.source) into v_n from public.fx_rates r
   where r.base_currency = p_base and r.quote_currency = p_quote and r.rate_type = p_rate_type
     and r.approval_status = 'approved' and r.effective_date = v_date and (p_source is null or r.source = p_source);
  if v_n > 1 then
    raise exception 'Several approved sources exist for % to % on %. Specify the source.', p_base, p_quote, v_date using errcode = '22023';
  end if;
  return query
    select r.id, r.rate, r.effective_date, r.source, r.rate_type, r.version, r.data_status
      from public.fx_rates r
     where r.base_currency = p_base and r.quote_currency = p_quote and r.rate_type = p_rate_type
       and r.approval_status = 'approved' and r.effective_date = v_date and (p_source is null or r.source = p_source)
     order by r.version desc limit 1;
end;
$$;
revoke all on function public.get_fx_rate(text, text, date, text, int, text) from public, anon;
grant execute on function public.get_fx_rate(text, text, date, text, int, text) to authenticated;
