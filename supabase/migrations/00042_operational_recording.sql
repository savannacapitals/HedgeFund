-- ================================================================
-- 00042: Operational recording for an active fund
--
-- Everything the admin area records is marked 'simulated' and is hidden from investors. Activating a fund
-- (00041) only allowed operational records to exist; nothing could create one. This adds a per-fund
-- recording mode that every write already consults:
--
--   * funds.recording_mode is 'simulated' (default) or 'operational'.
--   * investment_resolve_data_status() used to turn a blank request into 'simulated'. It now turns a blank
--     request into the fund's recording mode. The admin app never sends a data status (it is not a field in
--     any action), so once a fund is operational every new record for it is operational, and before that
--     every record is simulated. A client still cannot choose.
--   * start_operational_recording(fund, date): administrator only (funds:activate), fund must be active,
--     simulated -> operational only, audited. One-way: nothing switches a fund back.
--   * A table check stops 'operational' on a fund that is not 'active'.
--   * Records created earlier keep the status they were created with. Simulated records are never converted.
--   * FX rates are not tied to a fund. A blank request now records 'operational' once any fund is operational,
--     because an operational journal or valuation refuses a simulated FX rate. Enter new operational rates
--     after switching; older simulated rates stay as they are.
-- Safe to run more than once.
-- ================================================================
alter table public.funds
  add column if not exists recording_mode text not null default 'simulated',
  add column if not exists recording_started_on date,
  add column if not exists recording_started_by uuid references public.profiles(id) on delete set null;

do $$ begin
  alter table public.funds add constraint funds_recording_mode_check check (recording_mode in ('simulated', 'operational'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.funds add constraint funds_operational_needs_active check (recording_mode = 'simulated' or status = 'active');
exception when duplicate_object then null; end $$;

create or replace function public.investment_resolve_data_status(p_fund uuid, p_requested text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v_status text; v_mode text; v_req text;
begin
  select status, recording_mode into v_status, v_mode from public.funds where id = p_fund;
  if not found then raise exception 'Fund not found.' using errcode = 'P0002'; end if;
  v_req := coalesce(nullif(btrim(p_requested), ''), v_mode);
  if v_req not in ('simulated', 'operational') then
    raise exception 'data_status must be simulated or operational.' using errcode = '22023';
  end if;
  if v_req = 'operational' and v_status <> 'active' then
    raise exception 'This fund is not active. Only simulated records can be created until it is activated.' using errcode = '22023';
  end if;
  -- Even a direct call cannot ask for operational records before recording has been started for the fund.
  if v_req = 'operational' and v_mode <> 'operational' then
    raise exception 'Operational recording has not been started for this fund. Only simulated records can be created.' using errcode = '22023';
  end if;
  return v_req;
end;
$$;
revoke all on function public.investment_resolve_data_status(uuid, text) from public, anon, authenticated;

create or replace function public.start_operational_recording(
  p_fund uuid, p_effective_date date, p_correlation uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_status text; v_mode text;
begin
  if v_actor is null or not public.investment_has_permission('funds', 'activate') then
    raise exception 'You do not have permission to start operational recording.' using errcode = '42501';
  end if;
  select status, recording_mode into v_status, v_mode from public.funds where id = p_fund for update;
  if not found then raise exception 'Fund not found.' using errcode = '22023'; end if;
  if v_status <> 'active' then
    raise exception 'The fund must be active first. This fund is %.', v_status using errcode = '22023';
  end if;
  if v_mode <> 'simulated' then
    raise exception 'Operational recording is already on for this fund.' using errcode = '22023';
  end if;
  if p_effective_date is null or p_effective_date > current_date or p_effective_date < date '2000-01-01' then
    raise exception 'The effective date must be between 2000-01-01 and today.' using errcode = '22023';
  end if;
  update public.funds set recording_mode = 'operational', recording_started_on = p_effective_date, recording_started_by = v_actor where id = p_fund;
  perform public.investment_audit_write(v_actor, 'fund.operational_recording_started', 'fund', p_fund::text,
    jsonb_build_object('recording_mode', 'simulated'),
    jsonb_build_object('recording_mode', 'operational', 'effective_date', p_effective_date), null, p_correlation);
end;
$$;
revoke all on function public.start_operational_recording(uuid, date, uuid) from public, anon;
grant execute on function public.start_operational_recording(uuid, date, uuid) to authenticated;

-- FX rates are not tied to a fund: follow the funds. A blank request is operational once any fund is operational.
create or replace function public.create_fx_rate(
  p_base text, p_quote text, p_rate numeric, p_effective_date date, p_source text, p_rate_type text,
  p_data_status text default null, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_version int; v_base text := upper(btrim(coalesce(p_base, ''))); v_quote text := upper(btrim(coalesce(p_quote, '')));
        v_ds text := coalesce(nullif(btrim(p_data_status), ''), case when exists (select 1 from public.funds where recording_mode = 'operational') then 'operational' else 'simulated' end);
begin
  if v_actor is null or not public.investment_has_permission('fx_rates', 'create') then
    raise exception 'You do not have permission to record FX rates.' using errcode = '42501';
  end if;
  if p_rate is null or p_rate <= 0 then raise exception 'The rate must be greater than zero.' using errcode = '22023'; end if;
  if p_rate >= 1000000000 then raise exception 'The rate is out of range.' using errcode = '22023'; end if;
  if p_effective_date is null then raise exception 'An effective date is required.' using errcode = '22023'; end if;
  if p_rate_type not in ('spot', 'closing', 'average', 'budget') then raise exception 'Unknown rate type.' using errcode = '22023'; end if;
  if v_ds not in ('simulated', 'operational') then raise exception 'data_status must be simulated or operational.' using errcode = '22023'; end if;
  if v_base = v_quote then raise exception 'Base and quote currencies must differ.' using errcode = '22023'; end if;
  if (select count(*) from public.currencies where code in (v_base, v_quote) and is_active) <> 2 then
    raise exception 'Both currencies must exist and be active.' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_version from public.fx_rates
   where base_currency = v_base and quote_currency = v_quote and effective_date = p_effective_date
     and rate_type = p_rate_type and source = btrim(p_source);
  insert into public.fx_rates (base_currency, quote_currency, rate, effective_date, source, rate_type, version, data_status, created_by)
  values (v_base, v_quote, p_rate, p_effective_date, btrim(p_source), p_rate_type, v_version, v_ds, v_actor)
  returning id into v_id;
  perform public.investment_audit_write(v_actor, 'fx_rate.created', 'fx_rate', v_id::text, null,
    jsonb_build_object('base', v_base, 'quote', v_quote, 'rate', p_rate, 'effective_date', p_effective_date,
      'source', btrim(p_source), 'rate_type', p_rate_type, 'version', v_version, 'data_status', v_ds), null, p_correlation);
  return v_id;
end;
$$;
