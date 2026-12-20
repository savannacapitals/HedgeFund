-- ================================================================
-- 00031: Compliance workflows (INTERNAL)  (Phase 9)
--
--   A register of compliance tasks the firm must do and be able to evidence (periodic reviews, filings, policy
--   reviews, training, record-keeping). Each task has an owner, a due date, an evidence note and an independent
--   sign-off.
--
--   * Nothing is seeded and no legal or regulatory requirement is built in or implied: every title, reference and
--     due date is typed in by staff. The register helps the firm track its own duties; it is not legal advice and it
--     does not certify that anything is compliant.
--   * Workflow: open -> submitted (by the OWNER, with an evidence note) -> completed (signed off by a DIFFERENT person)
--     or returned to open with a reason. An open or submitted task can be waived by someone other than its owner,
--     with a reason. An open task can be cancelled with a reason. Closed tasks are immutable and are never deleted.
--   * A recurring task creates the next occurrence when it is completed or waived (same cadence from the previous
--     DUE date, so it does not drift; missed periods are not skipped silently).
--   * Every step is written to an append-only event log and to the investment audit log.
--   * Staff only. Investors and anon have no access.
-- ================================================================

insert into public.investment_permissions (role, resource, action) values
  ('investment_admin','compliance','read'), ('investment_admin','compliance','manage'), ('investment_admin','compliance','sign_off'),
  ('compliance_officer','compliance','read'), ('compliance_officer','compliance','manage'), ('compliance_officer','compliance','sign_off'),
  ('operations_officer','compliance','read'), ('operations_officer','compliance','manage'),
  ('auditor','compliance','read')
on conflict (role, resource, action) do nothing;

create table public.compliance_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  category text not null check (category in ('periodic_review', 'regulatory_filing', 'policy_review', 'training', 'record_keeping', 'other')),
  description text check (description is null or char_length(description) <= 2000),
  reference text check (reference is null or char_length(reference) <= 200),   -- where the duty comes from, as written by staff
  owner_id uuid not null references public.profiles(id),
  due_on date not null,
  recurrence text not null default 'none' check (recurrence in ('none', 'monthly', 'quarterly', 'annually')),
  status text not null default 'open' check (status in ('open', 'submitted', 'completed', 'waived', 'cancelled')),
  evidence_note text check (evidence_note is null or char_length(evidence_note) between 10 and 2000),
  submitted_by uuid references public.profiles(id),
  submitted_at timestamptz,
  closed_by uuid references public.profiles(id),
  closed_at timestamptz,
  closed_note text check (closed_note is null or char_length(closed_note) <= 2000),
  previous_item_id uuid references public.compliance_items(id),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint compliance_status_shape check (
    (status = 'open' and submitted_by is null and closed_by is null)
    or (status = 'submitted' and submitted_by is not null and submitted_at is not null and evidence_note is not null and closed_by is null)
    or (status = 'completed' and submitted_by is not null and evidence_note is not null and closed_by is not null and closed_at is not null)
    or (status = 'waived' and closed_by is not null and closed_at is not null and closed_note is not null and char_length(closed_note) >= 10)
    or (status = 'cancelled' and closed_by is not null and closed_at is not null and closed_note is not null)),
  constraint compliance_signoff_independent check (status <> 'completed' or closed_by <> submitted_by),
  constraint compliance_waiver_independent check (status <> 'waived' or closed_by <> owner_id)
);
create index compliance_items_due_idx on public.compliance_items (status, due_on);
create index compliance_items_owner_idx on public.compliance_items (owner_id, status);

create table public.compliance_item_events (
  id bigint generated always as identity primary key,
  item_id uuid not null references public.compliance_items(id),
  action text not null check (action in ('created', 'updated', 'submitted', 'returned', 'completed', 'waived', 'cancelled', 'recurrence_created')),
  actor_id uuid references public.profiles(id),
  note text check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default timezone('utc', now())
);
create index compliance_item_events_item_idx on public.compliance_item_events (item_id, id);

create or replace function public.compliance_items_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Compliance tasks are never deleted. Cancel instead.' using errcode = '22023'; end if;
  if old.status in ('completed', 'waived', 'cancelled') then raise exception 'A closed compliance task cannot be changed.' using errcode = '22023'; end if;
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;
create trigger compliance_items_guard before update or delete on public.compliance_items for each row execute function public.compliance_items_guard();

create or replace function public.compliance_events_append_only() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'The compliance event log is append-only.' using errcode = '22023'; end; $$;
create trigger compliance_events_immutable before update or delete on public.compliance_item_events for each row execute function public.compliance_events_append_only();

alter table public.compliance_items enable row level security;
alter table public.compliance_items force row level security;
alter table public.compliance_item_events enable row level security;
alter table public.compliance_item_events force row level security;
revoke all on public.compliance_items, public.compliance_item_events from anon, authenticated;
grant select on public.compliance_items, public.compliance_item_events to authenticated;
create policy compliance_items_staff_select on public.compliance_items for select to authenticated using (public.investment_has_permission('compliance', 'read'));
create policy compliance_events_staff_select on public.compliance_item_events for select to authenticated using (public.investment_has_permission('compliance', 'read'));

-- ---------------------------------------------------------------- internal helpers (not callable by clients)
create or replace function public.compliance_owner_ok(p_owner uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.investment_role_assignments a where a.user_id = p_owner and a.revoked_at is null and a.role <> 'investor');
$$;
revoke all on function public.compliance_owner_ok(uuid) from public, anon, authenticated;

create or replace function public.compliance_record(p_item uuid, p_action text, p_actor uuid, p_note text, p_prev text, p_new text, p_correlation uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.compliance_item_events (item_id, action, actor_id, note) values (p_item, p_action, p_actor, p_note);
  perform public.investment_audit_write(p_actor, 'compliance_item.' || p_action, 'compliance_item', p_item::text,
    case when p_prev is null then null else jsonb_build_object('status', p_prev) end,
    case when p_new is null then null else jsonb_build_object('status', p_new) end, null, p_correlation);
end;
$$;
revoke all on function public.compliance_record(uuid, text, uuid, text, text, text, uuid) from public, anon, authenticated;

create or replace function public.compliance_spawn_next(p_item public.compliance_items, p_actor uuid, p_correlation uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_next date; v_id uuid; v_owner uuid;
begin
  if p_item.recurrence = 'none' then return; end if;
  v_next := (p_item.due_on + case p_item.recurrence when 'monthly' then interval '1 month' when 'quarterly' then interval '3 months' else interval '1 year' end)::date;
  v_owner := case when public.compliance_owner_ok(p_item.owner_id) then p_item.owner_id else p_actor end;
  insert into public.compliance_items (title, category, description, reference, owner_id, due_on, recurrence, previous_item_id, created_by)
  values (p_item.title, p_item.category, p_item.description, p_item.reference, v_owner, v_next, p_item.recurrence, p_item.id, p_actor)
  returning id into v_id;
  perform public.compliance_record(v_id, 'recurrence_created', p_actor, 'Next occurrence of a recurring task.', null, 'open', p_correlation);
end;
$$;
revoke all on function public.compliance_spawn_next(public.compliance_items, uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- mutations
create or replace function public.create_compliance_item(p_title text, p_category text, p_description text, p_reference text, p_owner uuid,
  p_due_on date, p_recurrence text default 'none', p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_title text := btrim(coalesce(p_title, ''));
begin
  if v_actor is null or not public.investment_has_permission('compliance', 'manage') then raise exception 'You do not have permission to manage compliance tasks.' using errcode = '42501'; end if;
  if char_length(v_title) not between 3 and 160 then raise exception 'Enter a title of 3 to 160 characters.' using errcode = '22023'; end if;
  if p_category not in ('periodic_review', 'regulatory_filing', 'policy_review', 'training', 'record_keeping', 'other') then raise exception 'Choose a category.' using errcode = '22023'; end if;
  if coalesce(p_recurrence, 'none') not in ('none', 'monthly', 'quarterly', 'annually') then raise exception 'Choose a repeat option.' using errcode = '22023'; end if;
  if p_due_on is null or p_due_on < current_date - 730 or p_due_on > current_date + 1826 then raise exception 'The due date must be within the last 2 years and the next 5 years.' using errcode = '22023'; end if;
  if p_owner is null or not public.compliance_owner_ok(p_owner) then raise exception 'The owner must be a member of staff with an investment role.' using errcode = '22023'; end if;
  if char_length(coalesce(p_description, '')) > 2000 or char_length(coalesce(p_reference, '')) > 200 then raise exception 'Description (2000) or reference (200) is too long.' using errcode = '22023'; end if;
  insert into public.compliance_items (title, category, description, reference, owner_id, due_on, recurrence, created_by)
  values (v_title, p_category, nullif(btrim(coalesce(p_description, '')), ''), nullif(btrim(coalesce(p_reference, '')), ''), p_owner, p_due_on, coalesce(p_recurrence, 'none'), v_actor)
  returning id into v_id;
  perform public.compliance_record(v_id, 'created', v_actor, null, null, 'open', p_correlation);
  return v_id;
end;
$$;

create or replace function public.update_compliance_item(p_id uuid, p_title text, p_description text, p_reference text, p_owner uuid, p_due_on date, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.compliance_items%rowtype; v_title text := btrim(coalesce(p_title, ''));
begin
  if v_actor is null or not public.investment_has_permission('compliance', 'manage') then raise exception 'You do not have permission to manage compliance tasks.' using errcode = '42501'; end if;
  select * into v from public.compliance_items where id = p_id for update;
  if not found then raise exception 'Task not found.' using errcode = 'P0002'; end if;
  if v.status <> 'open' then raise exception 'Only open tasks can be edited. Return it first if it was submitted.' using errcode = '22023'; end if;
  if char_length(v_title) not between 3 and 160 then raise exception 'Enter a title of 3 to 160 characters.' using errcode = '22023'; end if;
  if p_due_on is null or p_due_on < current_date - 730 or p_due_on > current_date + 1826 then raise exception 'The due date must be within the last 2 years and the next 5 years.' using errcode = '22023'; end if;
  if p_owner is null or not public.compliance_owner_ok(p_owner) then raise exception 'The owner must be a member of staff with an investment role.' using errcode = '22023'; end if;
  if char_length(coalesce(p_description, '')) > 2000 or char_length(coalesce(p_reference, '')) > 200 then raise exception 'Description (2000) or reference (200) is too long.' using errcode = '22023'; end if;
  update public.compliance_items set title = v_title, description = nullif(btrim(coalesce(p_description, '')), ''), reference = nullif(btrim(coalesce(p_reference, '')), ''), owner_id = p_owner, due_on = p_due_on where id = p_id;
  perform public.compliance_record(p_id, 'updated', v_actor, null, 'open', 'open', p_correlation);
end;
$$;

create or replace function public.submit_compliance_item(p_id uuid, p_evidence_note text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.compliance_items%rowtype; v_note text := btrim(coalesce(p_evidence_note, ''));
begin
  if v_actor is null or not public.investment_has_permission('compliance', 'manage') then raise exception 'You do not have permission to manage compliance tasks.' using errcode = '42501'; end if;
  select * into v from public.compliance_items where id = p_id for update;
  if not found then raise exception 'Task not found.' using errcode = 'P0002'; end if;
  if v.status <> 'open' then raise exception 'Only open tasks can be submitted.' using errcode = '22023'; end if;
  if v.owner_id <> v_actor then raise exception 'Only the task owner can submit it. Reassign it first if the owner has changed.' using errcode = '42501'; end if;
  if char_length(v_note) not between 10 and 2000 then raise exception 'Describe the evidence (10 to 2000 characters): what was done and where the record is kept.' using errcode = '22023'; end if;
  update public.compliance_items set status = 'submitted', evidence_note = v_note, submitted_by = v_actor, submitted_at = timezone('utc', now()) where id = p_id;
  perform public.compliance_record(p_id, 'submitted', v_actor, v_note, 'open', 'submitted', p_correlation);
end;
$$;

create or replace function public.return_compliance_item(p_id uuid, p_note text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.compliance_items%rowtype; v_note text := btrim(coalesce(p_note, ''));
begin
  if v_actor is null or not public.investment_has_permission('compliance', 'sign_off') then raise exception 'You do not have permission to sign off compliance tasks.' using errcode = '42501'; end if;
  select * into v from public.compliance_items where id = p_id for update;
  if not found then raise exception 'Task not found.' using errcode = 'P0002'; end if;
  if v.status <> 'submitted' then raise exception 'Only submitted tasks can be returned.' using errcode = '22023'; end if;
  if v.submitted_by = v_actor then raise exception 'You submitted this task. A different person must review it.' using errcode = '42501'; end if;
  if char_length(v_note) not between 3 and 2000 then raise exception 'Say what needs to change (3 to 2000 characters).' using errcode = '22023'; end if;
  update public.compliance_items set status = 'open', submitted_by = null, submitted_at = null where id = p_id;   -- evidence_note stays for the next submission; the event log keeps the history
  perform public.compliance_record(p_id, 'returned', v_actor, v_note, 'submitted', 'open', p_correlation);
end;
$$;

create or replace function public.sign_off_compliance_item(p_id uuid, p_note text default null, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.compliance_items%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('compliance', 'sign_off') then raise exception 'You do not have permission to sign off compliance tasks.' using errcode = '42501'; end if;
  select * into v from public.compliance_items where id = p_id for update;
  if not found then raise exception 'Task not found.' using errcode = 'P0002'; end if;
  if v.status <> 'submitted' then raise exception 'Only submitted tasks can be signed off.' using errcode = '22023'; end if;
  if v.submitted_by = v_actor then raise exception 'You submitted this task. A different person must sign it off.' using errcode = '42501'; end if;
  if char_length(coalesce(v_note, '')) > 2000 then raise exception 'The note is too long.' using errcode = '22023'; end if;
  update public.compliance_items set status = 'completed', closed_by = v_actor, closed_at = timezone('utc', now()), closed_note = v_note where id = p_id returning * into v;
  perform public.compliance_record(p_id, 'completed', v_actor, v_note, 'submitted', 'completed', p_correlation);
  perform public.compliance_spawn_next(v, v_actor, p_correlation);
end;
$$;

create or replace function public.waive_compliance_item(p_id uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.compliance_items%rowtype; v_reason text := btrim(coalesce(p_reason, '')); v_prev text;
begin
  if v_actor is null or not public.investment_has_permission('compliance', 'sign_off') then raise exception 'You do not have permission to sign off compliance tasks.' using errcode = '42501'; end if;
  select * into v from public.compliance_items where id = p_id for update;
  if not found then raise exception 'Task not found.' using errcode = 'P0002'; end if;
  v_prev := v.status;
  if v.status not in ('open', 'submitted') then raise exception 'Only open or submitted tasks can be waived.' using errcode = '22023'; end if;
  if v.owner_id = v_actor then raise exception 'You own this task. A different person must waive it.' using errcode = '42501'; end if;
  if char_length(v_reason) not between 10 and 2000 then raise exception 'A waiver needs a reason of 10 to 2000 characters.' using errcode = '22023'; end if;
  update public.compliance_items set status = 'waived', closed_by = v_actor, closed_at = timezone('utc', now()), closed_note = v_reason where id = p_id returning * into v;
  perform public.compliance_record(p_id, 'waived', v_actor, v_reason, v_prev, 'waived', p_correlation);
  perform public.compliance_spawn_next(v, v_actor, p_correlation);
end;
$$;

create or replace function public.cancel_compliance_item(p_id uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.compliance_items%rowtype; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if v_actor is null or not public.investment_has_permission('compliance', 'manage') then raise exception 'You do not have permission to manage compliance tasks.' using errcode = '42501'; end if;
  select * into v from public.compliance_items where id = p_id for update;
  if not found then raise exception 'Task not found.' using errcode = 'P0002'; end if;
  if v.status <> 'open' then raise exception 'Only open tasks can be cancelled.' using errcode = '22023'; end if;
  if char_length(v_reason) not between 3 and 2000 then raise exception 'Give a reason (3 to 2000 characters).' using errcode = '22023'; end if;
  update public.compliance_items set status = 'cancelled', closed_by = v_actor, closed_at = timezone('utc', now()), closed_note = v_reason where id = p_id;
  perform public.compliance_record(p_id, 'cancelled', v_actor, v_reason, 'open', 'cancelled', p_correlation);
end;
$$;

do $$ declare f text; begin
  foreach f in array array[
    'create_compliance_item(text, text, text, text, uuid, date, text, uuid)',
    'update_compliance_item(uuid, text, text, text, uuid, date, uuid)',
    'submit_compliance_item(uuid, text, uuid)', 'return_compliance_item(uuid, text, uuid)',
    'sign_off_compliance_item(uuid, text, uuid)', 'waive_compliance_item(uuid, text, uuid)', 'cancel_compliance_item(uuid, text, uuid)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
