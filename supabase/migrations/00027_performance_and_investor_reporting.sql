-- ================================================================
-- 00027: Performance and investor reporting (read side)  (Phase 4)
--
--   * fund_nav_series / fund_period_return: from PUBLISHED NAV records only, exact dates, no interpolation.
--     period return = nav_per_unit(end) / nav_per_unit(start) - 1, truncated to 8 places. It is a unit-price
--     return, which is unaffected by subscriptions (the NAV per unit already absorbs them).
--   * investor_holding_valuation: units x latest published NAV per unit on or before the as-of date, rounded
--     half away from zero to the currency's minor unit. "simple_gain" is value minus amount invested, shown only
--     when every issuance was in the functional currency. It is NOT a return rate.
--   * INVESTOR ACCESS: an investor can read only their OWN holdings, register entries and the published NAV of
--     funds they hold, only while verified, and ONLY for data_status = 'operational'. Simulated data is never
--     exposed to investors, so nothing created while a fund is Proposed can reach one.
--   * Not built: fee accrual, performance fees, money-weighted return, benchmark comparison, statements as files.
-- ================================================================

create or replace function public.investment_my_investor_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select id from public.investor_profiles where user_id = auth.uid() and verification_status = 'verified';
$$;
revoke all on function public.investment_my_investor_ids() from public, anon;
grant execute on function public.investment_my_investor_ids() to authenticated;

create policy fund_interests_investor_select on public.fund_interests for select to authenticated
  using (data_status = 'operational' and investor_profile_id in (select public.investment_my_investor_ids()));
create policy unit_register_investor_select on public.unit_register_entries for select to authenticated
  using (data_status = 'operational' and investor_profile_id in (select public.investment_my_investor_ids()));
create policy fund_nav_investor_select on public.fund_nav_records for select to authenticated
  using (status = 'published' and data_status = 'operational'
         and exists (select 1 from public.fund_interests fi where fi.fund_id = fund_nav_records.fund_id and fi.data_status = 'operational'
                      and fi.investor_profile_id in (select public.investment_my_investor_ids())));

create or replace function public.fund_nav_series(p_fund uuid, p_from date, p_to date, p_data_status text default 'simulated')
returns table (valuation_date date, nav numeric, units_outstanding numeric, nav_per_unit numeric, functional_currency text)
language sql stable set search_path = '' as $$
  select valuation_date, nav, units_outstanding, nav_per_unit, functional_currency
    from public.fund_nav_records
   where fund_id = p_fund and status = 'published' and data_status = p_data_status and valuation_date between p_from and p_to
   order by valuation_date;
$$;

create or replace function public.fund_period_return(p_fund uuid, p_from date, p_to date, p_data_status text default 'simulated')
returns table (start_date date, end_date date, start_nav_per_unit numeric, end_nav_per_unit numeric, period_return numeric)
language plpgsql stable set search_path = '' as $$
declare v_s numeric; v_e numeric;
begin
  if p_from is null or p_to is null or p_to <= p_from then raise exception 'The end date must be after the start date.' using errcode = '22023'; end if;
  select nav_per_unit into v_s from public.fund_nav_records where fund_id = p_fund and status = 'published' and data_status = p_data_status and valuation_date = p_from;
  select nav_per_unit into v_e from public.fund_nav_records where fund_id = p_fund and status = 'published' and data_status = p_data_status and valuation_date = p_to;
  if v_s is null or v_e is null then raise exception 'Published NAV per unit is needed on both dates (no interpolation is done).' using errcode = 'P0002'; end if;
  if v_s <= 0 then raise exception 'The starting NAV per unit must be positive.' using errcode = '22023'; end if;
  return query select p_from, p_to, v_s, v_e, trunc(v_e / v_s - 1, 8);
end;
$$;

create or replace function public.investor_holding_valuation(p_investor uuid, p_fund uuid, p_as_of date, p_data_status text default 'operational')
returns table (units numeric, nav_date date, nav_per_unit numeric, currency text, holding_value numeric, invested numeric, simple_gain numeric, data_status text)
language plpgsql stable security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_staff boolean; v_ds text := coalesce(p_data_status, 'operational'); v_units numeric; v_nav public.fund_nav_records%rowtype; v_min smallint; v_inv numeric; v_n int; v_foreign int; v_val numeric;
begin
  if v_actor is null then raise exception 'Sign in required.' using errcode = '42501'; end if;
  v_staff := public.investment_has_permission('unit_register', 'read');
  if not v_staff then
    if p_investor not in (select public.investment_my_investor_ids()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
    v_ds := 'operational';
  end if;
  if p_as_of is null then raise exception 'An as-of date is required.' using errcode = '22023'; end if;
  select coalesce(sum(u.units), 0), count(*), count(*) filter (where u.currency <> f.functional_currency), coalesce(sum(u.amount), 0)
    into v_units, v_n, v_foreign, v_inv
    from public.unit_register_entries u
    left join public.fund_currency_settings f on f.fund_id = u.fund_id and f.effective_to is null
   where u.fund_id = p_fund and u.investor_profile_id = p_investor and u.data_status = v_ds and u.created_at < (p_as_of + 1)::timestamp at time zone 'utc';
  select n.* into v_nav from public.fund_nav_records n where n.fund_id = p_fund and n.status = 'published' and n.data_status = v_ds and n.valuation_date <= p_as_of and n.nav_per_unit is not null order by n.valuation_date desc limit 1;
  if v_units = 0 or not found then
    return query select v_units, null::date, null::numeric, null::text, null::numeric, null::numeric, null::numeric, v_ds; return;
  end if;
  select minor_unit into v_min from public.currencies where code = v_nav.functional_currency;
  v_val := round(v_units * v_nav.nav_per_unit, v_min);
  return query select v_units, v_nav.valuation_date, v_nav.nav_per_unit, v_nav.functional_currency, v_val,
    case when v_foreign = 0 then v_inv end, case when v_foreign = 0 then v_val - v_inv end, v_ds;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['fund_nav_series(uuid,date,date,text)', 'fund_period_return(uuid,date,date,text)', 'investor_holding_valuation(uuid,uuid,date,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
