-- ================================================================
-- 00019: Investment access control + append-only audit log  (Phase 2)
--
-- WHY THIS EXISTS
--   Investment staff are NOT modelled with profiles.role (which governs Academy, content and
--   orders). This is a separate, fund-aware permission system, so a person can be an Academy
--   learner and an investor at the same time, and a compliance officer needs no Academy rights.
--
-- DESIGN RULES
--   * Roles come from the Phase 0 spec. Permissions are DATA (investment_permissions), seeded here
--     and extended by later phases with new rows. Nothing is granted by default to anyone.
--   * The browser-facing roles (anon, authenticated) can only SELECT, and only what a policy allows.
--     Every change goes through a SECURITY DEFINER function that re-checks auth.uid() against the
--     permission table, so the check cannot be skipped by calling PostgREST directly.
--   * Every SECURITY DEFINER function pins search_path to '' and uses fully qualified names, so a
--     caller cannot hijack it with a look-alike object.
--   * Policies call investment_has_permission(), a SECURITY DEFINER helper, instead of reading
--     investment_role_assignments inline. That avoids recursive RLS.
--   * The audit log is append-only: UPDATE, DELETE and TRUNCATE are rejected by triggers for
--     EVERY role, and no client role may write to it directly.
--   * fund_id is carried now (nullable = all funds) but has no foreign key yet: the funds table
--     arrives in Phase 3, which will add the constraint.
--   * Additive only. Nothing from 00001-00018 is altered.
-- ================================================================

-- ---------------------------------------------------------------- audit log
create table public.investment_audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default timezone('utc', now()),
  actor_id uuid,                              -- null only for system actions such as bootstrap
  action text not null check (char_length(action) between 3 and 80),
  resource_type text not null check (char_length(resource_type) between 2 and 60),
  resource_id text,
  previous_state jsonb,
  new_state jsonb,
  approval_reference text,
  correlation_id uuid
);
create index investment_audit_log_occurred_idx on public.investment_audit_log (occurred_at desc);
create index investment_audit_log_resource_idx on public.investment_audit_log (resource_type, resource_id);
create index investment_audit_log_actor_idx on public.investment_audit_log (actor_id, occurred_at desc);

create or replace function public.investment_audit_log_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'The investment audit log is append-only.' using errcode = '42501';
end;
$$;

create trigger investment_audit_log_no_change
  before update or delete on public.investment_audit_log
  for each row execute function public.investment_audit_log_immutable();
create trigger investment_audit_log_no_truncate
  before truncate on public.investment_audit_log
  for each statement execute function public.investment_audit_log_immutable();

alter table public.investment_audit_log enable row level security;
revoke all on public.investment_audit_log from anon, authenticated;

-- Internal writer. Not callable by clients; other SECURITY DEFINER functions use it.
create or replace function public.investment_audit_write(
  p_actor uuid, p_action text, p_resource_type text, p_resource_id text,
  p_previous jsonb, p_new jsonb, p_approval_ref text default null, p_correlation uuid default null
) returns bigint language plpgsql security definer set search_path = '' as $$
declare v_id bigint;
begin
  insert into public.investment_audit_log
    (actor_id, action, resource_type, resource_id, previous_state, new_state, approval_reference, correlation_id)
  values (p_actor, p_action, p_resource_type, p_resource_id, p_previous, p_new, p_approval_ref, p_correlation)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.investment_audit_write(uuid, text, text, text, jsonb, jsonb, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- roles, permissions, assignments
create table public.investment_permissions (
  role text not null check (role in (
    'investment_admin', 'portfolio_manager', 'investment_analyst', 'fund_accountant',
    'compliance_officer', 'operations_officer', 'auditor', 'investor'
  )),
  resource text not null check (resource ~ '^[a-z_]+$'),
  action text not null check (action ~ '^[a-z_]+$'),
  primary key (role, resource, action)
);

-- Phase 2 permissions. Later phases add rows for funds, commitments, ledger, valuations and so on.
insert into public.investment_permissions (role, resource, action) values
  ('investment_admin',   'enquiries',            'read'),
  ('investment_admin',   'enquiries',            'update'),
  ('investment_admin',   'investor_profiles',    'read'),
  ('investment_admin',   'investor_profiles',    'create'),
  ('investment_admin',   'investor_profiles',    'link'),
  ('investment_admin',   'investor_verification','review'),
  ('investment_admin',   'investor_verification','approve'),
  ('investment_admin',   'investor_documents',   'read'),
  ('investment_admin',   'investor_documents',   'upload'),
  ('investment_admin',   'investor_documents',   'review'),
  ('investment_admin',   'investor_documents',   'publish'),
  ('investment_admin',   'investor_documents',   'download'),
  ('investment_admin',   'audit_log',            'read'),
  ('investment_admin',   'access',               'read'),
  ('investment_admin',   'access',               'manage'),
  ('compliance_officer', 'enquiries',            'read'),
  ('compliance_officer', 'enquiries',            'update'),
  ('compliance_officer', 'investor_profiles',    'read'),
  ('compliance_officer', 'investor_verification','review'),
  ('compliance_officer', 'investor_verification','approve'),
  ('compliance_officer', 'investor_documents',   'read'),
  ('compliance_officer', 'investor_documents',   'review'),
  ('compliance_officer', 'investor_documents',   'publish'),
  ('compliance_officer', 'investor_documents',   'download'),
  ('compliance_officer', 'audit_log',            'read'),
  ('operations_officer', 'enquiries',            'read'),
  ('operations_officer', 'enquiries',            'update'),
  ('operations_officer', 'investor_profiles',    'read'),
  ('operations_officer', 'investor_profiles',    'create'),
  ('operations_officer', 'investor_profiles',    'link'),
  ('operations_officer', 'investor_verification','review'),
  ('operations_officer', 'investor_documents',   'read'),
  ('operations_officer', 'investor_documents',   'upload'),
  ('operations_officer', 'investor_documents',   'download'),
  ('auditor',            'enquiries',            'read'),
  ('auditor',            'investor_profiles',    'read'),
  ('auditor',            'investor_documents',   'read'),
  ('auditor',            'audit_log',            'read'),
  ('auditor',            'access',               'read');

create table public.investment_role_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in (
    'investment_admin', 'portfolio_manager', 'investment_analyst', 'fund_accountant',
    'compliance_officer', 'operations_officer', 'auditor', 'investor'
  )),
  fund_id uuid,                                   -- null = all funds. FK added when funds exist (Phase 3).
  granted_by uuid references public.profiles(id) on delete set null,
  granted_at timestamptz not null default timezone('utc', now()),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id) on delete set null,
  revoke_reason text,
  constraint investment_assignment_revoke_shape check ((revoked_at is null) = (revoked_by is null) or revoked_at is not null)
);
-- One ACTIVE assignment per user, role and fund scope. History is kept: revocation sets revoked_at.
create unique index investment_role_assignments_active_unique
  on public.investment_role_assignments (user_id, role, coalesce(fund_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where revoked_at is null;
create index investment_role_assignments_user_idx on public.investment_role_assignments (user_id) where revoked_at is null;

alter table public.investment_permissions enable row level security;
alter table public.investment_role_assignments enable row level security;
revoke all on public.investment_permissions, public.investment_role_assignments from anon, authenticated;
grant select on public.investment_permissions, public.investment_role_assignments to authenticated;

-- ---------------------------------------------------------------- helper functions
-- Does the CURRENT user hold a permission? A fund-scoped assignment only counts when the same
-- fund is asked for; asking with no fund only matches all-funds assignments.
create or replace function public.investment_has_permission(p_resource text, p_action text, p_fund uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.investment_role_assignments a
    join public.investment_permissions p on p.role = a.role
    where a.user_id = auth.uid()
      and a.revoked_at is null
      and p.resource = p_resource
      and p.action = p_action
      and (a.fund_id is null or a.fund_id = p_fund)
  );
$$;
revoke all on function public.investment_has_permission(text, text, uuid) from public, anon;
grant execute on function public.investment_has_permission(text, text, uuid) to authenticated;

create or replace function public.my_investment_permissions()
returns table (role text, resource text, action text, fund_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.role, p.resource, p.action, a.fund_id
  from public.investment_role_assignments a
  join public.investment_permissions p on p.role = a.role
  where a.user_id = auth.uid() and a.revoked_at is null;
$$;
revoke all on function public.my_investment_permissions() from public, anon;
grant execute on function public.my_investment_permissions() to authenticated;

create or replace function public.my_investment_roles()
returns table (role text, fund_id uuid)
language sql stable security definer set search_path = '' as $$
  select a.role, a.fund_id from public.investment_role_assignments a
  where a.user_id = auth.uid() and a.revoked_at is null;
$$;
revoke all on function public.my_investment_roles() from public, anon;
grant execute on function public.my_investment_roles() to authenticated;

-- ---------------------------------------------------------------- policies
create policy investment_permissions_select on public.investment_permissions
  for select to authenticated using (public.investment_has_permission('access', 'read'));

create policy investment_assignments_select on public.investment_role_assignments
  for select to authenticated
  using (user_id = auth.uid() or public.investment_has_permission('access', 'read'));

create policy investment_audit_select on public.investment_audit_log
  for select to authenticated using (public.investment_has_permission('audit_log', 'read'));
grant select on public.investment_audit_log to authenticated;

-- ---------------------------------------------------------------- permission changes (audited)
create or replace function public.grant_investment_role(
  p_user_id uuid, p_role text, p_fund_id uuid default null, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('access', 'manage') then
    raise exception 'You do not have permission to manage investment access.' using errcode = '42501';
  end if;
  if p_role = 'investor' then
    raise exception 'The investor role is assigned by linking an investor profile, not here.' using errcode = '22023';
  end if;
  if p_role not in ('investment_admin','portfolio_manager','investment_analyst','fund_accountant','compliance_officer','operations_officer','auditor') then
    raise exception 'Unknown investment role.' using errcode = '22023';
  end if;
  if p_user_id = v_actor then
    raise exception 'You cannot grant investment roles to yourself. Ask another investment administrator.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'That user does not exist.' using errcode = 'P0002';
  end if;
  begin
    insert into public.investment_role_assignments (user_id, role, fund_id, granted_by)
    values (p_user_id, p_role, p_fund_id, v_actor) returning id into v_id;
  exception when unique_violation then
    raise exception 'That user already holds this role.' using errcode = '23505';
  end;
  perform public.investment_audit_write(v_actor, 'permission.granted', 'investment_role_assignment', v_id::text,
    null, jsonb_build_object('user_id', p_user_id, 'role', p_role, 'fund_id', p_fund_id), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.grant_investment_role(uuid, text, uuid, uuid) from public, anon;
grant execute on function public.grant_investment_role(uuid, text, uuid, uuid) to authenticated;

create or replace function public.revoke_investment_role(
  p_assignment_id uuid, p_reason text, p_correlation uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_a public.investment_role_assignments%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('access', 'manage') then
    raise exception 'You do not have permission to manage investment access.' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 3 then
    raise exception 'A reason is required.' using errcode = '22023';
  end if;
  select * into v_a from public.investment_role_assignments where id = p_assignment_id and revoked_at is null for update;
  if not found then raise exception 'Assignment not found or already revoked.' using errcode = 'P0002'; end if;
  if v_a.role = 'investor' then
    raise exception 'The investor role is removed by unlinking the investor profile.' using errcode = '22023';
  end if;
  if v_a.user_id = v_actor then
    raise exception 'You cannot revoke your own investment role.' using errcode = '22023';
  end if;
  if v_a.role = 'investment_admin' and (
    select count(*) from public.investment_role_assignments where role = 'investment_admin' and revoked_at is null
  ) <= 1 then
    raise exception 'This is the last investment administrator and cannot be revoked.' using errcode = '22023';
  end if;
  update public.investment_role_assignments
     set revoked_at = timezone('utc', now()), revoked_by = v_actor, revoke_reason = v_reason
   where id = p_assignment_id;
  perform public.investment_audit_write(v_actor, 'permission.revoked', 'investment_role_assignment', p_assignment_id::text,
    jsonb_build_object('user_id', v_a.user_id, 'role', v_a.role, 'fund_id', v_a.fund_id),
    jsonb_build_object('revoked', true, 'reason', v_reason), null, p_correlation);
end;
$$;
revoke all on function public.revoke_investment_role(uuid, text, uuid) from public, anon;
grant execute on function public.revoke_investment_role(uuid, text, uuid) to authenticated;

-- First administrator. Run ONCE from the Supabase SQL editor (as postgres) or with the service role.
-- Refuses to run if an investment administrator already exists. Not callable from the browser.
create or replace function public.bootstrap_first_investment_admin(p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_id uuid;
begin
  if exists (select 1 from public.investment_role_assignments where role = 'investment_admin' and revoked_at is null) then
    raise exception 'An investment administrator already exists. Use the Access page instead.' using errcode = '22023';
  end if;
  select id into v_user from public.profiles where lower(email) = lower(btrim(p_email));
  if v_user is null then raise exception 'No user with that email.' using errcode = 'P0002'; end if;
  insert into public.investment_role_assignments (user_id, role, granted_by) values (v_user, 'investment_admin', null) returning id into v_id;
  perform public.investment_audit_write(null, 'permission.bootstrap', 'investment_role_assignment', v_id::text,
    null, jsonb_build_object('user_id', v_user, 'role', 'investment_admin'), null, null);
  return v_id;
end;
$$;
revoke all on function public.bootstrap_first_investment_admin(text) from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.bootstrap_first_investment_admin(text) to service_role;
  end if;
end $$;

comment on table public.investment_audit_log is 'Append-only. UPDATE/DELETE/TRUNCATE are rejected by trigger for every role. Written only by SECURITY DEFINER functions.';
comment on table public.investment_role_assignments is 'Investment roles, separate from profiles.role. Revocation keeps history. fund_id null = all funds.';
