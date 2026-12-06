-- ================================================================
-- 00025: Commitments, capital calls, receipts, subscriptions, unit register  (Phase 3)
--
-- RULES
--   * Committed is NOT funded. A commitment is a promise; only a CONFIRMED receipt is money received.
--   * Units are never issued automatically. issue_units() needs: an approved subscription request, a
--     confirmed receipt of the same investor + currency covering the amount, a verified AND eligible
--     investor, and an issuer who is neither the preparer nor the approver of the request.
--   * unit_register_entries is append-only (UPDATE/DELETE/TRUNCATE blocked for every role).
--     fund_interests is written only by issue_units(); verify_register_integrity() proves they agree.
--   * Maker-checker on every approval, in the tables as well as the functions.
--   * Simulated until activated: data_status follows the fund (see 00023). No function sets a fund 'active'.
--   * This records data only. It never instructs, initiates or moves money, and stores no payment
--     credentials. Withdrawals, transfers, distributions and termination are NOT implemented.
--   * Amounts arrive as TEXT and must fit the currency's minor units, so a float never reaches storage.
-- ================================================================

create or replace function public.investment_parse_amount(p_currency text, p_amount text, p_label text default 'amount')
returns numeric language plpgsql stable set search_path = '' as $$
declare v_amt numeric; v_min smallint;
begin
  select minor_unit into v_min from public.currencies where code = p_currency and is_active;
  if not found then raise exception 'Unknown or inactive currency.' using errcode = '22023'; end if;
  if p_amount is null or p_amount !~ '^[0-9]{1,18}(\.[0-9]{1,6})?$' then
    raise exception 'The % must be a plain decimal number.', p_label using errcode = '22023';
  end if;
  v_amt := p_amount::numeric;
  if v_amt <= 0 then raise exception 'The % must be greater than zero.', p_label using errcode = '22023'; end if;
  if scale(trim_scale(v_amt)) > v_min then raise exception '% allows at most % decimal places.', p_currency, v_min using errcode = '22023'; end if;
  return v_amt;
end;
$$;
revoke all on function public.investment_parse_amount(text, text, text) from public, anon, authenticated;

create or replace function public.investment_require_eligible_investor(p_investor uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.investor_profiles%rowtype;
begin
  select * into v from public.investor_profiles where id = p_investor;
  if not found then raise exception 'Investor not found.' using errcode = 'P0002'; end if;
  if v.verification_status <> 'verified' then raise exception 'The investor is not verified.' using errcode = '22023'; end if;
  if v.eligibility_status <> 'eligible' then raise exception 'The investor is not recorded as eligible.' using errcode = '22023'; end if;
end;
$$;
revoke all on function public.investment_require_eligible_investor(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- tables
create table public.investor_commitments (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  currency text not null references public.currencies(code),
  amount numeric(24,4) not null check (amount > 0),
  status text not null default 'pending_approval' check (status in ('pending_approval', 'approved', 'rejected', 'cancelled')),
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  created_by uuid not null references public.profiles(id) on delete restrict,
  decided_by uuid references public.profiles(id) on delete restrict,
  decided_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint commitment_decided_shape check ((status in ('approved', 'rejected', 'cancelled')) = (decided_at is not null)),
  constraint commitment_maker_checker check (status not in ('approved', 'rejected') or decided_by is distinct from created_by)
);
create index investor_commitments_fund_idx on public.investor_commitments (fund_id, investor_profile_id);

create table public.capital_calls (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  commitment_id uuid not null references public.investor_commitments(id) on delete restrict,
  currency text not null references public.currencies(code),
  amount numeric(24,4) not null check (amount > 0),
  due_date date not null,
  status text not null default 'pending_approval' check (status in ('pending_approval', 'approved', 'rejected', 'cancelled')),
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  decided_by uuid references public.profiles(id) on delete restrict,
  decided_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint capital_call_decided_shape check ((status in ('approved', 'rejected', 'cancelled')) = (decided_at is not null)),
  constraint capital_call_maker_checker check (status not in ('approved', 'rejected') or decided_by is distinct from created_by)
);

create table public.capital_receipts (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  capital_call_id uuid references public.capital_calls(id) on delete restrict,
  currency text not null references public.currencies(code),
  amount numeric(24,4) not null check (amount > 0),
  received_date date not null,
  bank_reference text check (bank_reference is null or char_length(bank_reference) between 3 and 60),  -- a reference for matching only; never account numbers or credentials
  status text not null default 'recorded' check (status in ('recorded', 'confirmed', 'void')),
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  journal_entry_id uuid references public.journal_entries(id) on delete restrict,
  recorded_by uuid not null references public.profiles(id) on delete restrict,
  confirmed_by uuid references public.profiles(id) on delete restrict,
  confirmed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint capital_receipt_confirmed_shape check ((status = 'confirmed') = (confirmed_at is not null)),
  constraint capital_receipt_maker_checker check (confirmed_by is null or confirmed_by <> recorded_by)
);

create table public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  receipt_id uuid not null references public.capital_receipts(id) on delete restrict,
  currency text not null references public.currencies(code),
  amount numeric(24,4) not null check (amount > 0),
  proposed_unit_price numeric(20,6) not null check (proposed_unit_price > 0),
  pricing_basis text not null check (char_length(btrim(pricing_basis)) between 3 and 500),
  status text not null default 'pending_approval' check (status in ('pending_approval', 'approved', 'rejected', 'issued', 'cancelled')),
  data_status text not null default 'simulated' check (data_status in ('simulated', 'operational')),
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  created_by uuid not null references public.profiles(id) on delete restrict,
  approved_by uuid references public.profiles(id) on delete restrict,
  decided_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint subscription_decided_shape check ((status in ('approved', 'rejected', 'issued')) = (decided_at is not null)),
  constraint subscription_maker_checker check (approved_by is null or approved_by <> created_by)
);
-- A receipt can back one live subscription request at a time.
create unique index subscription_requests_one_live_per_receipt on public.subscription_requests (receipt_id)
  where status in ('pending_approval', 'approved', 'issued');

create table public.unit_register_entries (
  id bigint generated always as identity primary key,
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  entry_type text not null check (entry_type in ('issuance')),     -- redemptions/transfers are deliberately not available yet
  units numeric(24,6) not null check (units > 0),
  unit_price numeric(20,6) not null check (unit_price > 0),
  amount numeric(24,4) not null check (amount > 0),
  currency text not null references public.currencies(code),
  subscription_request_id uuid not null unique references public.subscription_requests(id) on delete restrict,
  data_status text not null check (data_status in ('simulated', 'operational')),
  issued_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now())
);
create index unit_register_fund_idx on public.unit_register_entries (fund_id, investor_profile_id);

create table public.fund_interests (
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  units numeric(24,6) not null check (units >= 0),
  data_status text not null check (data_status in ('simulated', 'operational')),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (fund_id, investor_profile_id, data_status)
);

create or replace function public.unit_register_append_only()
returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'The unit register is append-only. Entries cannot be changed or removed.' using errcode = '42501'; end;
$$;
create trigger unit_register_no_change before update or delete on public.unit_register_entries for each row execute function public.unit_register_append_only();
create trigger unit_register_no_truncate before truncate on public.unit_register_entries for each statement execute function public.unit_register_append_only();

-- Receipts: money facts cannot be rewritten; only recorded -> confirmed|void and journal link.
create or replace function public.capital_receipts_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Receipts cannot be deleted.' using errcode = '42501'; end if;
  if (to_jsonb(new) - 'status' - 'confirmed_by' - 'confirmed_at' - 'journal_entry_id') is distinct from
     (to_jsonb(old) - 'status' - 'confirmed_by' - 'confirmed_at' - 'journal_entry_id') then
    raise exception 'A receipt''s amount, currency, investor and dates cannot be changed.' using errcode = '42501';
  end if;
  if old.status <> new.status and not (old.status = 'recorded' and new.status in ('confirmed', 'void')) then
    raise exception 'Invalid receipt status change.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger capital_receipts_guard_row before update or delete on public.capital_receipts for each row execute function public.capital_receipts_guard();

-- ---------------------------------------------------------------- RLS (select only)
alter table public.investor_commitments enable row level security;
alter table public.capital_calls enable row level security;
alter table public.capital_receipts enable row level security;
alter table public.subscription_requests enable row level security;
alter table public.unit_register_entries enable row level security;
alter table public.fund_interests enable row level security;
revoke all on public.investor_commitments, public.capital_calls, public.capital_receipts, public.subscription_requests, public.unit_register_entries, public.fund_interests from anon, authenticated;
grant select on public.investor_commitments, public.capital_calls, public.capital_receipts, public.subscription_requests, public.unit_register_entries, public.fund_interests to authenticated;
create policy commitments_select on public.investor_commitments for select to authenticated using (public.investment_has_permission('commitments', 'read'));
create policy capital_calls_select on public.capital_calls for select to authenticated using (public.investment_has_permission('capital_calls', 'read'));
create policy capital_receipts_select on public.capital_receipts for select to authenticated using (public.investment_has_permission('capital_receipts', 'read'));
create policy subscriptions_select on public.subscription_requests for select to authenticated using (public.investment_has_permission('subscriptions', 'read'));
create policy unit_register_select on public.unit_register_entries for select to authenticated using (public.investment_has_permission('unit_register', 'read'));
create policy fund_interests_select on public.fund_interests for select to authenticated using (public.investment_has_permission('unit_register', 'read'));

-- ---------------------------------------------------------------- commitments
create or replace function public.create_investor_commitment(p_fund uuid, p_investor uuid, p_currency text, p_amount text, p_data_status text default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_cur text := upper(btrim(coalesce(p_currency, ''))); v_amt numeric; v_ds text;
begin
  if v_actor is null or not public.investment_has_permission('commitments', 'create') then raise exception 'You do not have permission to record commitments.' using errcode = '42501'; end if;
  v_ds := public.investment_resolve_data_status(p_fund, p_data_status);
  v_amt := public.investment_parse_amount(v_cur, p_amount, 'commitment');
  perform public.investment_require_eligible_investor(p_investor);
  insert into public.investor_commitments (fund_id, investor_profile_id, currency, amount, data_status, created_by)
  values (p_fund, p_investor, v_cur, v_amt, v_ds, v_actor) returning id into v_id;
  perform public.investment_audit_write(v_actor, 'commitment.recorded', 'investor_commitment', v_id::text, null,
    jsonb_build_object('fund_id', p_fund, 'investor', p_investor, 'currency', v_cur, 'amount', v_amt, 'data_status', v_ds), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.decide_investor_commitment(p_id uuid, p_approve boolean, p_note text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investor_commitments%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('commitments', 'approve') then raise exception 'You do not have permission to approve commitments.' using errcode = '42501'; end if;
  select * into v from public.investor_commitments where id = p_id for update;
  if not found then raise exception 'Commitment not found.' using errcode = 'P0002'; end if;
  if v.status <> 'pending_approval' then raise exception 'This commitment is already %.', v.status using errcode = '22023'; end if;
  if v.created_by = v_actor then raise exception 'You recorded this commitment. A different person must decide it.' using errcode = '22023'; end if;
  if not p_approve and (v_note is null or char_length(v_note) < 3) then raise exception 'A reason is required to reject.' using errcode = '22023'; end if;
  if p_approve then perform public.investment_require_eligible_investor(v.investor_profile_id); end if;
  update public.investor_commitments set status = case when p_approve then 'approved' else 'rejected' end, decided_by = v_actor, decided_at = timezone('utc', now()), decision_note = v_note where id = p_id;
  perform public.investment_audit_write(v_actor, 'commitment.' || case when p_approve then 'approved' else 'rejected' end, 'investor_commitment', p_id::text,
    jsonb_build_object('status', 'pending_approval'), jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'note', v_note), p_id::text, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- capital calls (a record, not a payment instruction)
create or replace function public.create_capital_call(p_commitment uuid, p_amount text, p_due date, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_c public.investor_commitments%rowtype; v_amt numeric; v_open numeric; v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('capital_calls', 'create') then raise exception 'You do not have permission to record capital calls.' using errcode = '42501'; end if;
  select * into v_c from public.investor_commitments where id = p_commitment for update;
  if not found then raise exception 'Commitment not found.' using errcode = 'P0002'; end if;
  if v_c.status <> 'approved' then raise exception 'Only an approved commitment can be called.' using errcode = '22023'; end if;
  if p_due is null then raise exception 'A due date is required.' using errcode = '22023'; end if;
  v_amt := public.investment_parse_amount(v_c.currency, p_amount, 'call amount');
  select coalesce(sum(amount), 0) into v_open from public.capital_calls where commitment_id = p_commitment and status in ('pending_approval', 'approved');
  if v_open + v_amt > v_c.amount then raise exception 'Calls would exceed the commitment (committed %, already called %, requested %).', v_c.amount, v_open, v_amt using errcode = '22023'; end if;
  insert into public.capital_calls (fund_id, commitment_id, currency, amount, due_date, data_status, created_by)
  values (v_c.fund_id, p_commitment, v_c.currency, v_amt, p_due, v_c.data_status, v_actor) returning id into v_id;
  perform public.investment_audit_write(v_actor, 'capital_call.recorded', 'capital_call', v_id::text, null,
    jsonb_build_object('commitment_id', p_commitment, 'amount', v_amt, 'currency', v_c.currency, 'due', p_due), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.decide_capital_call(p_id uuid, p_approve boolean, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.capital_calls%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('capital_calls', 'approve') then raise exception 'You do not have permission to approve capital calls.' using errcode = '42501'; end if;
  select * into v from public.capital_calls where id = p_id for update;
  if not found then raise exception 'Capital call not found.' using errcode = 'P0002'; end if;
  if v.status <> 'pending_approval' then raise exception 'This capital call is already %.', v.status using errcode = '22023'; end if;
  if v.created_by = v_actor then raise exception 'You recorded this call. A different person must decide it.' using errcode = '22023'; end if;
  update public.capital_calls set status = case when p_approve then 'approved' else 'rejected' end, decided_by = v_actor, decided_at = timezone('utc', now()) where id = p_id;
  perform public.investment_audit_write(v_actor, 'capital_call.' || case when p_approve then 'approved' else 'rejected' end, 'capital_call', p_id::text, null, jsonb_build_object('amount', v.amount), p_id::text, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- receipts
create or replace function public.record_capital_receipt(p_fund uuid, p_investor uuid, p_call uuid, p_currency text, p_amount text, p_received date, p_reference text, p_data_status text default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_cur text := upper(btrim(coalesce(p_currency, ''))); v_amt numeric; v_ds text; v_id uuid; v_call public.capital_calls%rowtype; v_ref text := nullif(btrim(coalesce(p_reference, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('capital_receipts', 'record') then raise exception 'You do not have permission to record receipts.' using errcode = '42501'; end if;
  v_ds := public.investment_resolve_data_status(p_fund, p_data_status);
  v_amt := public.investment_parse_amount(v_cur, p_amount, 'receipt');
  perform public.investment_require_eligible_investor(p_investor);
  if p_received is null or p_received > current_date then raise exception 'The received date is required and cannot be in the future.' using errcode = '22023'; end if;
  if v_ref is not null and (v_ref ~ '[0-9]{12,}' or char_length(v_ref) not between 3 and 60) then
    raise exception 'Use a short matching reference. Do not enter account or card numbers.' using errcode = '22023';
  end if;
  if p_call is not null then
    select * into v_call from public.capital_calls where id = p_call;
    if not found or v_call.status <> 'approved' or v_call.fund_id <> p_fund or v_call.currency <> v_cur then
      raise exception 'The capital call is not an approved call in this fund and currency.' using errcode = '22023';
    end if;
    if not exists (select 1 from public.investor_commitments where id = v_call.commitment_id and investor_profile_id = p_investor) then
      raise exception 'The capital call belongs to a different investor.' using errcode = '22023';
    end if;
  end if;
  insert into public.capital_receipts (fund_id, investor_profile_id, capital_call_id, currency, amount, received_date, bank_reference, data_status, recorded_by)
  values (p_fund, p_investor, p_call, v_cur, v_amt, p_received, v_ref, v_ds, v_actor) returning id into v_id;
  perform public.investment_audit_write(v_actor, 'receipt.recorded', 'capital_receipt', v_id::text, null,
    jsonb_build_object('fund_id', p_fund, 'investor', p_investor, 'amount', v_amt, 'currency', v_cur, 'data_status', v_ds), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.confirm_capital_receipt(p_id uuid, p_journal uuid default null, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.capital_receipts%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('capital_receipts', 'confirm') then raise exception 'You do not have permission to confirm receipts.' using errcode = '42501'; end if;
  select * into v from public.capital_receipts where id = p_id for update;
  if not found then raise exception 'Receipt not found.' using errcode = 'P0002'; end if;
  if v.status <> 'recorded' then raise exception 'This receipt is already %.', v.status using errcode = '22023'; end if;
  if v.recorded_by = v_actor then raise exception 'You recorded this receipt. A different person must confirm it.' using errcode = '22023'; end if;
  if p_journal is not null and not exists (select 1 from public.journal_entries where id = p_journal and fund_id = v.fund_id and status in ('posted', 'reversed') and data_status = v.data_status) then
    raise exception 'The linked journal must be a posted journal of the same fund and data status.' using errcode = '22023';
  end if;
  update public.capital_receipts set status = 'confirmed', confirmed_by = v_actor, confirmed_at = timezone('utc', now()), journal_entry_id = p_journal where id = p_id;
  perform public.investment_audit_write(v_actor, 'receipt.confirmed', 'capital_receipt', p_id::text, jsonb_build_object('status', 'recorded'), jsonb_build_object('status', 'confirmed', 'journal', p_journal), p_id::text, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- subscriptions
create or replace function public.create_subscription_request(p_receipt uuid, p_amount text, p_unit_price text, p_pricing_basis text, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_r public.capital_receipts%rowtype; v_amt numeric; v_price numeric; v_id uuid; v_basis text := btrim(coalesce(p_pricing_basis, ''));
begin
  if v_actor is null or not public.investment_has_permission('subscriptions', 'create') then raise exception 'You do not have permission to create subscription requests.' using errcode = '42501'; end if;
  select * into v_r from public.capital_receipts where id = p_receipt for update;
  if not found then raise exception 'Receipt not found.' using errcode = 'P0002'; end if;
  if v_r.status <> 'confirmed' then raise exception 'Only a confirmed receipt can back a subscription.' using errcode = '22023'; end if;
  perform public.investment_require_eligible_investor(v_r.investor_profile_id);
  v_amt := public.investment_parse_amount(v_r.currency, p_amount, 'subscription amount');
  if v_amt > v_r.amount then raise exception 'The subscription (%) exceeds the confirmed receipt (%).', v_amt, v_r.amount using errcode = '22023'; end if;
  if p_unit_price is null or p_unit_price !~ '^[0-9]{1,14}(\.[0-9]{1,6})?$' or p_unit_price::numeric <= 0 then raise exception 'The unit price must be a positive decimal with at most 6 places.' using errcode = '22023'; end if;
  v_price := p_unit_price::numeric;
  if char_length(v_basis) < 3 or char_length(v_basis) > 500 then raise exception 'State the pricing basis (3-500 characters).' using errcode = '22023'; end if;
  begin
    insert into public.subscription_requests (fund_id, investor_profile_id, receipt_id, currency, amount, proposed_unit_price, pricing_basis, data_status, created_by)
    values (v_r.fund_id, v_r.investor_profile_id, p_receipt, v_r.currency, v_amt, v_price, v_basis, v_r.data_status, v_actor) returning id into v_id;
  exception when unique_violation then
    raise exception 'That receipt already backs a live subscription request.' using errcode = '23505';
  end;
  perform public.investment_audit_write(v_actor, 'subscription.requested', 'subscription_request', v_id::text, null,
    jsonb_build_object('receipt', p_receipt, 'amount', v_amt, 'unit_price', v_price, 'basis', v_basis), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.decide_subscription_request(p_id uuid, p_approve boolean, p_note text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.subscription_requests%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('subscriptions', 'approve') then raise exception 'You do not have permission to approve subscriptions.' using errcode = '42501'; end if;
  select * into v from public.subscription_requests where id = p_id for update;
  if not found then raise exception 'Subscription request not found.' using errcode = 'P0002'; end if;
  if v.status <> 'pending_approval' then raise exception 'This request is already %.', v.status using errcode = '22023'; end if;
  if v.created_by = v_actor then raise exception 'You prepared this request. A different person must decide it.' using errcode = '22023'; end if;
  if not p_approve and (v_note is null or char_length(v_note) < 3) then raise exception 'A reason is required to reject.' using errcode = '22023'; end if;
  if p_approve then perform public.investment_require_eligible_investor(v.investor_profile_id); end if;
  update public.subscription_requests set status = case when p_approve then 'approved' else 'rejected' end, approved_by = case when p_approve then v_actor else null end, decided_at = timezone('utc', now()), decision_note = v_note where id = p_id;
  perform public.investment_audit_write(v_actor, 'subscription.' || case when p_approve then 'approved' else 'rejected' end, 'subscription_request', p_id::text,
    jsonb_build_object('status', 'pending_approval'), jsonb_build_object('status', case when p_approve then 'approved' else 'rejected' end, 'note', v_note), p_id::text, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- issuing units (explicit, never automatic)
create or replace function public.issue_units(p_request uuid, p_correlation uuid default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.subscription_requests%rowtype; v_r public.capital_receipts%rowtype; v_units numeric; v_ds text; v_entry bigint;
begin
  if v_actor is null or not public.investment_has_permission('subscriptions', 'issue') then raise exception 'You do not have permission to issue units.' using errcode = '42501'; end if;
  select * into v from public.subscription_requests where id = p_request for update;
  if not found then raise exception 'Subscription request not found.' using errcode = 'P0002'; end if;
  if v.status <> 'approved' then raise exception 'Only an approved request can be issued (current: %).', v.status using errcode = '22023'; end if;
  if v_actor = v.approved_by or v_actor = v.created_by then raise exception 'Units must be issued by someone other than the preparer and the approver.' using errcode = '22023'; end if;
  v_ds := public.investment_resolve_data_status(v.fund_id, v.data_status);
  perform public.investment_require_eligible_investor(v.investor_profile_id);
  select * into v_r from public.capital_receipts where id = v.receipt_id for update;
  if v_r.status <> 'confirmed' or v_r.investor_profile_id <> v.investor_profile_id or v_r.currency <> v.currency or v_r.amount < v.amount then
    raise exception 'The receipt no longer supports this subscription.' using errcode = '22023';
  end if;
  v_units := trunc(v.amount / v.proposed_unit_price, 6);
  if v_units <= 0 then raise exception 'The subscription is too small to issue any units at this price.' using errcode = '22023'; end if;
  insert into public.unit_register_entries (fund_id, investor_profile_id, entry_type, units, unit_price, amount, currency, subscription_request_id, data_status, issued_by)
  values (v.fund_id, v.investor_profile_id, 'issuance', v_units, v.proposed_unit_price, v.amount, v.currency, p_request, v.data_status, v_actor) returning id into v_entry;
  insert into public.fund_interests (fund_id, investor_profile_id, units, data_status) values (v.fund_id, v.investor_profile_id, v_units, v.data_status)
  on conflict (fund_id, investor_profile_id, data_status) do update set units = public.fund_interests.units + excluded.units, updated_at = timezone('utc', now());
  update public.subscription_requests set status = 'issued' where id = p_request;
  perform public.investment_audit_write(v_actor, 'units.issued', 'unit_register_entry', v_entry::text, null,
    jsonb_build_object('request', p_request, 'units', v_units, 'unit_price', v.proposed_unit_price, 'amount', v.amount, 'data_status', v.data_status), p_request::text, p_correlation);
  return v_entry;
end;
$$;

-- Proves the cached holdings equal the append-only register. Returns one row per mismatch (none = consistent).
create or replace function public.verify_register_integrity(p_fund uuid)
returns table (investor_profile_id uuid, data_status text, register_units numeric, interest_units numeric)
language sql stable security definer set search_path = '' as $$
  select coalesce(r.investor_profile_id, i.investor_profile_id), coalesce(r.data_status, i.data_status), coalesce(r.u, 0), coalesce(i.units, 0)
    from (select investor_profile_id, data_status, sum(units) u from public.unit_register_entries where fund_id = p_fund group by 1, 2) r
    full join (select investor_profile_id, data_status, units from public.fund_interests where fund_id = p_fund) i
      on i.investor_profile_id = r.investor_profile_id and i.data_status = r.data_status
   where public.investment_has_permission('unit_register', 'read') and coalesce(r.u, 0) <> coalesce(i.units, 0);
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'create_investor_commitment(uuid,uuid,text,text,text,uuid)', 'decide_investor_commitment(uuid,boolean,text,uuid)',
    'create_capital_call(uuid,text,date,uuid)', 'decide_capital_call(uuid,boolean,uuid)',
    'record_capital_receipt(uuid,uuid,uuid,text,text,date,text,text,uuid)', 'confirm_capital_receipt(uuid,uuid,uuid)',
    'create_subscription_request(uuid,text,text,text,uuid)', 'decide_subscription_request(uuid,boolean,text,uuid)',
    'issue_units(uuid,uuid)', 'verify_register_integrity(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
