-- 00045: tier fees and investor account statements.
--
-- Each investor has fee terms set by tier (Emerging Investors, Private Wealth, Institutional). After a NAV is published, a fee run
-- works out, for each unit lot an investor holds, the management fee (rate x value x days / 365) and the performance fee
-- (rate x profit above the lot's high-water mark, no hurdle). A second person publishes the run. Investors then see gross value,
-- fees and net value. Charges never change units or the NAV itself: they are the amount owed to the manager, which the accountant
-- books as fee income by journal.
-- Safe to run more than once.

create table if not exists public.investor_fee_terms (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  tier text not null check (tier in ('emerging', 'private_wealth', 'institutional')),
  management_rate numeric(8,6) not null check (management_rate >= 0 and management_rate <= 0.10),
  performance_rate numeric(8,6) not null check (performance_rate >= 0 and performance_rate <= 0.50),
  effective_from date not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  unique (fund_id, investor_profile_id, effective_from)
);

create table if not exists public.investor_fee_runs (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  nav_record_id uuid not null references public.fund_nav_records(id) on delete restrict,
  valuation_date date not null,
  data_status text not null check (data_status in ('simulated', 'operational')),
  status text not null default 'draft' check (status in ('draft', 'published', 'discarded')),
  calculated_by uuid not null references public.profiles(id) on delete restrict,
  published_by uuid references public.profiles(id) on delete restrict,
  published_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint fee_run_published_shape check ((status = 'published') = (published_by is not null and published_at is not null)),
  constraint fee_run_maker_checker check (published_by is null or published_by <> calculated_by)
);
create unique index if not exists fee_run_one_live on public.investor_fee_runs (nav_record_id) where status in ('draft', 'published');

create table if not exists public.investor_fee_charges (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.investor_fee_runs(id) on delete restrict,
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  register_entry_id bigint not null references public.unit_register_entries(id) on delete restrict,
  valuation_date date not null,
  tier text not null,
  units numeric(24,6) not null,
  currency text not null references public.currencies(code),           -- the fund's functional currency
  gross_nav_per_unit numeric(20,6) not null,
  lot_amount numeric(24,4) not null,
  lot_currency text not null,
  days int not null check (days >= 0),
  management_rate numeric(8,6) not null,
  performance_rate numeric(8,6) not null,
  hwm_before numeric(20,6) not null,
  management_fee numeric(24,4) not null check (management_fee >= 0),
  performance_fee numeric(24,4) not null check (performance_fee >= 0),
  net_per_unit_after numeric(20,6) not null,
  unique (run_id, register_entry_id)
);
create index if not exists fee_charges_investor_idx on public.investor_fee_charges (fund_id, investor_profile_id, valuation_date);

create or replace function public.fee_rows_append_only()
returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Fee terms and charges are a permanent record and cannot be changed or deleted.' using errcode = '42501'; end;
$$;
drop trigger if exists fee_terms_append_only on public.investor_fee_terms;
create trigger fee_terms_append_only before update or delete on public.investor_fee_terms for each row execute function public.fee_rows_append_only();
drop trigger if exists fee_charges_append_only on public.investor_fee_charges;
create trigger fee_charges_append_only before update or delete on public.investor_fee_charges for each row execute function public.fee_rows_append_only();

alter table public.investor_fee_terms enable row level security;
alter table public.investor_fee_runs enable row level security;
alter table public.investor_fee_charges enable row level security;
revoke all on public.investor_fee_terms, public.investor_fee_runs, public.investor_fee_charges from anon, authenticated;
grant select on public.investor_fee_terms, public.investor_fee_runs, public.investor_fee_charges to authenticated;
drop policy if exists fee_terms_select on public.investor_fee_terms;
create policy fee_terms_select on public.investor_fee_terms for select to authenticated using (public.investment_has_permission('nav', 'read'));
drop policy if exists fee_runs_select on public.investor_fee_runs;
create policy fee_runs_select on public.investor_fee_runs for select to authenticated using (public.investment_has_permission('nav', 'read'));
drop policy if exists fee_charges_select on public.investor_fee_charges;
create policy fee_charges_select on public.investor_fee_charges for select to authenticated using (public.investment_has_permission('nav', 'read'));

-- ---------------------------------------------------------------- terms
create or replace function public.set_investor_fee_terms(p_fund uuid, p_investor uuid, p_tier text, p_performance_rate numeric default null, p_effective_from date default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_mgmt numeric; v_perf numeric; v_from date := coalesce(p_effective_from, current_date); v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('funds', 'manage') then raise exception 'You do not have permission to set fee terms.' using errcode = '42501'; end if;
  if not exists (select 1 from public.funds where id = p_fund) then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.investor_profiles where id = p_investor) then raise exception 'Investor not found.' using errcode = 'P0002'; end if;
  if p_tier = 'emerging' then v_mgmt := 0.02; v_perf := 0;
  elsif p_tier = 'private_wealth' then v_mgmt := 0.015; v_perf := 0.15;
  elsif p_tier = 'institutional' then v_mgmt := 0.01; v_perf := p_performance_rate;
  else raise exception 'Choose a tier: emerging, private_wealth or institutional.' using errcode = '22023'; end if;
  if p_tier = 'institutional' then
    if v_perf is null or v_perf < 0 or v_perf > 0.30 then raise exception 'Institutional performance fee is negotiated: enter the agreed rate between 0 and 0.30 (for example 0.12 for 12%%).' using errcode = '22023'; end if;
  elsif p_performance_rate is not null then
    raise exception 'The performance fee rate is fixed for this tier. Only Institutional is negotiated.' using errcode = '22023';
  end if;
  if exists (select 1 from public.investor_fee_charges c join public.investor_fee_runs r on r.id = c.run_id
              where c.fund_id = p_fund and c.investor_profile_id = p_investor and r.status = 'published' and c.valuation_date >= v_from) then
    raise exception 'Fees have already been published from that date. Choose a later effective date.' using errcode = '22023';
  end if;
  begin
    insert into public.investor_fee_terms (fund_id, investor_profile_id, tier, management_rate, performance_rate, effective_from, created_by)
    values (p_fund, p_investor, p_tier, v_mgmt, v_perf, v_from, v_actor) returning id into v_id;
  exception when unique_violation then raise exception 'Terms already exist for that investor from that date.' using errcode = '23505'; end;
  perform public.investment_audit_write(v_actor, 'fee_terms.set', 'investor_fee_terms', v_id::text, null, jsonb_build_object('fund_id', p_fund, 'investor', p_investor, 'tier', p_tier, 'management_rate', v_mgmt, 'performance_rate', v_perf, 'effective_from', v_from), v_id::text, p_correlation);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- calculate / publish / discard
create or replace function public.calculate_investor_fees(p_nav uuid, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); n public.fund_nav_records%rowtype; v_run uuid; l record; tm public.investor_fee_terms%rowtype;
  v_min smallint; v_missing int := 0; v_lots int := 0; v_start date; v_days int; v_prior_fees numeric; v_prior_hwm numeric; v_first_nav numeric;
  v_hwm_start numeric; v_hwm numeric; v_gross numeric; v_mgmt numeric; v_net_pre numeric; v_pre_pu numeric; v_perf numeric; v_after numeric; v_prev date; v_unpublished date;
begin
  if v_actor is null or not public.investment_has_permission('nav', 'create') then raise exception 'You do not have permission to calculate fees.' using errcode = '42501'; end if;
  select * into n from public.fund_nav_records where id = p_nav for update;
  if not found then raise exception 'NAV record not found.' using errcode = 'P0002'; end if;
  if n.status <> 'published' or n.nav_per_unit is null then raise exception 'Fees are calculated from a published NAV that has units outstanding.' using errcode = '22023'; end if;
  if exists (select 1 from public.investor_fee_runs r where r.nav_record_id = p_nav and r.status in ('draft', 'published')) then
    raise exception 'Fees for this NAV have already been calculated. Discard the draft first to recalculate.' using errcode = '22023';
  end if;
  select min(x.valuation_date) into v_unpublished from public.fund_nav_records x
   where x.fund_id = n.fund_id and x.data_status = n.data_status and x.status = 'published' and x.nav_per_unit is not null and x.valuation_date < n.valuation_date
     and exists (select 1 from public.unit_register_entries u where u.fund_id = x.fund_id and u.data_status = x.data_status and (u.created_at at time zone 'utc')::date <= x.valuation_date)
     and not exists (select 1 from public.investor_fee_runs r where r.nav_record_id = x.id and r.status = 'published');
  if v_unpublished is not null then raise exception 'Publish the fees for the % valuation first. Fees are applied in date order.', v_unpublished using errcode = '22023'; end if;
  select minor_unit into v_min from public.currencies where code = n.functional_currency;
  insert into public.investor_fee_runs (fund_id, nav_record_id, valuation_date, data_status, calculated_by) values (n.fund_id, n.id, n.valuation_date, n.data_status, v_actor) returning id into v_run;
  for l in
    select u.id, u.investor_profile_id, u.units, u.unit_price, u.currency, u.amount, (u.created_at at time zone 'utc')::date as issued_on
      from public.unit_register_entries u
     where u.fund_id = n.fund_id and u.data_status = n.data_status and (u.created_at at time zone 'utc')::date <= n.valuation_date
     order by u.investor_profile_id, u.id
  loop
    v_lots := v_lots + 1;
    select t.* into tm from public.investor_fee_terms t where t.fund_id = n.fund_id and t.investor_profile_id = l.investor_profile_id and t.effective_from <= n.valuation_date order by t.effective_from desc limit 1;
    if not found then v_missing := v_missing + 1; continue; end if;
    select max(c.valuation_date), coalesce(sum(c.management_fee + c.performance_fee), 0), max(c.net_per_unit_after)
      into v_prev, v_prior_fees, v_prior_hwm
      from public.investor_fee_charges c join public.investor_fee_runs r on r.id = c.run_id
     where c.register_entry_id = l.id and r.status = 'published' and c.valuation_date < n.valuation_date;
    select c.gross_nav_per_unit into v_first_nav from public.investor_fee_charges c join public.investor_fee_runs r on r.id = c.run_id
     where c.register_entry_id = l.id and r.status = 'published' order by c.valuation_date limit 1;
    v_start := coalesce(v_prev, l.issued_on);
    v_days := greatest(n.valuation_date - v_start, 0);
    v_hwm_start := case when l.currency = n.functional_currency then l.unit_price else coalesce(v_first_nav, n.nav_per_unit) end;
    v_hwm := greatest(v_hwm_start, coalesce(v_prior_hwm, v_hwm_start));
    v_gross := l.units * n.nav_per_unit;
    v_mgmt := round(v_gross * tm.management_rate * v_days / 365, v_min);
    v_net_pre := v_gross - v_prior_fees - v_mgmt;
    v_pre_pu := v_net_pre / l.units;
    v_perf := round(l.units * greatest(0, v_pre_pu - v_hwm) * tm.performance_rate, v_min);
    v_after := round((v_net_pre - v_perf) / l.units, 6);
    insert into public.investor_fee_charges (run_id, fund_id, investor_profile_id, register_entry_id, valuation_date, tier, units, currency, gross_nav_per_unit, lot_amount, lot_currency, days,
                                             management_rate, performance_rate, hwm_before, management_fee, performance_fee, net_per_unit_after)
    values (v_run, n.fund_id, l.investor_profile_id, l.id, n.valuation_date, tm.tier, l.units, n.functional_currency, n.nav_per_unit, l.amount, l.currency, v_days,
            tm.management_rate, tm.performance_rate, round(v_hwm, 6), v_mgmt, v_perf, v_after);
  end loop;
  if v_lots = 0 then raise exception 'No units are held at that date.' using errcode = '22023'; end if;
  if v_missing > 0 then raise exception '% unit holding(s) belong to investors with no fee terms. Set each investor''s tier first (Fees page).', v_missing using errcode = '22023'; end if;
  perform public.investment_audit_write(v_actor, 'fees.calculated', 'investor_fee_run', v_run::text, null, jsonb_build_object('nav_record', p_nav, 'valuation_date', n.valuation_date, 'lots', v_lots), v_run::text, p_correlation);
  return v_run;
end;
$$;

create or replace function public.publish_investor_fees(p_run uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); r public.investor_fee_runs%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('nav', 'publish') then raise exception 'You do not have permission to publish fees.' using errcode = '42501'; end if;
  select * into r from public.investor_fee_runs where id = p_run for update;
  if not found then raise exception 'Fee run not found.' using errcode = 'P0002'; end if;
  if r.status <> 'draft' then raise exception 'This fee run is already %.', r.status using errcode = '22023'; end if;
  if r.calculated_by = v_actor then raise exception 'You calculated these fees. A different person must publish them.' using errcode = '22023'; end if;
  update public.investor_fee_runs set status = 'published', published_by = v_actor, published_at = timezone('utc', now()) where id = p_run;
  perform public.investment_audit_write(v_actor, 'fees.published', 'investor_fee_run', p_run::text, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'published'), p_run::text, p_correlation);
end;
$$;

create or replace function public.discard_investor_fees(p_run uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); r public.investor_fee_runs%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('nav', 'create') then raise exception 'You do not have permission to discard fees.' using errcode = '42501'; end if;
  select * into r from public.investor_fee_runs where id = p_run for update;
  if not found then raise exception 'Fee run not found.' using errcode = 'P0002'; end if;
  if r.status <> 'draft' then raise exception 'Only a draft fee run can be discarded.' using errcode = '22023'; end if;
  update public.investor_fee_runs set status = 'discarded' where id = p_run;
  perform public.investment_audit_write(v_actor, 'fees.discarded', 'investor_fee_run', p_run::text, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'discarded'), p_run::text, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- what an investor sees
create or replace function public.investor_account_periods(p_investor uuid, p_fund uuid, p_data_status text default 'operational')
returns table (valuation_date date, tier text, units numeric, nav_per_unit numeric, currency text, gross_value numeric, management_fee numeric, performance_fee numeric, fees_to_date numeric, net_value numeric, invested numeric)
language plpgsql stable security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_ds text := coalesce(p_data_status, 'operational');
begin
  if v_actor is null then raise exception 'Sign in required.' using errcode = '42501'; end if;
  if not public.investment_has_permission('unit_register', 'read') then
    if p_investor not in (select public.investment_my_investor_ids()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
    v_ds := 'operational';
  end if;
  return query
  with per as (
    select c.valuation_date as d, max(c.tier) as tr, sum(c.units) as u, max(c.gross_nav_per_unit) as npu, max(c.currency) as cur,
           sum(c.units * c.gross_nav_per_unit) as g, sum(c.management_fee) as m, sum(c.performance_fee) as p,
           case when bool_and(c.lot_currency = c.currency) then sum(c.lot_amount) end as inv
      from public.investor_fee_charges c join public.investor_fee_runs r on r.id = c.run_id
     where r.status = 'published' and r.data_status = v_ds and c.fund_id = p_fund and c.investor_profile_id = p_investor
     group by c.valuation_date
  ), cum as (
    select per.*, sum(per.m + per.p) over (order by per.d) as f from per
  )
  select cum.d, cum.tr, cum.u, cum.npu, cum.cur, round(cum.g, cu.minor_unit), cum.m, cum.p, cum.f, round(cum.g - cum.f, cu.minor_unit), cum.inv
    from cum join public.currencies cu on cu.code = cum.cur
   order by cum.d;
end;
$$;

-- True once the fund has published any fee run. The portal then shows net values only, so an investor never sees a gross figure that later drops.
create or replace function public.fund_fees_active(p_fund uuid, p_data_status text default 'operational')
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required.' using errcode = '42501'; end if;
  return exists (select 1 from public.investor_fee_runs r where r.fund_id = p_fund and r.status = 'published' and r.data_status = coalesce(p_data_status, 'operational'));
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['set_investor_fee_terms(uuid,uuid,text,numeric,date,uuid)', 'calculate_investor_fees(uuid,uuid)', 'publish_investor_fees(uuid,uuid)', 'discard_investor_fees(uuid,uuid)', 'investor_account_periods(uuid,uuid,text)', 'fund_fees_active(uuid,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
