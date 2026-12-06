-- ================================================================
-- 00024: Accounting periods, chart of accounts, double-entry ledger  (Phase 3)
--
-- INTEGRITY RULES (enforced in the database, not only in the app)
--   * A posted journal always balances: functional-currency debits = credits, at least two lines.
--     Checked in post_journal_entry() AND again by a trigger on the status change, so even a direct
--     UPDATE by a privileged role cannot post an unbalanced entry.
--   * Posted entries and their lines are IMMUTABLE. The only permitted change to a posted entry is
--     posted -> reversed, made by posting its reversal. DELETE and TRUNCATE are blocked everywhere.
--   * A correction is a reversing journal plus a new replacement journal. Never an edit.
--   * Functional amounts are DERIVED here, never accepted from the caller:
--       functional_amount = round(original_amount x approved fx rate, functional currency minor units)
--     (round half away from zero). Amounts must be sent as decimal STRINGS, so a JSON float can never
--     leak in. A foreign-currency line must cite an APPROVED fx_rates row for the exact pair, no newer
--     than the posting date and no older than the fund's fx_max_age_days. There is no automatic plug
--     for rounding differences: an unbalanced entry is rejected and must be fixed explicitly.
--   * Maker-checker: the poster must differ from the creator AND from anyone who edited the draft.
--   * Money columns are numeric(24,4): wide enough for currencies with up to 4 minor units. The
--     number of decimals each line may carry is checked against that currency's minor_unit.
--   * Simulated until activated: data_status follows the fund (see 00023).
--   * Nothing here moves money. It records entries only.
-- ================================================================

-- ---------------------------------------------------------------- periods
create table public.accounting_periods (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  start_date date not null,
  end_date date not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_by uuid references public.profiles(id) on delete set null,
  closed_by uuid references public.profiles(id) on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint accounting_period_dates check (end_date >= start_date),
  constraint accounting_period_closed_shape check ((status = 'closed') = (closed_at is not null)),
  unique (fund_id, name)
);

-- ---------------------------------------------------------------- chart of accounts
create table public.chart_of_accounts (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  code text not null check (code ~ '^[A-Za-z0-9][A-Za-z0-9.-]{0,19}$'),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  account_type text not null check (account_type in ('asset', 'liability', 'equity', 'income', 'expense')),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (fund_id, code)
);
create or replace function public.chart_of_accounts_identity_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Accounts cannot be deleted. Deactivate them instead.' using errcode = '42501'; end if;
  if new.id <> old.id or new.fund_id <> old.fund_id or new.code <> old.code or new.account_type <> old.account_type then
    raise exception 'An account''s code, type and fund cannot change. Create a new account instead.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger chart_of_accounts_identity before update or delete on public.chart_of_accounts
  for each row execute function public.chart_of_accounts_identity_guard();

-- ---------------------------------------------------------------- journals
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  period_id uuid not null references public.accounting_periods(id) on delete restrict,
  transaction_reference text not null check (char_length(btrim(transaction_reference)) between 3 and 60),
  posting_date date not null,
  functional_currency text not null references public.currencies(code),
  source_transaction_type text check (source_transaction_type is null or char_length(source_transaction_type) between 2 and 60),
  source_transaction_id uuid,
  description text check (description is null or char_length(description) <= 500),
  status text not null default 'draft' check (status in ('draft', 'posted', 'reversed', 'discarded')),
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  last_edited_by uuid references public.profiles(id) on delete restrict,
  approved_by uuid references public.profiles(id) on delete restrict,
  posted_at timestamptz,
  reversal_of uuid references public.journal_entries(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint journal_reference_unique unique (fund_id, transaction_reference),
  constraint journal_one_reversal unique (reversal_of),
  constraint journal_posted_shape check (
    (status in ('posted', 'reversed') and approved_by is not null and posted_at is not null)
    or (status in ('draft', 'discarded') and approved_by is null and posted_at is null)
  ),
  -- Maker-checker in the table itself.
  constraint journal_maker_checker check (approved_by is null or (approved_by <> created_by and approved_by is distinct from last_edited_by))
);
create index journal_entries_fund_date_idx on public.journal_entries (fund_id, posting_date);
create index journal_entries_period_idx on public.journal_entries (period_id, status);

create table public.journal_lines (
  id uuid primary key default gen_random_uuid(),
  journal_entry_id uuid not null references public.journal_entries(id) on delete restrict,
  line_no int not null check (line_no >= 1),
  account_id uuid not null references public.chart_of_accounts(id) on delete restrict,
  -- debit/credit are in the FUNCTIONAL currency. Exactly one is positive.
  debit numeric(24,4) not null default 0 check (debit >= 0),
  credit numeric(24,4) not null default 0 check (credit >= 0),
  original_currency text not null references public.currencies(code),
  original_amount numeric(24,4) not null check (original_amount > 0),
  fx_rate numeric(20,10) not null check (fx_rate > 0),
  fx_rate_id uuid references public.fx_rates(id) on delete restrict,   -- provenance; null only when no translation was needed
  functional_amount numeric(24,4) not null check (functional_amount > 0),
  constraint journal_line_one_side check ((debit > 0) <> (credit > 0)),
  constraint journal_line_amount check (functional_amount = debit + credit),
  unique (journal_entry_id, line_no)
);
create index journal_lines_entry_idx on public.journal_lines (journal_entry_id);
create index journal_lines_account_idx on public.journal_lines (account_id);

-- Entries: drafts are editable, posted are frozen except posted -> reversed.
create or replace function public.journal_entries_guard()
returns trigger language plpgsql set search_path = '' as $$
declare v_debit numeric; v_credit numeric; v_n int;
begin
  if tg_op = 'DELETE' then raise exception 'Journal entries cannot be deleted.' using errcode = '42501'; end if;
  if tg_op = 'TRUNCATE' then raise exception 'Journal entries cannot be truncated.' using errcode = '42501'; end if;
  new.updated_at := timezone('utc', now());
  if old.status in ('discarded', 'reversed') then
    raise exception 'A % journal entry is final.', old.status using errcode = '42501';
  end if;
  if old.status = 'posted' then
    if new.status <> 'reversed' or (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
      raise exception 'A posted journal cannot be edited. Post a reversing journal and a replacement.' using errcode = '42501';
    end if;
    return new;
  end if;
  -- old.status = 'draft'
  if new.status not in ('draft', 'posted', 'discarded') then
    raise exception 'A draft can only stay a draft, be posted or be discarded.' using errcode = '42501';
  end if;
  if new.status = 'posted' then
    select coalesce(sum(debit), 0), coalesce(sum(credit), 0), count(*) into v_debit, v_credit, v_n
      from public.journal_lines where journal_entry_id = new.id;
    if v_n < 2 or v_debit <> v_credit or v_debit <= 0 then
      raise exception 'A journal must have at least two lines and balance (debits % vs credits %).', v_debit, v_credit using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;
create trigger journal_entries_guard_row before update or delete on public.journal_entries
  for each row execute function public.journal_entries_guard();
create trigger journal_entries_guard_truncate before truncate on public.journal_entries
  for each statement execute function public.journal_entries_guard();

-- Lines: only while the parent is a draft.
create or replace function public.journal_lines_guard()
returns trigger language plpgsql set search_path = '' as $$
declare v_status text; v_id uuid;
begin
  if tg_op = 'TRUNCATE' then raise exception 'Journal lines cannot be truncated.' using errcode = '42501'; end if;
  v_id := case when tg_op = 'DELETE' then old.journal_entry_id else new.journal_entry_id end;
  select status into v_status from public.journal_entries where id = v_id;
  if v_status is distinct from 'draft' then
    raise exception 'Lines of a posted, reversed or discarded journal are immutable.' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger journal_lines_guard_row before insert or update or delete on public.journal_lines
  for each row execute function public.journal_lines_guard();
create trigger journal_lines_guard_truncate before truncate on public.journal_lines
  for each statement execute function public.journal_lines_guard();

-- ---------------------------------------------------------------- RLS
alter table public.accounting_periods enable row level security;
alter table public.chart_of_accounts enable row level security;
alter table public.journal_entries enable row level security;
alter table public.journal_lines enable row level security;
revoke all on public.accounting_periods, public.chart_of_accounts, public.journal_entries, public.journal_lines from anon, authenticated;
grant select on public.accounting_periods, public.chart_of_accounts, public.journal_entries, public.journal_lines to authenticated;
create policy accounting_periods_select on public.accounting_periods for select to authenticated using (public.investment_has_permission('accounting_periods', 'read'));
create policy chart_of_accounts_select on public.chart_of_accounts for select to authenticated using (public.investment_has_permission('chart_of_accounts', 'read'));
create policy journal_entries_select on public.journal_entries for select to authenticated using (public.investment_has_permission('journals', 'read'));
create policy journal_lines_select on public.journal_lines for select to authenticated using (public.investment_has_permission('journals', 'read'));

-- ---------------------------------------------------------------- periods + accounts
create or replace function public.create_accounting_period(
  p_fund uuid, p_name text, p_start date, p_end date, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('accounting_periods', 'manage') then
    raise exception 'You do not have permission to manage accounting periods.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.funds where id = p_fund) then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  if p_start is null or p_end is null or p_end < p_start then raise exception 'The period end must not be before its start.' using errcode = '22023'; end if;
  if exists (select 1 from public.accounting_periods where fund_id = p_fund and daterange(start_date, end_date, '[]') && daterange(p_start, p_end, '[]')) then
    raise exception 'That period overlaps an existing period.' using errcode = '22023';
  end if;
  begin
    insert into public.accounting_periods (fund_id, name, start_date, end_date, created_by)
    values (p_fund, btrim(p_name), p_start, p_end, v_actor) returning id into v_id;
  exception when unique_violation then
    raise exception 'A period with that name already exists.' using errcode = '23505';
  end;
  perform public.investment_audit_write(v_actor, 'accounting_period.created', 'accounting_period', v_id::text, null,
    jsonb_build_object('fund_id', p_fund, 'name', btrim(p_name), 'start', p_start, 'end', p_end), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.create_accounting_period(uuid, text, date, date, uuid) from public, anon;
grant execute on function public.create_accounting_period(uuid, text, date, date, uuid) to authenticated;

create or replace function public.close_accounting_period(p_period uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_p public.accounting_periods%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('accounting_periods', 'manage') then
    raise exception 'You do not have permission to manage accounting periods.' using errcode = '42501';
  end if;
  select * into v_p from public.accounting_periods where id = p_period for update;
  if not found then raise exception 'Period not found.' using errcode = 'P0002'; end if;
  if v_p.status = 'closed' then raise exception 'That period is already closed.' using errcode = '22023'; end if;
  if exists (select 1 from public.journal_entries where period_id = p_period and status = 'draft') then
    raise exception 'Post or discard the draft journals in this period before closing it.' using errcode = '22023';
  end if;
  update public.accounting_periods set status = 'closed', closed_by = v_actor, closed_at = timezone('utc', now()) where id = p_period;
  perform public.investment_audit_write(v_actor, 'accounting_period.closed', 'accounting_period', p_period::text,
    jsonb_build_object('status', 'open'), jsonb_build_object('status', 'closed'), null, p_correlation);
end;
$$;
revoke all on function public.close_accounting_period(uuid, uuid) from public, anon;
grant execute on function public.close_accounting_period(uuid, uuid) to authenticated;

create or replace function public.create_account(p_fund uuid, p_code text, p_name text, p_type text, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('chart_of_accounts', 'manage') then
    raise exception 'You do not have permission to manage the chart of accounts.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.funds where id = p_fund) then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  if p_type not in ('asset', 'liability', 'equity', 'income', 'expense') then raise exception 'Unknown account type.' using errcode = '22023'; end if;
  begin
    insert into public.chart_of_accounts (fund_id, code, name, account_type, created_by)
    values (p_fund, btrim(p_code), btrim(p_name), p_type, v_actor) returning id into v_id;
  exception when unique_violation then
    raise exception 'That account code already exists for this fund.' using errcode = '23505';
  when check_violation then
    raise exception 'The account code or name is not valid.' using errcode = '22023';
  end;
  perform public.investment_audit_write(v_actor, 'account.created', 'chart_of_accounts', v_id::text, null,
    jsonb_build_object('fund_id', p_fund, 'code', btrim(p_code), 'name', btrim(p_name), 'type', p_type), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.create_account(uuid, text, text, text, uuid) from public, anon;
grant execute on function public.create_account(uuid, text, text, text, uuid) to authenticated;

create or replace function public.set_account_active(p_account uuid, p_active boolean, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_old boolean;
begin
  if v_actor is null or not public.investment_has_permission('chart_of_accounts', 'manage') then
    raise exception 'You do not have permission to manage the chart of accounts.' using errcode = '42501';
  end if;
  select is_active into v_old from public.chart_of_accounts where id = p_account for update;
  if not found then raise exception 'Account not found.' using errcode = 'P0002'; end if;
  update public.chart_of_accounts set is_active = p_active where id = p_account;
  perform public.investment_audit_write(v_actor, 'account.active_changed', 'chart_of_accounts', p_account::text,
    jsonb_build_object('is_active', v_old), jsonb_build_object('is_active', p_active), null, p_correlation);
end;
$$;
revoke all on function public.set_account_active(uuid, boolean, uuid) from public, anon;
grant execute on function public.set_account_active(uuid, boolean, uuid) to authenticated;

-- Changing the functional currency is blocked once ANY journal exists for the fund: that would
-- need a restatement procedure, which is deliberately not provided yet.
create or replace function public.set_fund_functional_currency(
  p_fund uuid, p_currency text, p_effective_from date, p_reason text, p_correlation uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_cur text := upper(btrim(coalesce(p_currency, ''))); v_old public.fund_currency_settings%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('funds', 'manage') then
    raise exception 'You do not have permission to manage funds.' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  if not exists (select 1 from public.currencies where code = v_cur and is_active) then raise exception 'Unknown or inactive currency.' using errcode = '22023'; end if;
  perform 1 from public.funds where id = p_fund for update;
  if not found then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  if exists (select 1 from public.journal_entries where fund_id = p_fund) then
    raise exception 'This fund already has journal entries. Changing its functional currency needs a restatement procedure, which is not available.' using errcode = '22023';
  end if;
  select * into v_old from public.fund_currency_settings where fund_id = p_fund and effective_to is null;
  if v_old.functional_currency = v_cur then raise exception 'That is already the functional currency.' using errcode = '22023'; end if;
  if p_effective_from is null or p_effective_from <= v_old.effective_from then
    raise exception 'The new effective date must be after the current one (%).', v_old.effective_from using errcode = '22023';
  end if;
  update public.fund_currency_settings set effective_to = p_effective_from - 1 where id = v_old.id;
  insert into public.fund_currency_settings (fund_id, functional_currency, effective_from, set_by, reason)
  values (p_fund, v_cur, p_effective_from, v_actor, v_reason);
  perform public.investment_audit_write(v_actor, 'fund.functional_currency_changed', 'fund', p_fund::text,
    jsonb_build_object('functional_currency', v_old.functional_currency),
    jsonb_build_object('functional_currency', v_cur, 'effective_from', p_effective_from, 'reason', v_reason), null, p_correlation);
end;
$$;
revoke all on function public.set_fund_functional_currency(uuid, text, date, text, uuid) from public, anon;
grant execute on function public.set_fund_functional_currency(uuid, text, date, text, uuid) to authenticated;

-- ---------------------------------------------------------------- building journal lines (internal)
create or replace function public.journal_build_lines(
  p_entry uuid, p_fund uuid, p_functional text, p_posting_date date, p_data_status text, p_lines jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_elem jsonb; v_i int := 0; v_side text; v_cur text; v_amt numeric; v_rate numeric; v_rate_id uuid; v_func numeric;
  v_fmin smallint; v_cmin smallint; v_maxage smallint; v_fr public.fx_rates%rowtype; v_acc uuid;
begin
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) not between 2 and 200 then
    raise exception 'A journal needs between 2 and 200 lines.' using errcode = '22023';
  end if;
  select minor_unit into v_fmin from public.currencies where code = p_functional;
  select fx_max_age_days into v_maxage from public.funds where id = p_fund;

  for v_elem in select value from jsonb_array_elements(p_lines) loop
    v_i := v_i + 1;
    if jsonb_typeof(v_elem) <> 'object' then raise exception 'Line %: invalid line.', v_i using errcode = '22023'; end if;
    if jsonb_typeof(v_elem -> 'original_amount') is distinct from 'string' then
      raise exception 'Line %: send amounts as decimal strings, not numbers.', v_i using errcode = '22023';
    end if;
    begin
      v_amt := (v_elem ->> 'original_amount')::numeric;
    exception when others then
      raise exception 'Line %: the amount is not a valid decimal.', v_i using errcode = '22023';
    end;
    if v_amt is null or v_amt <= 0 then raise exception 'Line %: the amount must be greater than zero.', v_i using errcode = '22023'; end if;

    v_cur := upper(btrim(coalesce(v_elem ->> 'original_currency', '')));
    select minor_unit into v_cmin from public.currencies where code = v_cur and is_active;
    if not found then raise exception 'Line %: unknown or inactive currency.', v_i using errcode = '22023'; end if;
    if scale(trim_scale(v_amt)) > v_cmin then
      raise exception 'Line %: % allows at most % decimal places.', v_i, v_cur, v_cmin using errcode = '22023';
    end if;

    v_side := v_elem ->> 'side';
    if v_side is null or v_side not in ('debit', 'credit') then raise exception 'Line %: side must be debit or credit.', v_i using errcode = '22023'; end if;

    begin
      v_acc := (v_elem ->> 'account_id')::uuid;
    exception when others then
      raise exception 'Line %: invalid account.', v_i using errcode = '22023';
    end;
    if not exists (select 1 from public.chart_of_accounts where id = v_acc and fund_id = p_fund and is_active) then
      raise exception 'Line %: the account is unknown, inactive or belongs to another fund.', v_i using errcode = '22023';
    end if;

    if v_cur = p_functional then
      if v_elem ->> 'fx_rate_id' is not null then raise exception 'Line %: no rate is needed for the functional currency.', v_i using errcode = '22023'; end if;
      v_rate := 1; v_rate_id := null; v_func := v_amt;
    else
      begin
        v_rate_id := (v_elem ->> 'fx_rate_id')::uuid;
      exception when others then
        raise exception 'Line %: invalid FX rate reference.', v_i using errcode = '22023';
      end;
      if v_rate_id is null then raise exception 'Line %: an approved FX rate is required to translate % to %.', v_i, v_cur, p_functional using errcode = '22023'; end if;
      select * into v_fr from public.fx_rates where id = v_rate_id;
      if not found or v_fr.approval_status <> 'approved' then raise exception 'Line %: the FX rate is missing or not approved.', v_i using errcode = '22023'; end if;
      if v_fr.base_currency <> v_cur or v_fr.quote_currency <> p_functional then
        raise exception 'Line %: that FX rate is for %/%, not %/%.', v_i, v_fr.base_currency, v_fr.quote_currency, v_cur, p_functional using errcode = '22023';
      end if;
      if v_fr.rate_type = 'budget' then raise exception 'Line %: budget rates cannot be used for postings.', v_i using errcode = '22023'; end if;
      if v_fr.effective_date > p_posting_date then raise exception 'Line %: the FX rate is dated after the posting date.', v_i using errcode = '22023'; end if;
      if v_fr.effective_date < p_posting_date - v_maxage then
        raise exception 'Line %: the FX rate is stale (dated %, posting date %, maximum age % days).', v_i, v_fr.effective_date, p_posting_date, v_maxage using errcode = '22023';
      end if;
      if p_data_status = 'operational' and v_fr.data_status <> 'operational' then
        raise exception 'Line %: an operational journal cannot use a simulated FX rate.', v_i using errcode = '22023';
      end if;
      v_rate := v_fr.rate;
      v_func := round(v_amt * v_rate, v_fmin);
    end if;
    if v_func <= 0 then raise exception 'Line %: the amount rounds to zero in %.', v_i, p_functional using errcode = '22023'; end if;

    insert into public.journal_lines (journal_entry_id, line_no, account_id, debit, credit, original_currency, original_amount, fx_rate, fx_rate_id, functional_amount)
    values (p_entry, v_i, v_acc,
            case when v_side = 'debit' then v_func else 0 end,
            case when v_side = 'credit' then v_func else 0 end,
            v_cur, v_amt, v_rate, v_rate_id, v_func);
  end loop;
end;
$$;
revoke all on function public.journal_build_lines(uuid, uuid, text, date, text, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------- journal lifecycle
create or replace function public.create_journal_draft(
  p_fund uuid, p_period uuid, p_reference text, p_posting_date date, p_description text,
  p_source_type text, p_source_id uuid, p_data_status text, p_lines jsonb, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_id uuid; v_func text; v_from date; v_status text; v_per public.accounting_periods%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('journals', 'create') then
    raise exception 'You do not have permission to create journals.' using errcode = '42501';
  end if;
  v_status := public.investment_resolve_data_status(p_fund, p_data_status);
  select * into v_per from public.accounting_periods where id = p_period and fund_id = p_fund;
  if not found then raise exception 'Accounting period not found for this fund.' using errcode = 'P0002'; end if;
  if v_per.status <> 'open' then raise exception 'That accounting period is closed.' using errcode = '22023'; end if;
  if p_posting_date is null or p_posting_date < v_per.start_date or p_posting_date > v_per.end_date then
    raise exception 'The posting date is outside the accounting period.' using errcode = '22023';
  end if;
  select functional_currency, effective_from into v_func, v_from from public.fund_currency_settings where fund_id = p_fund and effective_to is null;
  if v_func is null then raise exception 'The fund has no functional currency.' using errcode = '22023'; end if;
  if p_posting_date < v_from then raise exception 'The posting date is before the functional currency took effect (%).', v_from using errcode = '22023'; end if;

  begin
    insert into public.journal_entries (fund_id, period_id, transaction_reference, posting_date, functional_currency,
      source_transaction_type, source_transaction_id, description, status, data_status, created_by, last_edited_by)
    values (p_fund, p_period, btrim(p_reference), p_posting_date, v_func,
      nullif(btrim(coalesce(p_source_type, '')), ''), p_source_id, nullif(btrim(coalesce(p_description, '')), ''), 'draft', v_status, v_actor, v_actor)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'That transaction reference is already used in this fund.' using errcode = '23505';
  when check_violation then
    raise exception 'The reference or description is not valid.' using errcode = '22023';
  end;
  perform public.journal_build_lines(v_id, p_fund, v_func, p_posting_date, v_status, p_lines);
  perform public.investment_audit_write(v_actor, 'journal.draft_created', 'journal_entry', v_id::text, null,
    jsonb_build_object('fund_id', p_fund, 'reference', btrim(p_reference), 'posting_date', p_posting_date, 'data_status', v_status), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.create_journal_draft(uuid, uuid, text, date, text, text, uuid, text, jsonb, uuid) from public, anon;
grant execute on function public.create_journal_draft(uuid, uuid, text, date, text, text, uuid, text, jsonb, uuid) to authenticated;

create or replace function public.replace_journal_draft_lines(p_entry uuid, p_lines jsonb, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_e public.journal_entries%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('journals', 'create') then
    raise exception 'You do not have permission to edit journals.' using errcode = '42501';
  end if;
  select * into v_e from public.journal_entries where id = p_entry for update;
  if not found then raise exception 'Journal not found.' using errcode = 'P0002'; end if;
  if v_e.status <> 'draft' then raise exception 'Only a draft can be edited. Post a reversal and a replacement instead.' using errcode = '22023'; end if;
  if v_e.reversal_of is not null then raise exception 'A reversal mirrors its original and cannot be edited.' using errcode = '22023'; end if;
  delete from public.journal_lines where journal_entry_id = p_entry;
  perform public.journal_build_lines(p_entry, v_e.fund_id, v_e.functional_currency, v_e.posting_date, v_e.data_status, p_lines);
  update public.journal_entries set last_edited_by = v_actor where id = p_entry;
  perform public.investment_audit_write(v_actor, 'journal.draft_edited', 'journal_entry', p_entry::text, null, jsonb_build_object('editor', v_actor), null, p_correlation);
end;
$$;
revoke all on function public.replace_journal_draft_lines(uuid, jsonb, uuid) from public, anon;
grant execute on function public.replace_journal_draft_lines(uuid, jsonb, uuid) to authenticated;

create or replace function public.discard_journal_draft(p_entry uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_e public.journal_entries%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('journals', 'create') then
    raise exception 'You do not have permission to edit journals.' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select * into v_e from public.journal_entries where id = p_entry for update;
  if not found then raise exception 'Journal not found.' using errcode = 'P0002'; end if;
  if v_e.status <> 'draft' then raise exception 'Only a draft can be discarded.' using errcode = '22023'; end if;
  update public.journal_entries set status = 'discarded' where id = p_entry;
  perform public.investment_audit_write(v_actor, 'journal.draft_discarded', 'journal_entry', p_entry::text,
    jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'discarded', 'reason', v_reason), null, p_correlation);
end;
$$;
revoke all on function public.discard_journal_draft(uuid, text, uuid) from public, anon;
grant execute on function public.discard_journal_draft(uuid, text, uuid) to authenticated;

create or replace function public.post_journal_entry(p_entry uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_e public.journal_entries%rowtype; v_per public.accounting_periods%rowtype;
  v_debit numeric; v_credit numeric; v_n int; v_maxage smallint; v_orig public.journal_entries%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('journals', 'post') then
    raise exception 'You do not have permission to post journals.' using errcode = '42501';
  end if;
  -- The row lock makes two simultaneous posts of the same draft safe: the second waits, then sees 'posted'.
  select * into v_e from public.journal_entries where id = p_entry for update;
  if not found then raise exception 'Journal not found.' using errcode = 'P0002'; end if;
  if v_e.status <> 'draft' then raise exception 'This journal is % and cannot be posted.', v_e.status using errcode = '22023'; end if;
  if v_actor = v_e.created_by or v_actor = v_e.last_edited_by then
    raise exception 'You prepared or edited this journal. A different person must post it.' using errcode = '22023';
  end if;
  select * into v_per from public.accounting_periods where id = v_e.period_id for update;
  if v_per.status <> 'open' then raise exception 'That accounting period is closed.' using errcode = '22023'; end if;
  if v_e.posting_date < v_per.start_date or v_e.posting_date > v_per.end_date then
    raise exception 'The posting date is outside the accounting period.' using errcode = '22023';
  end if;
  if v_e.data_status = 'operational' and (select status from public.funds where id = v_e.fund_id) <> 'active' then
    raise exception 'This fund is not active, so operational journals cannot be posted.' using errcode = '22023';
  end if;
  if exists (select 1 from public.journal_lines l join public.chart_of_accounts a on a.id = l.account_id where l.journal_entry_id = p_entry and not a.is_active) then
    raise exception 'A line uses an account that has been deactivated.' using errcode = '22023';
  end if;
  -- Re-check FX freshness against today's fund setting (reversals copy history, so they are exempt).
  if v_e.reversal_of is null then
    select fx_max_age_days into v_maxage from public.funds where id = v_e.fund_id;
    if exists (select 1 from public.journal_lines l join public.fx_rates r on r.id = l.fx_rate_id
                where l.journal_entry_id = p_entry and (r.effective_date < v_e.posting_date - v_maxage or r.effective_date > v_e.posting_date)) then
      raise exception 'A line uses an FX rate that is outside the allowed age for this posting date.' using errcode = '22023';
    end if;
  end if;
  select coalesce(sum(debit), 0), coalesce(sum(credit), 0), count(*) into v_debit, v_credit, v_n from public.journal_lines where journal_entry_id = p_entry;
  if v_n < 2 then raise exception 'A journal needs at least two lines.' using errcode = '22023'; end if;
  if v_debit <> v_credit then
    raise exception 'The journal does not balance: debits % vs credits % (%).', v_debit, v_credit, v_e.functional_currency using errcode = '22023';
  end if;

  if v_e.reversal_of is not null then
    select * into v_orig from public.journal_entries where id = v_e.reversal_of for update;
    if v_orig.status <> 'posted' then raise exception 'The journal being reversed is not in a posted state.' using errcode = '22023'; end if;
  end if;

  update public.journal_entries set status = 'posted', approved_by = v_actor, posted_at = timezone('utc', now()) where id = p_entry;
  if v_e.reversal_of is not null then
    update public.journal_entries set status = 'reversed' where id = v_e.reversal_of;
  end if;
  perform public.investment_audit_write(v_actor, 'journal.posted', 'journal_entry', p_entry::text,
    jsonb_build_object('status', 'draft'),
    jsonb_build_object('status', 'posted', 'debits', v_debit, 'credits', v_credit, 'currency', v_e.functional_currency, 'reversal_of', v_e.reversal_of),
    p_entry::text, p_correlation);
end;
$$;
revoke all on function public.post_journal_entry(uuid, uuid) from public, anon;
grant execute on function public.post_journal_entry(uuid, uuid) to authenticated;

-- A reversal copies the original's lines with debit and credit swapped. It is a normal draft that a
-- DIFFERENT person must post. Posting it marks the original 'reversed'.
create or replace function public.create_reversal_draft(
  p_entry uuid, p_posting_date date, p_reason text, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_o public.journal_entries%rowtype; v_id uuid; v_per public.accounting_periods%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('journals', 'create') then
    raise exception 'You do not have permission to create journals.' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select * into v_o from public.journal_entries where id = p_entry for update;
  if not found then raise exception 'Journal not found.' using errcode = 'P0002'; end if;
  if v_o.status <> 'posted' then raise exception 'Only a posted journal can be reversed.' using errcode = '22023'; end if;
  if exists (select 1 from public.journal_entries where reversal_of = p_entry) then
    raise exception 'This journal already has a reversal.' using errcode = '22023';
  end if;
  select * into v_per from public.accounting_periods
   where fund_id = v_o.fund_id and p_posting_date between start_date and end_date;
  if not found then raise exception 'No accounting period covers that date.' using errcode = '22023'; end if;
  if v_per.status <> 'open' then raise exception 'That accounting period is closed.' using errcode = '22023'; end if;

  begin
    insert into public.journal_entries (fund_id, period_id, transaction_reference, posting_date, functional_currency,
      source_transaction_type, source_transaction_id, description, status, data_status, created_by, last_edited_by, reversal_of)
    values (v_o.fund_id, v_per.id, left(v_o.transaction_reference, 54) || '-REV', p_posting_date, v_o.functional_currency,
      'journal_reversal', v_o.id, left('Reversal of ' || v_o.transaction_reference || ': ' || v_reason, 500), 'draft', v_o.data_status, v_actor, v_actor, p_entry)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'A reversal reference already exists for this journal.' using errcode = '23505';
  end;
  insert into public.journal_lines (journal_entry_id, line_no, account_id, debit, credit, original_currency, original_amount, fx_rate, fx_rate_id, functional_amount)
  select v_id, line_no, account_id, credit, debit, original_currency, original_amount, fx_rate, fx_rate_id, functional_amount
    from public.journal_lines where journal_entry_id = p_entry;
  perform public.investment_audit_write(v_actor, 'journal.reversal_drafted', 'journal_entry', v_id::text, null,
    jsonb_build_object('reverses', p_entry, 'reason', v_reason), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.create_reversal_draft(uuid, date, text, uuid) from public, anon;
grant execute on function public.create_reversal_draft(uuid, date, text, uuid) to authenticated;

-- Trial balance in the functional currency. Runs with the caller's rights (RLS applies).
-- Posted and reversed entries both count, so a reversed entry and its reversal net to zero.
create or replace function public.fund_trial_balance(p_fund uuid, p_as_of date)
returns table (account_id uuid, code text, name text, account_type text, debit_total numeric, credit_total numeric, balance numeric)
language sql stable set search_path = '' as $$
  select a.id, a.code, a.name, a.account_type,
         coalesce(sum(l.debit), 0), coalesce(sum(l.credit), 0), coalesce(sum(l.debit), 0) - coalesce(sum(l.credit), 0)
    from public.chart_of_accounts a
    left join public.journal_lines l on l.account_id = a.id
    left join public.journal_entries e on e.id = l.journal_entry_id and e.status in ('posted', 'reversed') and e.posting_date <= p_as_of
   where a.fund_id = p_fund and (l.id is null or e.id is not null)
   group by a.id, a.code, a.name, a.account_type
   order by a.code;
$$;
revoke all on function public.fund_trial_balance(uuid, date) from public, anon;
grant execute on function public.fund_trial_balance(uuid, date) to authenticated;
