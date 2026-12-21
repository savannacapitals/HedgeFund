-- ================================================================
-- 00041: Activating a fund
--
-- Until now a fund could only be created as 'proposed' and nothing could change that (see 00023). The fund is
-- now authorised and open to eligible investors, so one administrator can activate it.
--
--   * One-way: proposed -> active. An active or closed fund cannot be activated again, and there is still no
--     function that moves a fund back to 'proposed'.
--   * Needs the new permission funds:activate, held only by investment_admin.
--   * Records the effective date and who did it, and writes an audit entry.
--   * Activation only allows 'operational' records to be posted for the fund. It does not turn any existing
--     simulated record into an operational one.
-- Safe to run more than once.
-- ================================================================
insert into public.investment_permissions (role, resource, action) values
  ('investment_admin', 'funds', 'activate')
on conflict (role, resource, action) do nothing;

alter table public.funds
  add column if not exists activated_on date,
  add column if not exists activated_by uuid references public.profiles(id) on delete set null;

create or replace function public.activate_fund(
  p_fund uuid, p_effective_date date, p_correlation uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_status text;
begin
  if v_actor is null or not public.investment_has_permission('funds', 'activate') then
    raise exception 'You do not have permission to activate funds.' using errcode = '42501';
  end if;
  select status into v_status from public.funds where id = p_fund for update;
  if not found then
    raise exception 'Fund not found.' using errcode = '22023';
  end if;
  if v_status <> 'proposed' then
    raise exception 'Only a proposed fund can be activated. This fund is %.', v_status using errcode = '22023';
  end if;
  if p_effective_date is null or p_effective_date > current_date or p_effective_date < date '2000-01-01' then
    raise exception 'The effective date must be between 2000-01-01 and today.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.fund_currency_settings where fund_id = p_fund and effective_to is null) then
    raise exception 'The fund has no functional currency set.' using errcode = '22023';
  end if;
  update public.funds set status = 'active', activated_on = p_effective_date, activated_by = v_actor where id = p_fund;
  perform public.investment_audit_write(v_actor, 'fund.activated', 'fund', p_fund::text,
    jsonb_build_object('status', 'proposed'),
    jsonb_build_object('status', 'active', 'effective_date', p_effective_date), null, p_correlation);
end;
$$;
revoke all on function public.activate_fund(uuid, date, uuid) from public, anon;
grant execute on function public.activate_fund(uuid, date, uuid) to authenticated;
