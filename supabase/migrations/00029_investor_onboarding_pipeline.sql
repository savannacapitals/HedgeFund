-- ================================================================
-- Phase 7: investor onboarding pipeline (follow-up tracking and portal invitations).
--
--   * Adds follow-up fields to investor_enquiries: an owner, the last contact, and the next follow-up date.
--     They are written ONLY through SECURITY DEFINER functions (permission enquiries:update). Contacts are logged as
--     immutable enquiry notes.
--   * Adds investor_invitations: a staff-only log of portal invitations. The invitation EMAIL is sent by the application
--     through Supabase Auth; the database authorises it first and records/links the account afterwards.
--   * Nothing here verifies an investor, grants access to financial data, or weakens a rule: linking still goes through
--     link_investor_profile_user (email must match, no self-linking), and the portal still shows data only to a
--     VERIFIED profile with OPERATIONAL records. No new permission resource is needed.
-- ================================================================

alter table public.investor_enquiries
  add column owner_id uuid references public.profiles(id) on delete set null,
  add column last_contacted_at timestamptz,
  add column next_follow_up_on date;
create index investor_enquiries_follow_up_idx on public.investor_enquiries (next_follow_up_on) where next_follow_up_on is not null;
grant select (owner_id, last_contacted_at, next_follow_up_on) on public.investor_enquiries to authenticated;

-- ---------------------------------------------------------------- follow-up
create or replace function public.set_enquiry_follow_up(p_enquiry_id uuid, p_owner uuid, p_next_follow_up date, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investor_enquiries%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('enquiries', 'update') then
    raise exception 'You do not have permission to update enquiries.' using errcode = '42501';
  end if;
  select * into v from public.investor_enquiries where id = p_enquiry_id for update;
  if not found then raise exception 'Enquiry not found.' using errcode = 'P0002'; end if;
  if p_owner is not null and not exists (
       select 1 from public.investment_role_assignments a where a.user_id = p_owner and a.revoked_at is null and a.role <> 'investor') then
    raise exception 'The owner must be a member of staff with an investment role.' using errcode = '22023';
  end if;
  if p_next_follow_up is not null then
    if v.status in ('closed', 'not_proceeding') then raise exception 'A closed or not-proceeding enquiry needs no follow-up date.' using errcode = '22023'; end if;
    if p_next_follow_up < current_date or p_next_follow_up > current_date + 366 then raise exception 'The follow-up date must be between today and one year ahead.' using errcode = '22023'; end if;
  end if;
  update public.investor_enquiries set owner_id = p_owner, next_follow_up_on = p_next_follow_up where id = p_enquiry_id;
  perform public.investment_audit_write(v_actor, 'enquiry.follow_up_set', 'investor_enquiry', p_enquiry_id::text,
    jsonb_build_object('owner_id', v.owner_id, 'next_follow_up_on', v.next_follow_up_on),
    jsonb_build_object('owner_id', p_owner, 'next_follow_up_on', p_next_follow_up), null, p_correlation);
end;
$$;

create or replace function public.log_enquiry_contact(p_enquiry_id uuid, p_channel text, p_summary text, p_next_follow_up date default null, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investor_enquiries%rowtype; v_s text := btrim(coalesce(p_summary, '')); v_note uuid;
begin
  if v_actor is null or not public.investment_has_permission('enquiries', 'update') then
    raise exception 'You do not have permission to update enquiries.' using errcode = '42501';
  end if;
  if p_channel is null or p_channel not in ('phone', 'email', 'whatsapp', 'meeting', 'other') then raise exception 'Choose how you were in touch.' using errcode = '22023'; end if;
  if char_length(v_s) < 3 or char_length(v_s) > 1500 then raise exception 'A summary of 3 to 1500 characters is required.' using errcode = '22023'; end if;
  select * into v from public.investor_enquiries where id = p_enquiry_id for update;
  if not found then raise exception 'Enquiry not found.' using errcode = 'P0002'; end if;
  if p_next_follow_up is not null then
    if v.status in ('closed', 'not_proceeding') then raise exception 'A closed or not-proceeding enquiry needs no follow-up date.' using errcode = '22023'; end if;
    if p_next_follow_up < current_date or p_next_follow_up > current_date + 366 then raise exception 'The follow-up date must be between today and one year ahead.' using errcode = '22023'; end if;
  end if;
  insert into public.investor_enquiry_notes (enquiry_id, author_id, body) values (p_enquiry_id, v_actor, 'Contact (' || p_channel || '): ' || v_s) returning id into v_note;
  update public.investor_enquiries set last_contacted_at = timezone('utc', now()), next_follow_up_on = p_next_follow_up where id = p_enquiry_id;
  perform public.investment_audit_write(v_actor, 'enquiry.contact_logged', 'investor_enquiry', p_enquiry_id::text,
    jsonb_build_object('next_follow_up_on', v.next_follow_up_on), jsonb_build_object('channel', p_channel, 'note_id', v_note, 'next_follow_up_on', p_next_follow_up), null, p_correlation);
  return v_note;
end;
$$;

-- ---------------------------------------------------------------- invitations
create table public.investor_invitations (
  id uuid primary key default gen_random_uuid(),
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  email text not null,
  outcome text not null check (outcome in ('sent', 'account_exists_linked', 'failed')),
  detail text check (detail is null or char_length(detail) <= 300),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);
create index investor_invitations_profile_idx on public.investor_invitations (investor_profile_id, created_at desc);
alter table public.investor_invitations enable row level security;
alter table public.investor_invitations force row level security;
revoke all on public.investor_invitations from anon, authenticated;
grant select on public.investor_invitations to authenticated;
create policy investor_invitations_staff_select on public.investor_invitations for select to authenticated
  using (public.investment_has_permission('investor_profiles', 'read'));

create or replace function public.investor_invitations_immutable() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'The invitation log is append-only.' using errcode = '22023'; end; $$;
create trigger investor_invitations_no_change before update or delete on public.investor_invitations for each row execute function public.investor_invitations_immutable();

-- Step 1 (before the email is sent): may this person invite this investor, and to which address?
create or replace function public.authorize_investor_invitation(p_profile_id uuid, p_correlation uuid default null)
returns table (invite_email text, invite_name text)
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investor_profiles%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('investor_profiles', 'link') then
    raise exception 'You do not have permission to invite investors.' using errcode = '42501';
  end if;
  select * into v from public.investor_profiles where id = p_profile_id;
  if not found then raise exception 'Investor profile not found.' using errcode = 'P0002'; end if;
  if v.user_id is not null then raise exception 'This investor already has a linked login.' using errcode = '22023'; end if;
  if v.verification_status in ('rejected', 'suspended') then raise exception 'A rejected or suspended profile cannot be invited.' using errcode = '22023'; end if;
  if exists (select 1 from public.investor_invitations i where i.investor_profile_id = p_profile_id and i.outcome = 'sent' and i.created_at > timezone('utc', now()) - interval '10 minutes') then
    raise exception 'An invitation was sent a moment ago. Wait a few minutes before sending another.' using errcode = '22023';
  end if;
  return query select v.email, v.full_name;
end;
$$;

-- Step 2 (after the email attempt): record it and, when an account exists, link it through the normal linking rules.
create or replace function public.complete_investor_invitation(p_profile_id uuid, p_outcome text, p_user_id uuid default null, p_detail text default null, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investor_profiles%rowtype; v_out text;
begin
  if v_actor is null or not public.investment_has_permission('investor_profiles', 'link') then
    raise exception 'You do not have permission to invite investors.' using errcode = '42501';
  end if;
  if p_outcome is null or p_outcome not in ('sent', 'account_exists', 'failed') then raise exception 'Unknown invitation outcome.' using errcode = '22023'; end if;
  select * into v from public.investor_profiles where id = p_profile_id for update;
  if not found then raise exception 'Investor profile not found.' using errcode = 'P0002'; end if;
  if p_outcome <> 'failed' then
    if p_user_id is null then raise exception 'The account id is required.' using errcode = '22023'; end if;
    perform public.link_investor_profile_user(p_profile_id, p_user_id, p_correlation);   -- email match, no self-link, one profile per account
  end if;
  v_out := case p_outcome when 'account_exists' then 'account_exists_linked' else p_outcome end;
  insert into public.investor_invitations (investor_profile_id, email, outcome, detail, invited_by)
  values (p_profile_id, v.email, v_out, left(nullif(btrim(coalesce(p_detail, '')), ''), 300), v_actor);
  perform public.investment_audit_write(v_actor, 'investor_profile.invitation_' || v_out, 'investor_profile', p_profile_id::text, null,
    jsonb_build_object('email', v.email, 'outcome', v_out), null, p_correlation);
end;
$$;

revoke all on function public.set_enquiry_follow_up(uuid, uuid, date, uuid) from public, anon;
revoke all on function public.log_enquiry_contact(uuid, text, text, date, uuid) from public, anon;
revoke all on function public.authorize_investor_invitation(uuid, uuid) from public, anon;
revoke all on function public.complete_investor_invitation(uuid, text, uuid, text, uuid) from public, anon;
grant execute on function public.set_enquiry_follow_up(uuid, uuid, date, uuid) to authenticated;
grant execute on function public.log_enquiry_contact(uuid, text, text, date, uuid) to authenticated;
grant execute on function public.authorize_investor_invitation(uuid, uuid) to authenticated;
grant execute on function public.complete_investor_invitation(uuid, text, uuid, text, uuid) to authenticated;
