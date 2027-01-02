-- ================================================================
-- 00050: Fewer manual steps between fund, fees and the company books
--
--  1. When a NAV is published, a DRAFT fee run for it is prepared automatically, recorded as calculated by the person
--     who published the NAV. A different person still has to publish the fee run (unchanged rule). If a draft cannot be
--     prepared (for example an investor has no tier yet) the NAV is still published and the reason is kept in
--     investor_fee_auto_attempts for the Fees page to show.
--  2. When a fee run for real (operational) money is published, its management and performance fees are booked as
--     income of the investment side in the company books, once, tied to that run. Only KES and USD can be booked
--     there; a run in another currency is left out and noted.
--  3. The founder's phone gets a generic alert when a draft is ready to publish.
-- Fees booked automatically from earlier runs are NOT added: use book_published_fee_runs() once, if wanted, after
-- checking that fee income was not already typed in by hand for those dates.
-- Safe to run more than once.
-- ================================================================

-- company books: where an entry came from, so the same source is never booked twice
alter table public.company_entries add column if not exists source_table text;
alter table public.company_entries add column if not exists source_id uuid;
create unique index if not exists company_entry_one_per_source on public.company_entries (source_table, source_id, category, currency) where source_table is not null and voided_at is null;

create table if not exists public.investor_fee_auto_attempts (
  nav_record_id uuid primary key references public.fund_nav_records(id) on delete cascade,
  status text not null check (status in ('drafted', 'skipped')),
  run_id uuid references public.investor_fee_runs(id) on delete set null,
  message text check (message is null or char_length(message) <= 500),
  created_at timestamptz not null default timezone('utc', now())
);
revoke all on public.investor_fee_auto_attempts from anon, authenticated;
grant select on public.investor_fee_auto_attempts to authenticated;
alter table public.investor_fee_auto_attempts enable row level security;
drop policy if exists fee_auto_attempts_staff_select on public.investor_fee_auto_attempts;
create policy fee_auto_attempts_staff_select on public.investor_fee_auto_attempts for select to authenticated using (public.investment_has_permission('nav', 'read'));

-- the fee calculation, callable for a named person (used by the automatic draft and by the wrapper below)
create or replace function public.calculate_investor_fees_as(p_nav uuid, p_actor uuid, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := p_actor; n public.fund_nav_records%rowtype; v_run uuid; l record; tm public.investor_fee_terms%rowtype;
  v_min smallint; v_missing int := 0; v_lots int := 0; v_start date; v_days int; v_prior_fees numeric; v_prior_hwm numeric; v_first_nav numeric;
  v_hwm_start numeric; v_hwm numeric; v_gross numeric; v_mgmt numeric; v_net_pre numeric; v_pre_pu numeric; v_perf numeric; v_after numeric; v_prev date; v_unpublished date;
begin
  if v_actor is null then raise exception 'Fees need a person to be recorded as calculating them.' using errcode = '42501'; end if;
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

revoke all on function public.calculate_investor_fees_as(uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.calculate_investor_fees(p_nav uuid, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.investment_has_permission('nav', 'create') then raise exception 'You do not have permission to calculate fees.' using errcode = '42501'; end if;
  return public.calculate_investor_fees_as(p_nav, auth.uid(), p_correlation);
end;
$$;
revoke all on function public.calculate_investor_fees(uuid, uuid) from public, anon;
grant execute on function public.calculate_investor_fees(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- 1. a draft fee run after every published NAV
create or replace function public.auto_draft_investor_fees() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_run uuid;
begin
  if not (old.status = 'draft' and new.status = 'published' and new.data_status = 'operational' and new.nav_per_unit is not null and new.published_by is not null) then return new; end if;
  begin
    v_run := public.calculate_investor_fees_as(new.id, new.published_by);
    insert into public.investor_fee_auto_attempts (nav_record_id, status, run_id) values (new.id, 'drafted', v_run)
      on conflict (nav_record_id) do update set status = 'drafted', run_id = excluded.run_id, message = null, created_at = now();
    begin
      insert into public.founder_alerts (kind, topic, ref_table, ref_id) values ('fee_draft', 'requests', 'investor_fee_runs', v_run::text) on conflict do nothing;
    exception when others then null;
    end;
  exception when others then
    insert into public.investor_fee_auto_attempts (nav_record_id, status, message) values (new.id, 'skipped', left(sqlerrm, 500))
      on conflict (nav_record_id) do update set status = 'skipped', run_id = null, message = excluded.message, created_at = now();
  end;
  return new;
end $$;
revoke all on function public.auto_draft_investor_fees() from public, anon, authenticated;
drop trigger if exists auto_draft_fees on public.fund_nav_records;
create trigger auto_draft_fees after update of status on public.fund_nav_records for each row execute function public.auto_draft_investor_fees();

-- ---------------------------------------------------------------- 2. published fees become company income
create or replace function public.book_fee_run(p_run uuid) returns int language plpgsql security definer set search_path = '' as $$
declare r public.investor_fee_runs%rowtype; c record; v_count int := 0;
begin
  select * into r from public.investor_fee_runs where id = p_run;
  if not found or r.status <> 'published' or r.data_status <> 'operational' or r.published_by is null then return 0; end if;
  for c in
    select ch.currency, sum(ch.management_fee) m, sum(ch.performance_fee) p from public.investor_fee_charges ch where ch.run_id = p_run group by ch.currency
  loop
    if c.currency not in ('KES', 'USD') then
      raise warning 'Fee run % in % was not booked: the company books hold KES and USD only.', p_run, c.currency;
      continue;
    end if;
    if c.m > 0 then
      insert into public.company_entries (entry_date, direction, category, unit, amount, currency, note, created_by, source_table, source_id)
      values (r.valuation_date, 'in', 'Management fees', 'investment', c.m, c.currency, 'Fee run ' || r.valuation_date, r.published_by, 'investor_fee_runs', p_run) on conflict do nothing;
      v_count := v_count + 1;
    end if;
    if c.p > 0 then
      insert into public.company_entries (entry_date, direction, category, unit, amount, currency, note, created_by, source_table, source_id)
      values (r.valuation_date, 'in', 'Performance fees', 'investment', c.p, c.currency, 'Fee run ' || r.valuation_date, r.published_by, 'investor_fee_runs', p_run) on conflict do nothing;
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end $$;
revoke all on function public.book_fee_run(uuid) from public, anon, authenticated;

create or replace function public.book_fee_run_trigger() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'draft' and new.status = 'published' then
    begin
      perform public.book_fee_run(new.id);
    exception when others then
      raise warning 'Fee income for run % was not booked: %', new.id, sqlerrm;
    end;
  end if;
  return new;
end $$;
revoke all on function public.book_fee_run_trigger() from public, anon, authenticated;
drop trigger if exists book_fees on public.investor_fee_runs;
create trigger book_fees after update of status on public.investor_fee_runs for each row execute function public.book_fee_run_trigger();

-- Optional, run by hand once: books every already published operational fee run that is not booked yet.
create or replace function public.book_published_fee_runs() returns int language plpgsql security definer set search_path = '' as $$
declare r record; v_total int := 0;
begin
  if auth.uid() is not null and not public.investment_has_permission('funds', 'manage') then raise exception 'Not permitted.' using errcode = '42501'; end if;
  for r in select id from public.investor_fee_runs where status = 'published' and data_status = 'operational' order by valuation_date loop
    v_total := v_total + public.book_fee_run(r.id);
  end loop;
  return v_total;
end $$;
revoke all on function public.book_published_fee_runs() from public, anon;
grant execute on function public.book_published_fee_runs() to authenticated;
