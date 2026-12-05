-- ================================================================
-- 00021: Investor profiles and verification workflow  (Phase 2)
--
--   * investor_profiles is separate from profiles (the login account). A profile can exist before
--     the person has an account; it is linked to an account later, deliberately and audited.
--   * Verification is MAKER-CHECKER, enforced here and not only in the UI:
--       - a reviewer RECOMMENDS (investor_verification:review);
--       - a DIFFERENT person with investor_verification:approve verifies or rejects;
--       - nobody may act on a profile linked to their own account.
--   * Verification states are tracked, not interpreted: this schema does not encode any
--     jurisdiction's KYC/AML rules. eligibility_basis is free text recorded by compliance.
--   * Verified does NOT mean the investor may subscribe or hold anything. That is Phase 3+.
--   * verification events are append-only. Every change is also written to investment_audit_log.
-- ================================================================

create table public.investor_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  source_enquiry_id uuid unique references public.investor_enquiries(id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (email = lower(btrim(email)) and char_length(email) between 5 and 254),
  country text not null check (char_length(btrim(country)) between 2 and 80),
  investor_category text not null check (
    investor_category in ('Individual investor', 'Family office', 'Institutional investor', 'Adviser or intermediary', 'Other')
  ),
  verification_status text not null default 'not_started' check (
    verification_status in ('not_started', 'in_review', 'info_requested', 'verified', 'rejected', 'suspended')
  ),
  eligibility_status text not null default 'unassessed' check (
    eligibility_status in ('unassessed', 'under_assessment', 'eligible', 'not_eligible')
  ),
  eligibility_basis text check (eligibility_basis is null or char_length(eligibility_basis) <= 1000),
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint investor_profiles_verified_shape check ((verification_status = 'verified') = (verified_at is not null))
);
create unique index investor_profiles_email_unique on public.investor_profiles (email);
create index investor_profiles_status_idx on public.investor_profiles (verification_status);

create or replace function public.investor_profiles_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := timezone('utc', now()); return new; end;
$$;
create trigger investor_profiles_touch_updated_at before update on public.investor_profiles
  for each row execute function public.investor_profiles_touch_updated_at();

create table public.investor_verification_events (
  id bigint generated always as identity primary key,
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  decision text not null check (decision in (
    'start_review', 'request_information', 'recommend_verify', 'recommend_reject', 'verify', 'reject', 'suspend'
  )),
  from_status text not null,
  to_status text not null,
  decided_by uuid references public.profiles(id) on delete set null,
  note text,
  created_at timestamptz not null default timezone('utc', now())
);
create index investor_verification_events_profile_idx on public.investor_verification_events (investor_profile_id, id);

create or replace function public.investor_verification_events_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Verification events are append-only.' using errcode = '42501'; end;
$$;
create trigger investor_verification_events_no_change before update or delete on public.investor_verification_events
  for each row execute function public.investor_verification_events_immutable();

-- Link enquiries to the profile created from them.
alter table public.investor_enquiries
  add column investor_profile_id uuid references public.investor_profiles(id) on delete set null;
grant select (investor_profile_id) on public.investor_enquiries to authenticated;

alter table public.investor_profiles enable row level security;
alter table public.investor_verification_events enable row level security;
revoke all on public.investor_profiles, public.investor_verification_events from anon, authenticated;
grant select on public.investor_profiles, public.investor_verification_events to authenticated;

-- Staff with read permission see all profiles. An investor sees only their own linked profile.
create policy investor_profiles_select on public.investor_profiles
  for select to authenticated
  using (user_id = auth.uid() or public.investment_has_permission('investor_profiles', 'read'));
create policy investor_verification_events_select on public.investor_verification_events
  for select to authenticated using (public.investment_has_permission('investor_profiles', 'read'));

-- ---------------------------------------------------------------- create from enquiry
create or replace function public.create_investor_profile_from_enquiry(p_enquiry_id uuid, p_correlation uuid default null)
returns table (profile_id uuid, already_existed boolean)
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_e public.investor_enquiries%rowtype; v_pid uuid;
begin
  if v_actor is null or not public.investment_has_permission('investor_profiles', 'create') then
    raise exception 'You do not have permission to create investor profiles.' using errcode = '42501';
  end if;
  select * into v_e from public.investor_enquiries where id = p_enquiry_id for update;
  if not found then raise exception 'Enquiry not found.' using errcode = 'P0002'; end if;
  if v_e.investor_profile_id is not null then
    return query select v_e.investor_profile_id, true; return;
  end if;
  select id into v_pid from public.investor_profiles where email = v_e.email;
  if v_pid is not null then
    update public.investor_enquiries set investor_profile_id = v_pid where id = p_enquiry_id;
    perform public.investment_audit_write(v_actor, 'enquiry.linked_to_profile', 'investor_enquiry', p_enquiry_id::text,
      null, jsonb_build_object('investor_profile_id', v_pid, 'existing', true), null, p_correlation);
    return query select v_pid, true; return;
  end if;
  insert into public.investor_profiles (source_enquiry_id, full_name, email, country, investor_category, created_by)
  values (p_enquiry_id, v_e.full_name, v_e.email, v_e.country, v_e.investor_category, v_actor)
  returning id into v_pid;
  update public.investor_enquiries set investor_profile_id = v_pid where id = p_enquiry_id;
  perform public.investment_audit_write(v_actor, 'investor_profile.created', 'investor_profile', v_pid::text,
    null, jsonb_build_object('source_enquiry_id', p_enquiry_id, 'verification_status', 'not_started'), null, p_correlation);
  return query select v_pid, false;
end;
$$;
revoke all on function public.create_investor_profile_from_enquiry(uuid, uuid) from public, anon;
grant execute on function public.create_investor_profile_from_enquiry(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------- eligibility
create or replace function public.set_investor_eligibility(
  p_profile_id uuid, p_status text, p_basis text default null, p_correlation uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_p public.investor_profiles%rowtype; v_basis text := nullif(btrim(coalesce(p_basis, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('investor_verification', 'review') then
    raise exception 'You do not have permission to assess eligibility.' using errcode = '42501';
  end if;
  if p_status not in ('unassessed', 'under_assessment', 'eligible', 'not_eligible') then
    raise exception 'Unknown eligibility status.' using errcode = '22023';
  end if;
  if p_status = 'eligible' and (v_basis is null or char_length(v_basis) < 3) then
    raise exception 'Record the basis on which the investor is considered eligible.' using errcode = '22023';
  end if;
  if v_basis is not null and char_length(v_basis) > 1000 then
    raise exception 'The basis is too long.' using errcode = '22023';
  end if;
  select * into v_p from public.investor_profiles where id = p_profile_id for update;
  if not found then raise exception 'Investor profile not found.' using errcode = 'P0002'; end if;
  if v_p.user_id = v_actor then
    raise exception 'You cannot act on your own investor profile.' using errcode = '42501';
  end if;
  if v_p.verification_status = 'verified' then
    raise exception 'Suspend verification before changing eligibility.' using errcode = '22023';
  end if;
  update public.investor_profiles set eligibility_status = p_status, eligibility_basis = v_basis where id = p_profile_id;
  perform public.investment_audit_write(v_actor, 'investor_profile.eligibility_set', 'investor_profile', p_profile_id::text,
    jsonb_build_object('eligibility_status', v_p.eligibility_status, 'eligibility_basis', v_p.eligibility_basis),
    jsonb_build_object('eligibility_status', p_status, 'eligibility_basis', v_basis), null, p_correlation);
end;
$$;
revoke all on function public.set_investor_eligibility(uuid, text, text, uuid) from public, anon;
grant execute on function public.set_investor_eligibility(uuid, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------- verification (maker-checker)
create or replace function public.record_investor_verification(
  p_profile_id uuid, p_decision text, p_note text default null, p_correlation uuid default null
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_p public.investor_profiles%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_to text;
  v_start bigint;
  v_rec record;
  v_rec_id bigint := null;
begin
  if v_actor is null then raise exception 'Authentication required.' using errcode = '42501'; end if;
  if p_decision not in ('start_review', 'request_information', 'recommend_verify', 'recommend_reject', 'verify', 'reject', 'suspend') then
    raise exception 'Unknown verification decision.' using errcode = '22023';
  end if;
  if p_decision in ('verify', 'reject', 'suspend') then
    if not public.investment_has_permission('investor_verification', 'approve') then
      raise exception 'Approving verification decisions needs the approve permission.' using errcode = '42501';
    end if;
  elsif not public.investment_has_permission('investor_verification', 'review') then
    raise exception 'You do not have permission to review investor verification.' using errcode = '42501';
  end if;
  if v_note is not null and char_length(v_note) > 2000 then
    raise exception 'The note is too long.' using errcode = '22023';
  end if;

  select * into v_p from public.investor_profiles where id = p_profile_id for update;
  if not found then raise exception 'Investor profile not found.' using errcode = 'P0002'; end if;
  if v_p.user_id = v_actor then
    raise exception 'You cannot act on your own investor profile.' using errcode = '42501';
  end if;
  if p_decision <> 'start_review' and (v_note is null or char_length(v_note) < 3) then
    raise exception 'A note is required for this decision.' using errcode = '22023';
  end if;

  if p_decision = 'start_review' then
    if v_p.verification_status not in ('not_started', 'info_requested', 'rejected', 'suspended') then
      raise exception 'Review cannot be started from "%".', v_p.verification_status using errcode = '22023';
    end if;
    v_to := 'in_review';
  elsif p_decision = 'request_information' then
    if v_p.verification_status <> 'in_review' then raise exception 'Only a profile in review can have information requested.' using errcode = '22023'; end if;
    v_to := 'info_requested';
  elsif p_decision in ('recommend_verify', 'recommend_reject') then
    if v_p.verification_status <> 'in_review' then raise exception 'Recommendations are made while a profile is in review.' using errcode = '22023'; end if;
    if p_decision = 'recommend_verify' and v_p.eligibility_status <> 'eligible' then
      raise exception 'Assess the investor as eligible before recommending verification.' using errcode = '22023';
    end if;
    v_to := 'in_review';
  elsif p_decision in ('verify', 'reject') then
    if v_p.verification_status <> 'in_review' then raise exception 'Only a profile in review can be verified or rejected.' using errcode = '22023'; end if;
    select coalesce(max(id), 0) into v_start from public.investor_verification_events
      where investor_profile_id = p_profile_id and decision = 'start_review';
    select * into v_rec from public.investor_verification_events
      where investor_profile_id = p_profile_id and id > v_start and decision in ('recommend_verify', 'recommend_reject')
      order by id desc limit 1;
    if not found or v_rec.decision <> (case p_decision when 'verify' then 'recommend_verify' else 'recommend_reject' end) then
      raise exception 'A matching recommendation from a reviewer is required first.' using errcode = '22023';
    end if;
    v_rec_id := v_rec.id;
    if v_rec.decided_by is not distinct from v_actor then
      raise exception 'The recommendation was made by you. A different person must make this decision.' using errcode = '42501';
    end if;
    if p_decision = 'verify' and v_p.eligibility_status <> 'eligible' then
      raise exception 'The investor must be assessed as eligible before verification.' using errcode = '22023';
    end if;
    v_to := case p_decision when 'verify' then 'verified' else 'rejected' end;
  else -- suspend
    if v_p.verification_status <> 'verified' then raise exception 'Only a verified profile can be suspended.' using errcode = '22023'; end if;
    v_to := 'suspended';
  end if;

  update public.investor_profiles
     set verification_status = v_to,
         verified_at = case when v_to = 'verified' then timezone('utc', now()) else null end,
         verified_by = case when v_to = 'verified' then v_actor else null end
   where id = p_profile_id;
  insert into public.investor_verification_events (investor_profile_id, decision, from_status, to_status, decided_by, note)
  values (p_profile_id, p_decision, v_p.verification_status, v_to, v_actor, v_note);
  perform public.investment_audit_write(v_actor, 'investor.verification.' || p_decision, 'investor_profile', p_profile_id::text,
    jsonb_build_object('verification_status', v_p.verification_status),
    jsonb_build_object('verification_status', v_to), v_rec_id::text, p_correlation);
  return v_to;
end;
$$;
revoke all on function public.record_investor_verification(uuid, text, text, uuid) from public, anon;
grant execute on function public.record_investor_verification(uuid, text, text, uuid) to authenticated;

-- ---------------------------------------------------------------- link / unlink login account
create or replace function public.link_investor_profile_user(p_profile_id uuid, p_user_id uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_p public.investor_profiles%rowtype; v_acct public.profiles%rowtype; v_aid uuid;
begin
  if v_actor is null or not public.investment_has_permission('investor_profiles', 'link') then
    raise exception 'You do not have permission to link investor accounts.' using errcode = '42501';
  end if;
  if p_user_id = v_actor then
    raise exception 'You cannot link your own account to an investor profile.' using errcode = '42501';
  end if;
  select * into v_p from public.investor_profiles where id = p_profile_id for update;
  if not found then raise exception 'Investor profile not found.' using errcode = 'P0002'; end if;
  if v_p.user_id is not null then raise exception 'This profile is already linked to an account.' using errcode = '22023'; end if;
  select * into v_acct from public.profiles where id = p_user_id;
  if not found then raise exception 'That account does not exist.' using errcode = 'P0002'; end if;
  if lower(v_acct.email) <> v_p.email then
    raise exception 'The account email does not match the investor profile email.' using errcode = '22023';
  end if;
  if exists (select 1 from public.investor_profiles where user_id = p_user_id) then
    raise exception 'That account is already linked to another investor profile.' using errcode = '23505';
  end if;
  update public.investor_profiles set user_id = p_user_id where id = p_profile_id;
  insert into public.investment_role_assignments (user_id, role, granted_by)
  values (p_user_id, 'investor', v_actor)
  on conflict (user_id, role, (coalesce(fund_id, '00000000-0000-0000-0000-000000000000'::uuid))) where revoked_at is null do nothing;
  perform public.investment_audit_write(v_actor, 'investor_profile.account_linked', 'investor_profile', p_profile_id::text,
    null, jsonb_build_object('user_id', p_user_id), null, p_correlation);
end;
$$;
revoke all on function public.link_investor_profile_user(uuid, uuid, uuid) from public, anon;
grant execute on function public.link_investor_profile_user(uuid, uuid, uuid) to authenticated;

create or replace function public.unlink_investor_profile_user(p_profile_id uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_p public.investor_profiles%rowtype; v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('investor_profiles', 'link') then
    raise exception 'You do not have permission to link investor accounts.' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  select * into v_p from public.investor_profiles where id = p_profile_id for update;
  if not found then raise exception 'Investor profile not found.' using errcode = 'P0002'; end if;
  if v_p.user_id is null then raise exception 'This profile is not linked to an account.' using errcode = '22023'; end if;
  update public.investor_profiles set user_id = null where id = p_profile_id;
  update public.investment_role_assignments
     set revoked_at = timezone('utc', now()), revoked_by = v_actor, revoke_reason = v_reason
   where user_id = v_p.user_id and role = 'investor' and revoked_at is null;
  perform public.investment_audit_write(v_actor, 'investor_profile.account_unlinked', 'investor_profile', p_profile_id::text,
    jsonb_build_object('user_id', v_p.user_id), jsonb_build_object('reason', v_reason), null, p_correlation);
end;
$$;
revoke all on function public.unlink_investor_profile_user(uuid, text, uuid) from public, anon;
grant execute on function public.unlink_investor_profile_user(uuid, text, uuid) to authenticated;
