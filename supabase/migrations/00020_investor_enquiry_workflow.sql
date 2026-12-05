-- ================================================================
-- 00020: Investor enquiry workflow  (Phase 2)
--
--   * Staff may READ enquiries (policy on investment_has_permission('enquiries','read')).
--     The ip_hash column is deliberately excluded from the staff grant.
--   * Staff may NOT write rows directly. Status changes and notes go through SECURITY DEFINER
--     functions that check permission, validate the transition, and write the audit record in the
--     same transaction.
--   * The status graph below is the authority. The TypeScript copy in the app only decides which
--     buttons to show.
--   * Notes are append-only.
--
-- NOTE on FORCE ROW LEVEL SECURITY: 00018 set it on investor_enquiries. It only affects the table
-- OWNER, which is not a client role, and it would stop the owner-run SECURITY DEFINER functions
-- below from working on hosts where the owner does not bypass RLS. It is switched off here. The
-- anon and authenticated roles are unaffected: RLS stays enabled, they still have no write path.
-- ================================================================

alter table public.investor_enquiries no force row level security;

alter table public.investor_enquiries
  add column status_changed_at timestamptz,
  add column status_changed_by uuid references public.profiles(id) on delete set null;

-- Staff read access, minus ip_hash.
grant select (
  id, full_name, email, country, investor_category, investment_interests, indicative_capacity,
  message, status, source, consent_acknowledged_at, created_at, updated_at, status_changed_at, status_changed_by
) on public.investor_enquiries to authenticated;

create policy investor_enquiries_staff_select on public.investor_enquiries
  for select to authenticated using (public.investment_has_permission('enquiries', 'read'));

create table public.investor_enquiry_notes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.investor_enquiries(id) on delete restrict,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now())
);
create index investor_enquiry_notes_enquiry_idx on public.investor_enquiry_notes (enquiry_id, created_at);

create or replace function public.investor_enquiry_notes_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Enquiry notes are append-only.' using errcode = '42501';
end;
$$;
create trigger investor_enquiry_notes_no_change before update or delete on public.investor_enquiry_notes
  for each row execute function public.investor_enquiry_notes_immutable();

alter table public.investor_enquiry_notes enable row level security;
revoke all on public.investor_enquiry_notes from anon, authenticated;
grant select on public.investor_enquiry_notes to authenticated;
create policy investor_enquiry_notes_staff_select on public.investor_enquiry_notes
  for select to authenticated using (public.investment_has_permission('enquiries', 'read'));

-- The workflow graph. 'closed' is terminal. 'not_proceeding' may be reconsidered.
create or replace function public.investor_enquiry_transition_allowed(p_from text, p_to text)
returns boolean language sql immutable set search_path = '' as $$
  select case p_from
    when 'received'               then p_to in ('under_review', 'not_proceeding', 'closed')
    when 'under_review'           then p_to in ('qualified', 'not_proceeding', 'closed')
    when 'qualified'              then p_to in ('consultation_requested', 'not_proceeding', 'closed')
    when 'consultation_requested' then p_to in ('due_diligence', 'not_proceeding', 'closed')
    when 'due_diligence'          then p_to in ('not_proceeding', 'closed')
    when 'not_proceeding'         then p_to in ('under_review', 'closed')
    else false
  end;
$$;
revoke all on function public.investor_enquiry_transition_allowed(text, text) from public, anon;
grant execute on function public.investor_enquiry_transition_allowed(text, text) to authenticated;

create or replace function public.update_investor_enquiry_status(
  p_enquiry_id uuid, p_new_status text, p_note text default null, p_correlation uuid default null
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_old text;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('enquiries', 'update') then
    raise exception 'You do not have permission to update enquiries.' using errcode = '42501';
  end if;
  select status into v_old from public.investor_enquiries where id = p_enquiry_id for update;
  if not found then raise exception 'Enquiry not found.' using errcode = 'P0002'; end if;
  if not public.investor_enquiry_transition_allowed(v_old, p_new_status) then
    raise exception 'An enquiry cannot move from "%" to "%".', v_old, p_new_status using errcode = '22023';
  end if;
  if p_new_status = 'not_proceeding' and (v_note is null or char_length(v_note) < 3) then
    raise exception 'A note explaining why is required.' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 2000 then
    raise exception 'The note is too long.' using errcode = '22023';
  end if;

  update public.investor_enquiries
     set status = p_new_status, status_changed_at = timezone('utc', now()), status_changed_by = v_actor
   where id = p_enquiry_id;
  if v_note is not null then
    insert into public.investor_enquiry_notes (enquiry_id, author_id, body) values (p_enquiry_id, v_actor, v_note);
  end if;
  perform public.investment_audit_write(v_actor, 'enquiry.status_changed', 'investor_enquiry', p_enquiry_id::text,
    jsonb_build_object('status', v_old), jsonb_build_object('status', p_new_status, 'note_added', v_note is not null),
    null, p_correlation);
  return p_new_status;
end;
$$;
revoke all on function public.update_investor_enquiry_status(uuid, text, text, uuid) from public, anon;
grant execute on function public.update_investor_enquiry_status(uuid, text, text, uuid) to authenticated;

create or replace function public.add_investor_enquiry_note(
  p_enquiry_id uuid, p_body text, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_body text := nullif(btrim(coalesce(p_body, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('enquiries', 'update') then
    raise exception 'You do not have permission to update enquiries.' using errcode = '42501';
  end if;
  if v_body is null or char_length(v_body) > 2000 then
    raise exception 'A note of 1 to 2000 characters is required.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.investor_enquiries where id = p_enquiry_id) then
    raise exception 'Enquiry not found.' using errcode = 'P0002';
  end if;
  insert into public.investor_enquiry_notes (enquiry_id, author_id, body) values (p_enquiry_id, v_actor, v_body) returning id into v_id;
  perform public.investment_audit_write(v_actor, 'enquiry.note_added', 'investor_enquiry', p_enquiry_id::text, null,
    jsonb_build_object('note_id', v_id), null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.add_investor_enquiry_note(uuid, text, uuid) from public, anon;
grant execute on function public.add_investor_enquiry_note(uuid, text, uuid) to authenticated;
