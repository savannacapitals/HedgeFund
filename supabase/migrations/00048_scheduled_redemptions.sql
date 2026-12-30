-- ================================================================
-- 00048: Scheduled redemptions (request, review, approval, recorded payment)
--
-- RULES
--   * The fund is closed-ended. There is no on-demand redemption. An investor may ask to redeem only:
--       - units whose holding period (lock-up) has ended by the dealing date,
--       - for a dealing date staff have scheduled,
--       - before that date's notice deadline (dealing date minus the notice period).
--   * The lock-up and the notice period are set per fund by staff (fund_redemption_terms). With no terms row
--     the fund accepts no requests. Nothing here supplies a default.
--   * A request is a request. Staff may approve, reduce (approve fewer units), defer or reject it, "subject to
--     available liquidity and the fund's redemption terms". The investor is never promised an amount or a date.
--   * Maker-checker: one person reviews, a different person approves, and the person who records the payment
--     is not the approver. Every step is written to the append-only audit log.
--   * Nothing here moves money. record_redemption_payment() RECORDS that the administrator has paid.
--
-- NOT IN THIS MIGRATION (deliberately)
--   * Units are NOT reduced by a recorded payment yet. The fee engine (00045) works lot by lot and carries each
--     lot's accrued fees, so removing part of a lot needs a decided fee basis first. Until then a paid request
--     still counts against the investor's redeemable units (redemption_committed_units), so the same units
--     cannot be requested twice.
--   * Distributions, exit fees, and the NAV price used at the dealing date.
-- ================================================================

-- ---------------------------------------------------------------- permissions
insert into public.investment_permissions (role, resource, action) values
  ('investment_admin', 'redemptions', 'read'), ('investment_admin', 'redemptions', 'manage'), ('investment_admin', 'redemptions', 'review'),
  ('investment_admin', 'redemptions', 'approve'), ('investment_admin', 'redemptions', 'pay'),
  ('fund_accountant', 'redemptions', 'read'), ('fund_accountant', 'redemptions', 'pay'),
  ('compliance_officer', 'redemptions', 'read'), ('auditor', 'redemptions', 'read')
on conflict do nothing;

-- ---------------------------------------------------------------- tables
create table public.fund_redemption_terms (
  fund_id uuid primary key references public.funds(id) on delete restrict,
  lockup_months smallint not null check (lockup_months between 0 and 120),
  notice_days smallint not null check (notice_days between 0 and 365),
  updated_by uuid not null references public.profiles(id) on delete restrict,
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.dealing_dates (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  dealing_date date not null,
  notice_deadline date not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  unique (fund_id, dealing_date),
  constraint dealing_notice_before check (notice_deadline <= dealing_date)
);

create table public.redemption_requests (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.funds(id) on delete restrict,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  dealing_date_id uuid not null references public.dealing_dates(id) on delete restrict,
  data_status text not null check (data_status in ('simulated', 'operational')),
  units_requested numeric(24,6) not null check (units_requested > 0),
  all_units boolean not null default false,
  investor_note text check (investor_note is null or char_length(investor_note) <= 500),
  status text not null default 'pending_review' check (status in ('pending_review', 'recommended', 'approved', 'rejected', 'deferred', 'cancelled', 'paid')),
  units_approved numeric(24,6) check (units_approved is null or units_approved > 0),
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  reviewed_by uuid references public.profiles(id) on delete restrict,
  reviewed_at timestamptz,
  approved_by uuid references public.profiles(id) on delete restrict,
  decided_at timestamptz,
  paid_amount numeric(24,4) check (paid_amount is null or paid_amount > 0),
  paid_currency text references public.currencies(code),
  paid_on date,
  payment_reference text check (payment_reference is null or char_length(payment_reference) between 3 and 120),
  paid_by uuid references public.profiles(id) on delete restrict,
  paid_recorded_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  constraint redemption_units_within check (units_approved is null or units_approved <= units_requested),
  constraint redemption_review_maker_checker check (approved_by is null or reviewed_by is null or approved_by <> reviewed_by),
  constraint redemption_pay_maker_checker check (paid_by is null or approved_by is null or paid_by <> approved_by),
  constraint redemption_paid_shape check ((status = 'paid') = (paid_amount is not null and paid_currency is not null and paid_on is not null and payment_reference is not null and paid_by is not null)),
  constraint redemption_approved_shape check (status not in ('approved', 'paid') or (approved_by is not null and units_approved is not null))
);
-- One live request per investor per dealing date.
create unique index redemption_requests_one_live on public.redemption_requests (investor_profile_id, dealing_date_id)
  where status in ('pending_review', 'recommended', 'approved', 'paid');
create index redemption_requests_fund_idx on public.redemption_requests (fund_id, status);

create or replace function public.redemption_requests_no_delete()
returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Redemption requests cannot be removed. Cancel or reject them instead.' using errcode = '42501'; end;
$$;
create trigger redemption_requests_no_delete before delete on public.redemption_requests for each row execute function public.redemption_requests_no_delete();
create trigger redemption_requests_no_truncate before truncate on public.redemption_requests for each statement execute function public.redemption_requests_no_delete();

-- ---------------------------------------------------------------- row-level security (reads only; writes go through the functions)
alter table public.fund_redemption_terms enable row level security;
alter table public.dealing_dates enable row level security;
alter table public.redemption_requests enable row level security;
-- Reads only. Every write goes through the functions below (Supabase would otherwise grant writes by default).
revoke all on public.fund_redemption_terms, public.dealing_dates, public.redemption_requests from anon, authenticated;
grant select on public.fund_redemption_terms, public.dealing_dates, public.redemption_requests to authenticated;

create policy redemption_terms_staff_select on public.fund_redemption_terms for select to authenticated using (public.investment_has_permission('redemptions', 'read'));
create policy redemption_terms_investor_select on public.fund_redemption_terms for select to authenticated
  using (exists (select 1 from public.fund_interests fi where fi.fund_id = fund_redemption_terms.fund_id and fi.data_status = 'operational' and fi.investor_profile_id in (select public.investment_my_investor_ids())));

create policy dealing_dates_staff_select on public.dealing_dates for select to authenticated using (public.investment_has_permission('redemptions', 'read'));
create policy dealing_dates_investor_select on public.dealing_dates for select to authenticated
  using (status = 'scheduled' and exists (select 1 from public.fund_interests fi where fi.fund_id = dealing_dates.fund_id and fi.data_status = 'operational' and fi.investor_profile_id in (select public.investment_my_investor_ids())));

create policy redemption_requests_staff_select on public.redemption_requests for select to authenticated using (public.investment_has_permission('redemptions', 'read'));
create policy redemption_requests_investor_select on public.redemption_requests for select to authenticated
  using (data_status = 'operational' and investor_profile_id in (select public.investment_my_investor_ids()));

-- ---------------------------------------------------------------- helpers
-- Units already spoken for by a live or paid request. Paid requests stay counted until a later migration reduces the register.
create or replace function public.redemption_committed_units(p_investor uuid, p_fund uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(sum(coalesce(units_approved, units_requested)), 0)
    from public.redemption_requests
   where investor_profile_id = p_investor and fund_id = p_fund and status in ('pending_review', 'recommended', 'approved', 'paid');
$$;
revoke all on function public.redemption_committed_units(uuid, uuid) from public, anon, authenticated;

-- Units whose lock-up has ended on the dealing date, less units already requested. Whole-lot lock-up by issue date (UTC).
create or replace function public.redeemable_units_on(p_investor uuid, p_fund uuid, p_dealing date)
returns numeric language sql stable security definer set search_path = '' as $$
  select greatest(
    coalesce((select sum(u.units)
                from public.unit_register_entries u
                join public.fund_redemption_terms t on t.fund_id = u.fund_id
               where u.fund_id = p_fund and u.investor_profile_id = p_investor and u.data_status = 'operational' and u.entry_type = 'issuance'
                 and ((u.created_at at time zone 'utc')::date + make_interval(months => t.lockup_months))::date <= p_dealing), 0)
    - public.redemption_committed_units(p_investor, p_fund), 0);
$$;
revoke all on function public.redeemable_units_on(uuid, uuid, date) from public, anon, authenticated;

-- What an investor may see: the units they could ask for on a scheduled date.
create or replace function public.investor_redeemable_units(p_investor uuid, p_dealing uuid)
returns table (units text) language plpgsql stable security definer set search_path = '' as $$
declare d public.dealing_dates%rowtype;
begin
  if auth.uid() is null or p_investor not in (select public.investment_my_investor_ids()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
  select * into d from public.dealing_dates where id = p_dealing and status = 'scheduled';
  if not found then return query select '0'::text; return; end if;
  return query select public.redeemable_units_on(p_investor, d.fund_id, d.dealing_date)::text;
end;
$$;

-- ---------------------------------------------------------------- staff: terms and dealing dates
create or replace function public.set_redemption_terms(p_fund uuid, p_lockup_months int, p_notice_days int, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_prev public.fund_redemption_terms%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('redemptions', 'manage') then raise exception 'You do not have permission to set redemption terms.' using errcode = '42501'; end if;
  if not exists (select 1 from public.funds where id = p_fund) then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  if p_lockup_months is null or p_lockup_months < 0 or p_lockup_months > 120 then raise exception 'The holding period must be between 0 and 120 months.' using errcode = '22023'; end if;
  if p_notice_days is null or p_notice_days < 0 or p_notice_days > 365 then raise exception 'The notice period must be between 0 and 365 days.' using errcode = '22023'; end if;
  select * into v_prev from public.fund_redemption_terms where fund_id = p_fund for update;
  insert into public.fund_redemption_terms (fund_id, lockup_months, notice_days, updated_by) values (p_fund, p_lockup_months, p_notice_days, v_actor)
  on conflict (fund_id) do update set lockup_months = excluded.lockup_months, notice_days = excluded.notice_days, updated_by = excluded.updated_by, updated_at = timezone('utc', now());
  perform public.investment_audit_write(v_actor, 'redemption_terms.set', 'fund_redemption_terms', p_fund::text,
    case when v_prev.fund_id is null then null else jsonb_build_object('lockup_months', v_prev.lockup_months, 'notice_days', v_prev.notice_days) end,
    jsonb_build_object('lockup_months', p_lockup_months, 'notice_days', p_notice_days), null, p_correlation);
end;
$$;

create or replace function public.schedule_dealing_date(p_fund uuid, p_date date, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); t public.fund_redemption_terms%rowtype; v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('redemptions', 'manage') then raise exception 'You do not have permission to schedule dealing dates.' using errcode = '42501'; end if;
  select * into t from public.fund_redemption_terms where fund_id = p_fund;
  if not found then raise exception 'Set the fund''s redemption terms first.' using errcode = '22023'; end if;
  if p_date is null or p_date < current_date + t.notice_days then raise exception 'A dealing date must be at least % days from today, so the notice period can be given.', t.notice_days using errcode = '22023'; end if;
  begin
    insert into public.dealing_dates (fund_id, dealing_date, notice_deadline, created_by) values (p_fund, p_date, p_date - t.notice_days, v_actor) returning id into v_id;
  exception when unique_violation then raise exception 'That dealing date already exists for this fund.' using errcode = '23505'; end;
  perform public.investment_audit_write(v_actor, 'dealing_date.scheduled', 'dealing_date', v_id::text, null, jsonb_build_object('fund_id', p_fund, 'dealing_date', p_date, 'notice_deadline', p_date - t.notice_days), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.cancel_dealing_date(p_id uuid, p_note text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); d public.dealing_dates%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('redemptions', 'manage') then raise exception 'You do not have permission to cancel dealing dates.' using errcode = '42501'; end if;
  select * into d from public.dealing_dates where id = p_id for update;
  if not found then raise exception 'Dealing date not found.' using errcode = 'P0002'; end if;
  if d.status <> 'scheduled' then raise exception 'This dealing date is already %.', d.status using errcode = '22023'; end if;
  if v_note is null or char_length(v_note) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  if exists (select 1 from public.redemption_requests where dealing_date_id = p_id and status in ('pending_review', 'recommended', 'approved', 'paid')) then
    raise exception 'Decide or reject the requests for this date first.' using errcode = '22023';
  end if;
  update public.dealing_dates set status = 'cancelled' where id = p_id;
  perform public.investment_audit_write(v_actor, 'dealing_date.cancelled', 'dealing_date', p_id::text, jsonb_build_object('status', 'scheduled'), jsonb_build_object('status', 'cancelled', 'note', v_note), null, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- investor: request and cancel
create or replace function public.request_redemption(p_investor uuid, p_dealing uuid, p_units text, p_all boolean, p_note text, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); d public.dealing_dates%rowtype; v_avail numeric; v_units numeric; v_id uuid; v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_ds text;
begin
  if v_actor is null or p_investor not in (select public.investment_my_investor_ids()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
  perform public.investment_require_eligible_investor(p_investor);
  select * into d from public.dealing_dates where id = p_dealing for share;
  if not found or d.status <> 'scheduled' then raise exception 'That dealing date is not open.' using errcode = '22023'; end if;
  if not exists (select 1 from public.fund_redemption_terms where fund_id = d.fund_id) then raise exception 'This fund is not accepting redemption requests.' using errcode = '22023'; end if;
  if current_date > d.notice_deadline then raise exception 'The notice deadline for this dealing date has passed. Choose the next date.' using errcode = '22023'; end if;
  if v_note is not null and char_length(v_note) > 500 then raise exception 'Keep the note to 500 characters.' using errcode = '22023'; end if;
  v_ds := public.investment_resolve_data_status(d.fund_id, 'operational');
  -- Serialise requests from one investor so two taps cannot both spend the same units.
  perform 1 from public.investor_profiles where id = p_investor for update;
  v_avail := public.redeemable_units_on(p_investor, d.fund_id, d.dealing_date);
  if v_avail <= 0 then raise exception 'You have no units that will be past the holding period on that date.' using errcode = '22023'; end if;
  if coalesce(p_all, false) then
    v_units := trunc(v_avail, 6);
  else
    if p_units is null or p_units !~ '^[0-9]{1,18}(\.[0-9]{1,6})?$' or p_units::numeric <= 0 then raise exception 'Enter the number of units as a plain positive number.' using errcode = '22023'; end if;
    v_units := p_units::numeric;
    if v_units > v_avail then raise exception 'You can request at most % units for that date.', trunc(v_avail, 6) using errcode = '22023'; end if;
  end if;
  begin
    insert into public.redemption_requests (fund_id, investor_profile_id, dealing_date_id, data_status, units_requested, all_units, investor_note, created_by)
    values (d.fund_id, p_investor, p_dealing, v_ds, v_units, coalesce(p_all, false), v_note, v_actor) returning id into v_id;
  exception when unique_violation then raise exception 'You already have a request for this dealing date. Cancel it first to change it.' using errcode = '23505'; end;
  perform public.investment_audit_write(v_actor, 'redemption.requested', 'redemption_request', v_id::text, null,
    jsonb_build_object('investor', p_investor, 'dealing_date', d.dealing_date, 'units', v_units, 'all_units', coalesce(p_all, false)), null, p_correlation);
  return v_id;
end;
$$;

create or replace function public.cancel_redemption_request(p_id uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); r public.redemption_requests%rowtype; d public.dealing_dates%rowtype;
begin
  select * into r from public.redemption_requests where id = p_id for update;
  if not found or v_actor is null or r.investor_profile_id not in (select public.investment_my_investor_ids()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
  if r.status not in ('pending_review', 'recommended', 'approved') then raise exception 'This request is already %, so it cannot be cancelled.', r.status using errcode = '22023'; end if;
  select * into d from public.dealing_dates where id = r.dealing_date_id;
  if current_date > d.notice_deadline then raise exception 'The notice deadline has passed. The request can no longer be cancelled here; contact us.' using errcode = '22023'; end if;
  update public.redemption_requests set status = 'cancelled', cancelled_at = timezone('utc', now()) where id = p_id;
  perform public.investment_audit_write(v_actor, 'redemption.cancelled', 'redemption_request', p_id::text, jsonb_build_object('status', r.status), jsonb_build_object('status', 'cancelled'), null, p_correlation);
end;
$$;

-- ---------------------------------------------------------------- staff: review, approve, record payment
create or replace function public.review_redemption_request(p_id uuid, p_action text, p_units text, p_note text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); r public.redemption_requests%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_units numeric; v_new text;
begin
  if v_actor is null or not public.investment_has_permission('redemptions', 'review') then raise exception 'You do not have permission to review redemption requests.' using errcode = '42501'; end if;
  if p_action not in ('recommend', 'reject', 'defer') then raise exception 'Choose recommend, reject or defer.' using errcode = '22023'; end if;
  select * into r from public.redemption_requests where id = p_id for update;
  if not found then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if r.status <> 'pending_review' then raise exception 'This request is already %.', r.status using errcode = '22023'; end if;
  if p_action <> 'recommend' and (v_note is null or char_length(v_note) < 3) then raise exception 'A reason is required to % a request.', p_action using errcode = '22023'; end if;
  if p_action = 'recommend' then
    if p_units is null or btrim(p_units) = '' then v_units := r.units_requested;
    elsif p_units !~ '^[0-9]{1,18}(\.[0-9]{1,6})?$' or p_units::numeric <= 0 then raise exception 'Enter the units to approve as a plain positive number.' using errcode = '22023';
    else v_units := p_units::numeric; end if;
    if v_units > r.units_requested then raise exception 'You cannot approve more units than were requested (%).', r.units_requested using errcode = '22023'; end if;
    perform public.investment_require_eligible_investor(r.investor_profile_id);
  end if;
  v_new := case p_action when 'recommend' then 'recommended' when 'reject' then 'rejected' else 'deferred' end;
  update public.redemption_requests set status = v_new, units_approved = case when p_action = 'recommend' then v_units end, decision_note = coalesce(v_note, decision_note), reviewed_by = v_actor, reviewed_at = timezone('utc', now()) where id = p_id;
  perform public.investment_audit_write(v_actor, 'redemption.' || v_new, 'redemption_request', p_id::text, jsonb_build_object('status', 'pending_review'),
    jsonb_build_object('status', v_new, 'units_approved', v_units, 'note', v_note), p_id::text, p_correlation);
end;
$$;

create or replace function public.decide_redemption_request(p_id uuid, p_approve boolean, p_note text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); r public.redemption_requests%rowtype; d public.dealing_dates%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_new text;
begin
  if v_actor is null or not public.investment_has_permission('redemptions', 'approve') then raise exception 'You do not have permission to approve redemption requests.' using errcode = '42501'; end if;
  select * into r from public.redemption_requests where id = p_id for update;
  if not found then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if r.status <> 'recommended' then raise exception 'Only a reviewed request can be decided (current: %).', r.status using errcode = '22023'; end if;
  if r.reviewed_by = v_actor then raise exception 'You reviewed this request. A different person must decide it.' using errcode = '22023'; end if;
  if not p_approve and (v_note is null or char_length(v_note) < 3) then raise exception 'A reason is required to reject.' using errcode = '22023'; end if;
  if p_approve then
    select * into d from public.dealing_dates where id = r.dealing_date_id;
    if d.status <> 'scheduled' then raise exception 'The dealing date is no longer scheduled.' using errcode = '22023'; end if;
    perform public.investment_require_eligible_investor(r.investor_profile_id);
  end if;
  v_new := case when p_approve then 'approved' else 'rejected' end;
  update public.redemption_requests set status = v_new, approved_by = case when p_approve then v_actor end, decided_at = timezone('utc', now()), decision_note = coalesce(v_note, decision_note), units_approved = case when p_approve then units_approved end where id = p_id;
  perform public.investment_audit_write(v_actor, 'redemption.' || v_new, 'redemption_request', p_id::text, jsonb_build_object('status', 'recommended'), jsonb_build_object('status', v_new, 'note', v_note), p_id::text, p_correlation);
end;
$$;

-- Records that the administrator has paid. It does not pay anything. The amount is whatever the administrator paid,
-- worked out under the fund's documents; this system does not calculate it.
create or replace function public.record_redemption_payment(p_id uuid, p_amount text, p_currency text, p_paid_on date, p_reference text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); r public.redemption_requests%rowtype; d public.dealing_dates%rowtype; v_amt numeric; v_ref text := btrim(coalesce(p_reference, ''));
begin
  if v_actor is null or not public.investment_has_permission('redemptions', 'pay') then raise exception 'You do not have permission to record redemption payments.' using errcode = '42501'; end if;
  select * into r from public.redemption_requests where id = p_id for update;
  if not found then raise exception 'Request not found.' using errcode = 'P0002'; end if;
  if r.status <> 'approved' then raise exception 'Only an approved request can be marked paid (current: %).', r.status using errcode = '22023'; end if;
  if r.approved_by = v_actor then raise exception 'You approved this request. A different person must record the payment.' using errcode = '22023'; end if;
  select * into d from public.dealing_dates where id = r.dealing_date_id;
  if current_date < d.dealing_date then raise exception 'Payment cannot be recorded before the dealing date (%).', d.dealing_date using errcode = '22023'; end if;
  if p_paid_on is null or p_paid_on < d.dealing_date or p_paid_on > current_date then raise exception 'The payment date must be between the dealing date and today.' using errcode = '22023'; end if;
  if char_length(v_ref) < 3 or char_length(v_ref) > 120 then raise exception 'Enter the payment reference (3-120 characters).' using errcode = '22023'; end if;
  v_amt := public.investment_parse_amount(upper(btrim(coalesce(p_currency, ''))), p_amount, 'payment amount');
  update public.redemption_requests set status = 'paid', paid_amount = v_amt, paid_currency = upper(btrim(p_currency)), paid_on = p_paid_on, payment_reference = v_ref, paid_by = v_actor, paid_recorded_at = timezone('utc', now()) where id = p_id;
  perform public.investment_audit_write(v_actor, 'redemption.paid', 'redemption_request', p_id::text, jsonb_build_object('status', 'approved'),
    jsonb_build_object('status', 'paid', 'amount', v_amt, 'currency', upper(btrim(p_currency)), 'paid_on', p_paid_on, 'reference', v_ref, 'units_approved', r.units_approved), p_id::text, p_correlation);
end;
$$;

-- Investors whose holding period ends within a window, for the eligibility email. One row per investor and fund.
create or replace function public.redemption_newly_eligible(p_from date, p_to date)
returns table (investor_profile_id uuid, fund_id uuid, units numeric, first_eligible_on date)
language sql stable security definer set search_path = '' as $$
  select u.investor_profile_id, u.fund_id, sum(u.units), min(((u.created_at at time zone 'utc')::date + make_interval(months => t.lockup_months))::date)
    from public.unit_register_entries u
    join public.fund_redemption_terms t on t.fund_id = u.fund_id
   where public.investment_has_permission('redemptions', 'read')
     and u.data_status = 'operational' and u.entry_type = 'issuance'
     and ((u.created_at at time zone 'utc')::date + make_interval(months => t.lockup_months))::date between p_from and p_to
   group by u.investor_profile_id, u.fund_id;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'investor_redeemable_units(uuid,uuid)', 'set_redemption_terms(uuid,int,int,uuid)', 'schedule_dealing_date(uuid,date,uuid)', 'cancel_dealing_date(uuid,text,uuid)',
    'request_redemption(uuid,uuid,text,boolean,text,uuid)', 'cancel_redemption_request(uuid,uuid)', 'review_redemption_request(uuid,text,text,text,uuid)',
    'decide_redemption_request(uuid,boolean,text,uuid)', 'record_redemption_payment(uuid,text,text,date,text,uuid)', 'redemption_newly_eligible(date,date)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
