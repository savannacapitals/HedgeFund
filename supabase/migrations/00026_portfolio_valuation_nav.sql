-- ================================================================
-- 00026: Portfolio, valuation batches and NAV records  (Phase 4)
--
-- SIMULATED UNTIL ACTIVATED (same rule as Phase 3). Every record carries data_status; 'operational'
-- is refused unless the fund is 'active', and no function sets a fund active.
--
-- WHAT NAV IS HERE (stated so nothing is double counted or guessed)
--   total_assets      = ledger asset balances (accounts NOT flagged excluded_from_nav, posted journals up to the
--                       valuation date, same data_status)  +  approved valuation of the portfolio
--   total_liabilities = ledger liability balances to the valuation date
--   nav               = total_assets - total_liabilities
--   nav_per_unit      = nav / units outstanding, TRUNCATED to 6 places (null when no units exist)
--   units outstanding = unit register issuances created before the end of the valuation date
-- Investments are valued from the approved valuation batch, so any ledger account that holds investments
-- must be flagged excluded_from_nav, otherwise they would be counted twice. The exclusion is recorded
-- on every NAV record (excluded_assets) so it can be reconciled.
--
-- CONTROLS
--   * Prices are entered by a person (no market-data feed) with a source and a price date, and must be no
--     older than the fund's price_max_age_days. Quantities come ONLY from approved holdings; the client
--     never supplies a quantity or a functional value. FX uses an approved rate, same rules as journals.
--   * Holdings: recorded by one person, approved by another. Approved holdings are immutable.
--   * Valuation: prepared -> reviewed -> approved by THREE different people (also table constraints).
--     A review fails if a priced quantity no longer matches the latest approved holding, or a holding is unpriced.
--   * NAV: computed server-side from the approved valuation and the ledger; the computed record is a frozen
--     snapshot (a draft cannot be edited, only discarded). Published by someone other than the preparer and the
--     valuation approver. Published records are immutable; a correction is supersede + recompute.
--   * A NAV cannot be computed while draft journals dated on or before the valuation date exist.
--   * Not built: order/trade recording, fees and performance fees, market-data feeds, distributions.
-- ================================================================

insert into public.investment_permissions (role, resource, action) values
  ('investment_admin','portfolio','read'), ('investment_admin','portfolio','manage'), ('investment_admin','portfolio','record'), ('investment_admin','portfolio','approve'),
  ('investment_admin','valuations','read'), ('investment_admin','valuations','create'), ('investment_admin','valuations','review'), ('investment_admin','valuations','approve'),
  ('investment_admin','nav','read'), ('investment_admin','nav','create'), ('investment_admin','nav','publish'),
  ('portfolio_manager','portfolio','read'), ('portfolio_manager','portfolio','manage'), ('portfolio_manager','portfolio','record'),
  ('portfolio_manager','valuations','read'), ('portfolio_manager','valuations','create'), ('portfolio_manager','nav','read'),
  ('investment_analyst','portfolio','read'), ('investment_analyst','valuations','read'), ('investment_analyst','nav','read'),
  ('fund_accountant','portfolio','read'), ('fund_accountant','valuations','read'), ('fund_accountant','valuations','review'),
  ('fund_accountant','nav','read'), ('fund_accountant','nav','create'),
  ('compliance_officer','portfolio','read'), ('compliance_officer','portfolio','approve'),
  ('compliance_officer','valuations','read'), ('compliance_officer','valuations','approve'),
  ('compliance_officer','nav','read'), ('compliance_officer','nav','publish'),
  ('operations_officer','portfolio','read'), ('operations_officer','valuations','read'), ('operations_officer','nav','read'),
  ('auditor','portfolio','read'), ('auditor','valuations','read'), ('auditor','nav','read');

-- ---------------------------------------------------------------- fund + chart additions
alter table public.funds add column price_max_age_days smallint not null default 7 check (price_max_age_days between 0 and 90);
alter table public.chart_of_accounts add column excluded_from_nav boolean not null default false;

create or replace function public.set_fund_price_max_age(p_fund uuid, p_days int, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_old smallint;
begin
  if v_actor is null or not public.investment_has_permission('funds', 'manage') then raise exception 'You do not have permission to manage funds.' using errcode = '42501'; end if;
  if p_days is null or p_days not between 0 and 90 then raise exception 'The maximum price age must be between 0 and 90 days.' using errcode = '22023'; end if;
  select price_max_age_days into v_old from public.funds where id = p_fund for update;
  if not found then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  update public.funds set price_max_age_days = p_days where id = p_fund;
  perform public.investment_audit_write(v_actor, 'fund.price_max_age_changed', 'fund', p_fund::text, jsonb_build_object('days', v_old), jsonb_build_object('days', p_days), null, p_correlation);
end;
$$;

create or replace function public.set_account_nav_exclusion(p_account uuid, p_excluded boolean, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_old boolean; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('chart_of_accounts', 'manage') then raise exception 'You do not have permission to manage the chart of accounts.' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select excluded_from_nav into v_old from public.chart_of_accounts where id = p_account for update;
  if not found then raise exception 'Account not found.' using errcode = 'P0002'; end if;
  update public.chart_of_accounts set excluded_from_nav = p_excluded where id = p_account;
  perform public.investment_audit_write(v_actor, 'account.nav_exclusion_changed', 'chart_of_accounts', p_account::text,
    jsonb_build_object('excluded_from_nav', v_old), jsonb_build_object('excluded_from_nav', p_excluded, 'reason', v_reason), null, p_correlation);
end;
$$;

create or replace function public.investment_functional_currency_on(p_fund uuid, p_date date)
returns text language sql stable security definer set search_path = '' as $$
  select functional_currency from public.fund_currency_settings
   where fund_id = p_fund and effective_from <= p_date and (effective_to is null or effective_to >= p_date);
$$;
revoke all on function public.investment_functional_currency_on(uuid, date) from public, anon, authenticated;

-- ---------------------------------------------------------------- instruments
create table public.portfolio_instruments (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  instrument_type text not null check (instrument_type in ('equity', 'fixed_income', 'money_market', 'fund_interest', 'cash_equivalent', 'other')),
  currency text not null references public.currencies(code),
  identifier text check (identifier is null or char_length(identifier) between 2 and 40),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (fund_id, name)
);
create or replace function public.portfolio_instruments_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Instruments cannot be deleted. Deactivate them instead.' using errcode = '42501'; end if;
  if new.id <> old.id or new.fund_id <> old.fund_id or new.currency <> old.currency or new.instrument_type <> old.instrument_type then
    raise exception 'An instrument''s fund, currency and type cannot change. Create a new instrument.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger portfolio_instruments_guard_row before update or delete on public.portfolio_instruments for each row execute function public.portfolio_instruments_guard();

create or replace function public.create_portfolio_instrument(p_fund uuid, p_name text, p_type text, p_currency text, p_identifier text default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_cur text := upper(btrim(coalesce(p_currency, ''))); v_ident text := nullif(btrim(coalesce(p_identifier, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('portfolio', 'manage') then raise exception 'You do not have permission to manage the portfolio.' using errcode = '42501'; end if;
  if not exists (select 1 from public.funds where id = p_fund) then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.currencies where code = v_cur and is_active) then raise exception 'Unknown or inactive currency.' using errcode = '22023'; end if;
  begin
    insert into public.portfolio_instruments (fund_id, name, instrument_type, currency, identifier, created_by)
    values (p_fund, btrim(p_name), p_type, v_cur, v_ident, v_actor) returning id into v_id;
  exception when unique_violation then raise exception 'An instrument with that name already exists in this fund.' using errcode = '23505';
  when check_violation then raise exception 'The instrument name, type or identifier is not valid.' using errcode = '22023';
  end;
  perform public.investment_audit_write(v_actor, 'instrument.created', 'portfolio_instrument', v_id::text, null,
    jsonb_build_object('fund_id', p_fund, 'name', btrim(p_name), 'type', p_type, 'currency', v_cur), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.set_portfolio_instrument_active(p_id uuid, p_active boolean, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_old boolean;
begin
  if v_actor is null or not public.investment_has_permission('portfolio', 'manage') then raise exception 'You do not have permission to manage the portfolio.' using errcode = '42501'; end if;
  select is_active into v_old from public.portfolio_instruments where id = p_id for update;
  if not found then raise exception 'Instrument not found.' using errcode = 'P0002'; end if;
  update public.portfolio_instruments set is_active = p_active where id = p_id;
  perform public.investment_audit_write(v_actor, 'instrument.active_changed', 'portfolio_instrument', p_id::text, jsonb_build_object('is_active', v_old), jsonb_build_object('is_active', p_active), null, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- holdings (quantities, as at a date)
create table public.portfolio_holdings (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  instrument_id uuid not null references public.portfolio_instruments(id) on delete restrict,
  as_of_date date not null,
  quantity numeric(24,6) not null check (quantity >= 0),
  status text not null default 'pending_approval' check (status in ('pending_approval', 'approved', 'rejected')),
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references public.profiles(id) on delete restrict,
  decided_by uuid references public.profiles(id) on delete restrict,
  decided_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  constraint holding_decided_shape check ((status <> 'pending_approval') = (decided_at is not null)),
  constraint holding_maker_checker check (decided_by is null or decided_by <> created_by)
);
-- One approved quantity per instrument, date and data status. A different quantity for the same date needs a new date.
create unique index portfolio_holdings_one_approved on public.portfolio_holdings (instrument_id, as_of_date, data_status) where status = 'approved';
create index portfolio_holdings_lookup on public.portfolio_holdings (fund_id, instrument_id, as_of_date) where status = 'approved';

create or replace function public.portfolio_holdings_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Holdings cannot be deleted.' using errcode = '42501'; end if;
  if old.status <> 'pending_approval' then raise exception 'A decided holding record is final. Record a new one.' using errcode = '42501'; end if;
  if (to_jsonb(new) - 'status' - 'decided_by' - 'decided_at' - 'decision_note') is distinct from (to_jsonb(old) - 'status' - 'decided_by' - 'decided_at' - 'decision_note') then
    raise exception 'A holding record cannot be edited.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger portfolio_holdings_guard_row before update or delete on public.portfolio_holdings for each row execute function public.portfolio_holdings_guard();

create or replace function public.record_portfolio_holding(p_instrument uuid, p_as_of date, p_quantity text, p_note text default null, p_data_status text default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_i public.portfolio_instruments%rowtype; v_ds text; v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('portfolio', 'record') then raise exception 'You do not have permission to record holdings.' using errcode = '42501'; end if;
  select * into v_i from public.portfolio_instruments where id = p_instrument;
  if not found then raise exception 'Instrument not found.' using errcode = 'P0002'; end if;
  if not v_i.is_active then raise exception 'That instrument is inactive.' using errcode = '22023'; end if;
  v_ds := public.investment_resolve_data_status(v_i.fund_id, p_data_status);
  if p_as_of is null or p_as_of > current_date then raise exception 'The as-of date is required and cannot be in the future.' using errcode = '22023'; end if;
  if p_quantity is null or p_quantity !~ '^[0-9]{1,18}(\.[0-9]{1,6})?$' then raise exception 'The quantity must be a plain decimal with at most 6 places (0 closes a position).' using errcode = '22023'; end if;
  begin
    insert into public.portfolio_holdings (fund_id, instrument_id, as_of_date, quantity, data_status, note, created_by)
    values (v_i.fund_id, p_instrument, p_as_of, p_quantity::numeric, v_ds, nullif(btrim(coalesce(p_note, '')), ''), v_actor) returning id into v_id;
  exception when check_violation then raise exception 'The note is not valid.' using errcode = '22023'; end;
  perform public.investment_audit_write(v_actor, 'holding.recorded', 'portfolio_holding', v_id::text, null,
    jsonb_build_object('instrument', p_instrument, 'as_of', p_as_of, 'quantity', p_quantity::numeric, 'data_status', v_ds), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.decide_portfolio_holding(p_id uuid, p_approve boolean, p_note text default null, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.portfolio_holdings%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('portfolio', 'approve') then raise exception 'You do not have permission to approve holdings.' using errcode = '42501'; end if;
  select * into v from public.portfolio_holdings where id = p_id for update;
  if not found then raise exception 'Holding record not found.' using errcode = 'P0002'; end if;
  if v.status <> 'pending_approval' then raise exception 'This holding record is already %.', v.status using errcode = '22023'; end if;
  if v.created_by = v_actor then raise exception 'You recorded this holding. A different person must decide it.' using errcode = '22023'; end if;
  if not p_approve and (v_note is null or char_length(v_note) < 3) then raise exception 'A reason is required to reject.' using errcode = '22023'; end if;
  begin
    update public.portfolio_holdings set status = case when p_approve then 'approved' else 'rejected' end, decided_by = v_actor, decided_at = timezone('utc', now()), decision_note = v_note where id = p_id;
  exception when unique_violation then raise exception 'An approved quantity already exists for that instrument and date.' using errcode = '23505'; end;
  perform public.investment_audit_write(v_actor, 'holding.' || case when p_approve then 'approved' else 'rejected' end, 'portfolio_holding', p_id::text, jsonb_build_object('status', 'pending_approval'),
    jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'quantity', v.quantity), p_id::text, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- valuation batches
create table public.valuation_batches (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  valuation_date date not null,
  method text not null check (char_length(btrim(method)) between 3 and 300),
  functional_currency text not null references public.currencies(code),
  status text not null default 'draft' check (status in ('draft', 'reviewed', 'approved', 'rejected', 'discarded', 'superseded')),
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  last_edited_by uuid references public.profiles(id) on delete restrict,
  reviewed_by uuid references public.profiles(id) on delete restrict,
  reviewed_at timestamptz,
  approved_by uuid references public.profiles(id) on delete restrict,
  approved_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint valuation_review_shape check ((status in ('reviewed', 'approved', 'superseded') and reviewed_by is not null) or status in ('draft', 'rejected', 'discarded')),
  constraint valuation_approval_shape check ((status in ('approved', 'superseded')) = (approved_by is not null and approved_at is not null) or status in ('draft', 'reviewed', 'rejected', 'discarded')),
  constraint valuation_reviewer_distinct check (reviewed_by is null or (reviewed_by <> created_by and reviewed_by is distinct from last_edited_by)),
  constraint valuation_approver_distinct check (approved_by is null or (approved_by <> created_by and approved_by is distinct from last_edited_by and approved_by is distinct from reviewed_by))
);
create unique index valuation_batches_one_live on public.valuation_batches (fund_id, valuation_date, data_status) where status in ('draft', 'reviewed', 'approved');

create table public.portfolio_valuations (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.valuation_batches(id) on delete restrict,
  instrument_id uuid not null references public.portfolio_instruments(id) on delete restrict,
  holding_id uuid not null references public.portfolio_holdings(id) on delete restrict,
  quantity numeric(24,6) not null check (quantity >= 0),
  unit_price numeric(24,8) not null check (unit_price >= 0),
  price_currency text not null references public.currencies(code),
  price_source text not null check (char_length(btrim(price_source)) between 3 and 120),
  price_date date not null,
  fx_rate_id uuid references public.fx_rates(id) on delete restrict,
  fx_rate numeric(20,10) not null check (fx_rate > 0),
  value_original numeric(24,4) not null check (value_original >= 0),
  value_functional numeric(24,4) not null check (value_functional >= 0),
  unique (batch_id, instrument_id)
);
create index portfolio_valuations_batch_idx on public.portfolio_valuations (batch_id);

create or replace function public.valuation_batches_guard()
returns trigger language plpgsql set search_path = '' as $$
declare v_keep text[] := array['status', 'updated_at', 'reviewed_by', 'reviewed_at', 'approved_by', 'approved_at', 'decision_note', 'last_edited_by'];
begin
  if tg_op = 'DELETE' then raise exception 'Valuation batches cannot be deleted.' using errcode = '42501'; end if;
  new.updated_at := timezone('utc', now());
  if new.id <> old.id or new.fund_id <> old.fund_id or new.valuation_date <> old.valuation_date or new.data_status <> old.data_status
     or new.created_by <> old.created_by or new.functional_currency <> old.functional_currency then
    raise exception 'A valuation batch''s fund, date, data status and author cannot change.' using errcode = '42501';
  end if;
  if old.status in ('rejected', 'discarded', 'superseded') then raise exception 'A % valuation batch is final.', old.status using errcode = '42501'; end if;
  if old.status = 'approved' and new.status <> 'superseded' then raise exception 'An approved valuation can only be superseded.' using errcode = '42501'; end if;
  if old.status = 'reviewed' and new.status not in ('reviewed', 'approved', 'rejected') then raise exception 'A reviewed valuation can only be approved or rejected.' using errcode = '42501'; end if;
  if old.status in ('reviewed', 'approved') and (to_jsonb(new) - v_keep) is distinct from (to_jsonb(old) - v_keep) then
    raise exception 'A reviewed or approved valuation cannot be edited.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger valuation_batches_guard_row before update or delete on public.valuation_batches for each row execute function public.valuation_batches_guard();

create or replace function public.portfolio_valuations_guard()
returns trigger language plpgsql set search_path = '' as $$
declare v_status text; v_id uuid;
begin
  v_id := case when tg_op = 'DELETE' then old.batch_id else new.batch_id end;
  select status into v_status from public.valuation_batches where id = v_id;
  if v_status is distinct from 'draft' then raise exception 'Valuation lines can only change while the batch is a draft.' using errcode = '42501'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger portfolio_valuations_guard_row before insert or update or delete on public.portfolio_valuations for each row execute function public.portfolio_valuations_guard();
create or replace function public.portfolio_valuations_no_truncate()
returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'Valuation lines cannot be truncated.' using errcode = '42501'; end; $$;
create trigger portfolio_valuations_no_truncate before truncate on public.portfolio_valuations for each statement execute function public.portfolio_valuations_no_truncate();
create trigger valuation_batches_no_truncate before truncate on public.valuation_batches for each statement execute function public.portfolio_valuations_no_truncate();

-- Builds the lines of a draft from the caller's PRICES only. Quantity comes from the latest approved holding.
create or replace function public.valuation_build_lines(p_batch uuid, p_fund uuid, p_date date, p_functional text, p_data_status text, p_lines jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_elem jsonb; v_i int := 0; v_inst public.portfolio_instruments%rowtype; v_h public.portfolio_holdings%rowtype; v_price numeric; v_pdate date;
  v_src text; v_rate numeric; v_rate_id uuid; v_fr public.fx_rates%rowtype; v_omin smallint; v_fmin smallint; v_maxprice smallint; v_maxfx smallint; v_vo numeric; v_vf numeric;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 1 and 500 then raise exception 'A valuation needs between 1 and 500 priced lines.' using errcode = '22023'; end if;
  select minor_unit into v_fmin from public.currencies where code = p_functional;
  select price_max_age_days, fx_max_age_days into v_maxprice, v_maxfx from public.funds where id = p_fund;
  for v_elem in select value from jsonb_array_elements(p_lines) loop
    v_i := v_i + 1;
    if jsonb_typeof(v_elem) <> 'object' then raise exception 'Line %: invalid line.', v_i using errcode = '22023'; end if;
    if jsonb_typeof(v_elem -> 'unit_price') is distinct from 'string' or (v_elem ->> 'unit_price') !~ '^[0-9]{1,16}(\.[0-9]{1,8})?$' then
      raise exception 'Line %: send the unit price as a decimal string (up to 8 places).', v_i using errcode = '22023';
    end if;
    v_price := (v_elem ->> 'unit_price')::numeric;
    begin v_inst := null; select * into v_inst from public.portfolio_instruments where id = (v_elem ->> 'instrument_id')::uuid; exception when others then v_inst := null; end;
    if v_inst.id is null or v_inst.fund_id <> p_fund then raise exception 'Line %: unknown instrument for this fund.', v_i using errcode = '22023'; end if;
    select * into v_h from public.portfolio_holdings where instrument_id = v_inst.id and status = 'approved' and as_of_date <= p_date and data_status = p_data_status order by as_of_date desc limit 1;
    if not found then raise exception 'Line %: no approved holding for % on or before %.', v_i, v_inst.name, p_date using errcode = '22023'; end if;
    v_src := btrim(coalesce(v_elem ->> 'price_source', ''));
    if char_length(v_src) < 3 or char_length(v_src) > 120 then raise exception 'Line %: state the price source (3-120 characters).', v_i using errcode = '22023'; end if;
    begin v_pdate := (v_elem ->> 'price_date')::date; exception when others then v_pdate := null; end;
    if v_pdate is null then raise exception 'Line %: a price date is required.', v_i using errcode = '22023'; end if;
    if v_pdate > p_date then raise exception 'Line %: the price is dated after the valuation date.', v_i using errcode = '22023'; end if;
    if v_pdate < p_date - v_maxprice then raise exception 'Line %: the price is stale (dated %, valuation date %, maximum age % days).', v_i, v_pdate, p_date, v_maxprice using errcode = '22023'; end if;
    select minor_unit into v_omin from public.currencies where code = v_inst.currency;
    if v_inst.currency = p_functional then
      if v_elem ->> 'fx_rate_id' is not null then raise exception 'Line %: no rate is needed for the functional currency.', v_i using errcode = '22023'; end if;
      v_rate := 1; v_rate_id := null;
    else
      begin v_rate_id := (v_elem ->> 'fx_rate_id')::uuid; exception when others then v_rate_id := null; end;
      if v_rate_id is null then raise exception 'Line %: an approved FX rate is required to translate % to %.', v_i, v_inst.currency, p_functional using errcode = '22023'; end if;
      select * into v_fr from public.fx_rates where id = v_rate_id;
      if not found or v_fr.approval_status <> 'approved' then raise exception 'Line %: the FX rate is missing or not approved.', v_i using errcode = '22023'; end if;
      if v_fr.base_currency <> v_inst.currency or v_fr.quote_currency <> p_functional then raise exception 'Line %: that FX rate is for %/%, not %/%.', v_i, v_fr.base_currency, v_fr.quote_currency, v_inst.currency, p_functional using errcode = '22023'; end if;
      if v_fr.rate_type = 'budget' then raise exception 'Line %: budget rates cannot be used for valuations.', v_i using errcode = '22023'; end if;
      if v_fr.effective_date > p_date then raise exception 'Line %: the FX rate is dated after the valuation date.', v_i using errcode = '22023'; end if;
      if v_fr.effective_date < p_date - v_maxfx then raise exception 'Line %: the FX rate is stale.', v_i using errcode = '22023'; end if;
      if p_data_status = 'operational' and v_fr.data_status <> 'operational' then raise exception 'Line %: an operational valuation cannot use a simulated FX rate.', v_i using errcode = '22023'; end if;
      v_rate := v_fr.rate;
    end if;
    v_vo := round(v_h.quantity * v_price, v_omin);
    v_vf := round(v_h.quantity * v_price * v_rate, v_fmin);   -- one rounding step, from unrounded inputs
    begin
      insert into public.portfolio_valuations (batch_id, instrument_id, holding_id, quantity, unit_price, price_currency, price_source, price_date, fx_rate_id, fx_rate, value_original, value_functional)
      values (p_batch, v_inst.id, v_h.id, v_h.quantity, v_price, v_inst.currency, v_src, v_pdate, v_rate_id, v_rate, v_vo, v_vf);
    exception when unique_violation then raise exception 'Line %: that instrument appears twice.', v_i using errcode = '22023'; end;
  end loop;
end;
$$;
revoke all on function public.valuation_build_lines(uuid, uuid, date, text, text, jsonb) from public, anon, authenticated;

create or replace function public.create_valuation_batch(p_fund uuid, p_date date, p_method text, p_lines jsonb, p_data_status text default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_ds text; v_func text;
begin
  if v_actor is null or not public.investment_has_permission('valuations', 'create') then raise exception 'You do not have permission to prepare valuations.' using errcode = '42501'; end if;
  v_ds := public.investment_resolve_data_status(p_fund, p_data_status);
  if p_date is null or p_date > current_date then raise exception 'The valuation date is required and cannot be in the future.' using errcode = '22023'; end if;
  v_func := public.investment_functional_currency_on(p_fund, p_date);
  if v_func is null then raise exception 'The fund has no functional currency on that date.' using errcode = '22023'; end if;
  begin
    insert into public.valuation_batches (fund_id, valuation_date, method, functional_currency, data_status, created_by, last_edited_by)
    values (p_fund, p_date, btrim(coalesce(p_method, '')), v_func, v_ds, v_actor, v_actor) returning id into v_id;
  exception when unique_violation then raise exception 'A live valuation already exists for that fund and date. Supersede or discard it first.' using errcode = '23505';
  when check_violation then raise exception 'State the valuation method (3-300 characters).' using errcode = '22023'; end;
  perform public.valuation_build_lines(v_id, p_fund, p_date, v_func, v_ds, p_lines);
  perform public.investment_audit_write(v_actor, 'valuation.draft_created', 'valuation_batch', v_id::text, null, jsonb_build_object('fund_id', p_fund, 'date', p_date, 'data_status', v_ds), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.replace_valuation_lines(p_batch uuid, p_lines jsonb, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.valuation_batches%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('valuations', 'create') then raise exception 'You do not have permission to edit valuations.' using errcode = '42501'; end if;
  select * into v from public.valuation_batches where id = p_batch for update;
  if not found then raise exception 'Valuation not found.' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'Only a draft valuation can be edited.' using errcode = '22023'; end if;
  delete from public.portfolio_valuations where batch_id = p_batch;
  perform public.valuation_build_lines(p_batch, v.fund_id, v.valuation_date, v.functional_currency, v.data_status, p_lines);
  update public.valuation_batches set last_edited_by = v_actor where id = p_batch;
  perform public.investment_audit_write(v_actor, 'valuation.draft_edited', 'valuation_batch', p_batch::text, null, jsonb_build_object('editor', v_actor), null, p_correlation);
end;
$$;

create or replace function public.discard_valuation_batch(p_batch uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.valuation_batches%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('valuations', 'create') then raise exception 'You do not have permission to edit valuations.' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select * into v from public.valuation_batches where id = p_batch for update;
  if not found then raise exception 'Valuation not found.' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'Only a draft valuation can be discarded.' using errcode = '22023'; end if;
  update public.valuation_batches set status = 'discarded', decision_note = left(v_reason, 500) where id = p_batch;
  perform public.investment_audit_write(v_actor, 'valuation.draft_discarded', 'valuation_batch', p_batch::text, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'discarded', 'reason', v_reason), null, p_correlation);
end;
$$;

-- Review: completeness + quantities still current.
create or replace function public.review_valuation_batch(p_batch uuid, p_note text default null, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.valuation_batches%rowtype; v_missing text; v_stale text;
begin
  if v_actor is null or not public.investment_has_permission('valuations', 'review') then raise exception 'You do not have permission to review valuations.' using errcode = '42501'; end if;
  select * into v from public.valuation_batches where id = p_batch for update;
  if not found then raise exception 'Valuation not found.' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'Only a draft valuation can be reviewed (current: %).', v.status using errcode = '22023'; end if;
  if v_actor = v.created_by or v_actor = v.last_edited_by then raise exception 'You prepared or edited this valuation. A different person must review it.' using errcode = '22023'; end if;
  with latest as (
    select distinct on (h.instrument_id) h.instrument_id, h.id as holding_id, h.quantity
      from public.portfolio_holdings h where h.fund_id = v.fund_id and h.status = 'approved' and h.as_of_date <= v.valuation_date and h.data_status = v.data_status
     order by h.instrument_id, h.as_of_date desc)
  select string_agg(i.name, ', ') into v_missing from latest l join public.portfolio_instruments i on i.id = l.instrument_id
   where l.quantity > 0 and i.is_active and not exists (select 1 from public.portfolio_valuations p where p.batch_id = p_batch and p.instrument_id = l.instrument_id);
  if v_missing is not null then raise exception 'Unpriced holdings: %.', v_missing using errcode = '22023'; end if;
  with latest as (
    select distinct on (h.instrument_id) h.instrument_id, h.id as holding_id
      from public.portfolio_holdings h where h.fund_id = v.fund_id and h.status = 'approved' and h.as_of_date <= v.valuation_date and h.data_status = v.data_status
     order by h.instrument_id, h.as_of_date desc)
  select string_agg(i.name, ', ') into v_stale from public.portfolio_valuations p join latest l on l.instrument_id = p.instrument_id join public.portfolio_instruments i on i.id = p.instrument_id
   where p.batch_id = p_batch and p.holding_id <> l.holding_id;
  if v_stale is not null then raise exception 'The holding changed after pricing for: %. Edit the draft to refresh it.', v_stale using errcode = '22023'; end if;
  update public.valuation_batches set status = 'reviewed', reviewed_by = v_actor, reviewed_at = timezone('utc', now()) where id = p_batch;
  perform public.investment_audit_write(v_actor, 'valuation.reviewed', 'valuation_batch', p_batch::text, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'reviewed', 'note', nullif(btrim(coalesce(p_note, '')), '')), p_batch::text, p_correlation);
end;
$$;

create or replace function public.decide_valuation_batch(p_batch uuid, p_approve boolean, p_note text default null, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.valuation_batches%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('valuations', 'approve') then raise exception 'You do not have permission to approve valuations.' using errcode = '42501'; end if;
  select * into v from public.valuation_batches where id = p_batch for update;
  if not found then raise exception 'Valuation not found.' using errcode = 'P0002'; end if;
  if v.status <> 'reviewed' then raise exception 'Only a reviewed valuation can be decided (current: %).', v.status using errcode = '22023'; end if;
  if v_actor in (v.created_by, v.reviewed_by) or v_actor = v.last_edited_by then raise exception 'The approver must be different from the preparer, any editor and the reviewer.' using errcode = '22023'; end if;
  if not p_approve and (v_note is null or char_length(v_note) < 3) then raise exception 'A reason is required to reject.' using errcode = '22023'; end if;
  if p_approve then
    update public.valuation_batches set status = 'approved', approved_by = v_actor, approved_at = timezone('utc', now()), decision_note = v_note where id = p_batch;
  else
    update public.valuation_batches set status = 'rejected', decision_note = v_note where id = p_batch;
  end if;
  perform public.investment_audit_write(v_actor, 'valuation.' || case when p_approve then 'approved' else 'rejected' end, 'valuation_batch', p_batch::text, jsonb_build_object('status', 'reviewed'),
    jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'note', v_note), p_batch::text, p_correlation);
end;
$$;

create or replace function public.supersede_valuation_batch(p_batch uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.valuation_batches%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('valuations', 'approve') then raise exception 'You do not have permission to approve valuations.' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select * into v from public.valuation_batches where id = p_batch for update;
  if not found then raise exception 'Valuation not found.' using errcode = 'P0002'; end if;
  if v.status <> 'approved' then raise exception 'Only an approved valuation can be superseded.' using errcode = '22023'; end if;
  if exists (select 1 from public.fund_nav_records where valuation_batch_id = p_batch and status in ('draft', 'published')) then
    raise exception 'A NAV record still uses this valuation. Supersede or discard that NAV first.' using errcode = '22023';
  end if;
  update public.valuation_batches set status = 'superseded', decision_note = left(v_reason, 500) where id = p_batch;
  perform public.investment_audit_write(v_actor, 'valuation.superseded', 'valuation_batch', p_batch::text, jsonb_build_object('status', 'approved'), jsonb_build_object('status', 'superseded', 'reason', v_reason), null, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- NAV records
create table public.fund_nav_records (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  valuation_date date not null,
  valuation_batch_id uuid not null references public.valuation_batches(id) on delete restrict,
  functional_currency text not null references public.currencies(code),
  ledger_assets numeric(24,4) not null,
  excluded_assets numeric(24,4) not null,        -- balance of asset accounts flagged excluded_from_nav (information, for reconciliation)
  investments_value numeric(24,4) not null,
  total_assets numeric(24,4) not null,
  total_liabilities numeric(24,4) not null,
  nav numeric(24,4) not null,
  units_outstanding numeric(24,6) not null check (units_outstanding >= 0),
  nav_per_unit numeric(20,6),
  status text not null default 'draft' check (status in ('draft', 'published', 'superseded', 'discarded')),
  data_status text not null check (data_status in ('simulated', 'operational')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  published_by uuid references public.profiles(id) on delete restrict,
  published_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default timezone('utc', now()),
  constraint nav_arithmetic check (total_assets = ledger_assets + investments_value and nav = total_assets - total_liabilities),
  constraint nav_per_unit_shape check ((units_outstanding = 0) = (nav_per_unit is null)),
  constraint nav_published_shape check ((status in ('published', 'superseded')) = (published_by is not null and published_at is not null) or status in ('draft', 'discarded')),
  constraint nav_maker_checker check (published_by is null or published_by <> created_by)
);
create unique index fund_nav_one_live on public.fund_nav_records (fund_id, valuation_date, data_status) where status in ('draft', 'published');

create or replace function public.fund_nav_guard()
returns trigger language plpgsql set search_path = '' as $$
declare v_keep text[] := array['status', 'published_by', 'published_at', 'note'];
begin
  if tg_op = 'DELETE' then raise exception 'NAV records cannot be deleted.' using errcode = '42501'; end if;
  if (to_jsonb(new) - v_keep) is distinct from (to_jsonb(old) - v_keep) then raise exception 'A NAV record is a frozen snapshot. Discard or supersede it and compute a new one.' using errcode = '42501'; end if;
  if old.status in ('discarded', 'superseded') then raise exception 'A % NAV record is final.', old.status using errcode = '42501'; end if;
  if old.status = 'published' and new.status <> 'superseded' then raise exception 'A published NAV can only be superseded.' using errcode = '42501'; end if;
  if old.status = 'draft' and new.status not in ('draft', 'published', 'discarded') then raise exception 'A draft NAV can only be published or discarded.' using errcode = '42501'; end if;
  return new;
end;
$$;
create trigger fund_nav_guard_row before update or delete on public.fund_nav_records for each row execute function public.fund_nav_guard();
create trigger fund_nav_no_truncate before truncate on public.fund_nav_records for each statement execute function public.portfolio_valuations_no_truncate();

create or replace function public.compute_fund_nav(p_fund uuid, p_date date, p_data_status text default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_ds text; v_func text; v_b public.valuation_batches%rowtype; v_la numeric; v_ex numeric; v_ll numeric; v_inv numeric; v_units numeric; v_per numeric; v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('nav', 'create') then raise exception 'You do not have permission to compute NAV.' using errcode = '42501'; end if;
  v_ds := public.investment_resolve_data_status(p_fund, p_data_status);
  if p_date is null or p_date > current_date then raise exception 'The valuation date is required and cannot be in the future.' using errcode = '22023'; end if;
  v_func := public.investment_functional_currency_on(p_fund, p_date);
  if v_func is null then raise exception 'The fund has no functional currency on that date.' using errcode = '22023'; end if;
  select * into v_b from public.valuation_batches where fund_id = p_fund and valuation_date = p_date and data_status = v_ds and status = 'approved';
  if not found then raise exception 'There is no approved valuation for that fund and date.' using errcode = '22023'; end if;
  if v_b.functional_currency <> v_func then raise exception 'The valuation currency differs from the fund''s functional currency.' using errcode = '22023'; end if;
  if exists (select 1 from public.journal_entries where fund_id = p_fund and status = 'draft' and posting_date <= p_date and data_status = v_ds) then
    raise exception 'Draft journals dated on or before % exist. Post or discard them first, so the NAV is complete.', p_date using errcode = '22023';
  end if;
  if exists (select 1 from public.fund_nav_records where fund_id = p_fund and valuation_date = p_date and data_status = v_ds and status in ('draft', 'published')) then
    raise exception 'A NAV record already exists for that date. Discard the draft or supersede the published record first.' using errcode = '23505';
  end if;
  select coalesce(sum(case when not a.excluded_from_nav then l.debit - l.credit else 0 end), 0),
         coalesce(sum(case when a.excluded_from_nav then l.debit - l.credit else 0 end), 0)
    into v_la, v_ex
    from public.journal_lines l join public.journal_entries e on e.id = l.journal_entry_id join public.chart_of_accounts a on a.id = l.account_id
   where e.fund_id = p_fund and e.status in ('posted', 'reversed') and e.posting_date <= p_date and e.data_status = v_ds and a.account_type = 'asset';
  select coalesce(sum(l.credit - l.debit), 0) into v_ll
    from public.journal_lines l join public.journal_entries e on e.id = l.journal_entry_id join public.chart_of_accounts a on a.id = l.account_id
   where e.fund_id = p_fund and e.status in ('posted', 'reversed') and e.posting_date <= p_date and e.data_status = v_ds and a.account_type = 'liability';
  select coalesce(sum(value_functional), 0) into v_inv from public.portfolio_valuations where batch_id = v_b.id;
  select coalesce(sum(units), 0) into v_units from public.unit_register_entries where fund_id = p_fund and data_status = v_ds and created_at < (p_date + 1)::timestamp at time zone 'utc';
  v_per := case when v_units > 0 then trunc((v_la + v_inv - v_ll) / v_units, 6) end;
  insert into public.fund_nav_records (fund_id, valuation_date, valuation_batch_id, functional_currency, ledger_assets, excluded_assets, investments_value, total_assets, total_liabilities, nav, units_outstanding, nav_per_unit, data_status, created_by)
  values (p_fund, p_date, v_b.id, v_func, v_la, v_ex, v_inv, v_la + v_inv, v_ll, v_la + v_inv - v_ll, v_units, v_per, v_ds, v_actor) returning id into v_id;
  perform public.investment_audit_write(v_actor, 'nav.computed', 'fund_nav_record', v_id::text, null,
    jsonb_build_object('fund_id', p_fund, 'date', p_date, 'nav', v_la + v_inv - v_ll, 'units', v_units, 'nav_per_unit', v_per, 'data_status', v_ds, 'valuation_batch', v_b.id), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.discard_nav_draft(p_nav uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.fund_nav_records%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('nav', 'create') then raise exception 'You do not have permission to compute NAV.' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select * into v from public.fund_nav_records where id = p_nav for update;
  if not found then raise exception 'NAV record not found.' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'Only a draft NAV can be discarded.' using errcode = '22023'; end if;
  update public.fund_nav_records set status = 'discarded', note = left(v_reason, 500) where id = p_nav;
  perform public.investment_audit_write(v_actor, 'nav.discarded', 'fund_nav_record', p_nav::text, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'discarded', 'reason', v_reason), null, p_correlation);
end;
$$;

create or replace function public.publish_fund_nav(p_nav uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.fund_nav_records%rowtype; v_b public.valuation_batches%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('nav', 'publish') then raise exception 'You do not have permission to publish NAV.' using errcode = '42501'; end if;
  select * into v from public.fund_nav_records where id = p_nav for update;
  if not found then raise exception 'NAV record not found.' using errcode = 'P0002'; end if;
  if v.status <> 'draft' then raise exception 'Only a draft NAV can be published (current: %).', v.status using errcode = '22023'; end if;
  select * into v_b from public.valuation_batches where id = v.valuation_batch_id for update;
  if v_b.status <> 'approved' then raise exception 'The valuation behind this NAV is no longer approved.' using errcode = '22023'; end if;
  if v_actor = v.created_by or v_actor = v_b.approved_by then raise exception 'The publisher must be different from the person who computed the NAV and the person who approved the valuation.' using errcode = '22023'; end if;
  perform public.investment_resolve_data_status(v.fund_id, v.data_status);
  if exists (select 1 from public.journal_entries where fund_id = v.fund_id and status = 'draft' and posting_date <= v.valuation_date and data_status = v.data_status) then
    raise exception 'Draft journals dated on or before the valuation date now exist. Discard this NAV and recompute.' using errcode = '22023';
  end if;
  update public.fund_nav_records set status = 'published', published_by = v_actor, published_at = timezone('utc', now()) where id = p_nav;
  perform public.investment_audit_write(v_actor, 'nav.published', 'fund_nav_record', p_nav::text, jsonb_build_object('status', 'draft'),
    jsonb_build_object('status', 'published', 'nav', v.nav, 'nav_per_unit', v.nav_per_unit, 'date', v.valuation_date), p_nav::text, p_correlation);
end;
$$;

create or replace function public.supersede_fund_nav(p_nav uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.fund_nav_records%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('nav', 'publish') then raise exception 'You do not have permission to publish NAV.' using errcode = '42501'; end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select * into v from public.fund_nav_records where id = p_nav for update;
  if not found then raise exception 'NAV record not found.' using errcode = 'P0002'; end if;
  if v.status <> 'published' then raise exception 'Only a published NAV can be superseded.' using errcode = '22023'; end if;
  if v.published_by = v_actor then raise exception 'You published this NAV. A different person must supersede it.' using errcode = '22023'; end if;
  update public.fund_nav_records set status = 'superseded', note = left(v_reason, 500) where id = p_nav;
  perform public.investment_audit_write(v_actor, 'nav.superseded', 'fund_nav_record', p_nav::text, jsonb_build_object('status', 'published'), jsonb_build_object('status', 'superseded', 'reason', v_reason), p_nav::text, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- RLS (select only) and grants
alter table public.portfolio_instruments enable row level security;
alter table public.portfolio_holdings enable row level security;
alter table public.valuation_batches enable row level security;
alter table public.portfolio_valuations enable row level security;
alter table public.fund_nav_records enable row level security;
revoke all on public.portfolio_instruments, public.portfolio_holdings, public.valuation_batches, public.portfolio_valuations, public.fund_nav_records from anon, authenticated;
grant select on public.portfolio_instruments, public.portfolio_holdings, public.valuation_batches, public.portfolio_valuations, public.fund_nav_records to authenticated;
create policy portfolio_instruments_select on public.portfolio_instruments for select to authenticated using (public.investment_has_permission('portfolio', 'read'));
create policy portfolio_holdings_select on public.portfolio_holdings for select to authenticated using (public.investment_has_permission('portfolio', 'read'));
create policy valuation_batches_select on public.valuation_batches for select to authenticated using (public.investment_has_permission('valuations', 'read'));
create policy portfolio_valuations_select on public.portfolio_valuations for select to authenticated using (public.investment_has_permission('valuations', 'read'));
create policy fund_nav_staff_select on public.fund_nav_records for select to authenticated using (public.investment_has_permission('nav', 'read'));

do $$
declare f text;
begin
  foreach f in array array[
    'set_fund_price_max_age(uuid,int,uuid)', 'set_account_nav_exclusion(uuid,boolean,text,uuid)',
    'create_portfolio_instrument(uuid,text,text,text,text,uuid)', 'set_portfolio_instrument_active(uuid,boolean,uuid)',
    'record_portfolio_holding(uuid,date,text,text,text,uuid)', 'decide_portfolio_holding(uuid,boolean,text,uuid)',
    'create_valuation_batch(uuid,date,text,jsonb,text,uuid)', 'replace_valuation_lines(uuid,jsonb,uuid)', 'discard_valuation_batch(uuid,text,uuid)',
    'review_valuation_batch(uuid,text,uuid)', 'decide_valuation_batch(uuid,boolean,text,uuid)', 'supersede_valuation_batch(uuid,text,uuid)',
    'compute_fund_nav(uuid,date,text,uuid)', 'discard_nav_draft(uuid,text,uuid)', 'publish_fund_nav(uuid,uuid)', 'supersede_fund_nav(uuid,text,uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
