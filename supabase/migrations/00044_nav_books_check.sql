-- 00044: two fixes found by running the valuation -> NAV chain end to end.
--
-- 1. A fund that holds only cash could not get a NAV, because a valuation needed at least one priced line. That is exactly the
--    position after money arrives and before anything is bought. An empty list of lines is now a valid valuation.
-- 2. A NAV could be published while the books did not contain the money received, so an investor saw a false loss.
--    NAV computation (operational records) now refuses while any confirmed receipt has no posted journal linked, and a new
--    action links the journal to the receipt after the fact (the order of the steps no longer matters).
-- Safe to run more than once.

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
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' then raise exception 'Send the valuation lines as a list (it may be empty when the fund holds only cash).' using errcode = '22023'; end if;
  -- A fund that holds only cash has nothing to price: an empty list is a valid valuation, and the NAV is then the ledger assets less liabilities.
  if jsonb_array_length(p_lines) > 0 then
    perform public.valuation_build_lines(v_id, p_fund, p_date, v_func, v_ds, p_lines);
  end if;
  perform public.investment_audit_write(v_actor, 'valuation.draft_created', 'valuation_batch', v_id::text, null, jsonb_build_object('fund_id', p_fund, 'date', p_date, 'data_status', v_ds), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.compute_fund_nav(p_fund uuid, p_date date, p_data_status text default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_ds text; v_func text; v_b public.valuation_batches%rowtype; v_la numeric; v_ex numeric; v_ll numeric; v_inv numeric; v_units numeric; v_per numeric; v_id uuid; v_unlinked int;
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
  -- The books must hold the money that was received. Every confirmed receipt up to this date needs its posted journal linked,
  -- otherwise the NAV would understate assets and show investors a loss that did not happen.
  if v_ds = 'operational' then
    select count(*) into v_unlinked from public.capital_receipts r
     where r.fund_id = p_fund and r.data_status = 'operational' and r.status = 'confirmed' and r.received_date <= p_date and r.journal_entry_id is null;
    if v_unlinked > 0 then
      raise exception '% confirmed receipt(s) up to % have no posted journal linked. Post the journal for each receipt and link it (Capital page, Receipts) before computing the NAV.', v_unlinked, p_date using errcode = '22023';
    end if;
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

create or replace function public.link_receipt_journal(p_receipt uuid, p_journal uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); r public.capital_receipts%rowtype; j public.journal_entries%rowtype; v_debits numeric;
begin
  if v_actor is null or not public.investment_has_permission('journals', 'post') then raise exception 'You do not have permission to link journals to receipts.' using errcode = '42501'; end if;
  select * into r from public.capital_receipts where id = p_receipt for update;
  if not found then raise exception 'Receipt not found.' using errcode = 'P0002'; end if;
  if r.status <> 'confirmed' then raise exception 'Only a confirmed receipt can be linked to a journal.' using errcode = '22023'; end if;
  if r.journal_entry_id is not null then raise exception 'This receipt already has a journal linked.' using errcode = '22023'; end if;
  select * into j from public.journal_entries where id = p_journal;
  if not found or j.fund_id <> r.fund_id or j.data_status <> r.data_status or j.status not in ('posted', 'reversed') then
    raise exception 'The journal must be a posted journal of the same fund and data status as the receipt.' using errcode = '22023';
  end if;
  if exists (select 1 from public.capital_receipts x where x.journal_entry_id = p_journal) then
    raise exception 'That journal is already linked to another receipt.' using errcode = '22023';
  end if;
  select coalesce(sum(debit), 0) into v_debits from public.journal_lines where journal_entry_id = p_journal;
  if j.functional_currency = r.currency and v_debits < r.amount then
    raise exception 'The journal (%) is smaller than the receipt (%).', v_debits, r.amount using errcode = '22023';
  end if;
  update public.capital_receipts set journal_entry_id = p_journal where id = p_receipt;
  perform public.investment_audit_write(v_actor, 'receipt.journal_linked', 'capital_receipt', p_receipt::text, jsonb_build_object('journal', null), jsonb_build_object('journal', p_journal), p_receipt::text, p_correlation);
end;
$$;
revoke all on function public.link_receipt_journal(uuid, uuid, uuid) from public, anon;
grant execute on function public.link_receipt_journal(uuid, uuid, uuid) to authenticated;
