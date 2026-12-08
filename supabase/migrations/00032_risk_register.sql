-- ================================================================
-- 00032: Risk register (INTERNAL)  (Phase 10)
--
--   A register of the risks the firm has identified, each with an owner, a likelihood x impact rating, a mitigation
--   plan, a review date and an independent decision to accept or close it.
--
--   * Nothing is seeded. No limit, threshold, rating policy or regulatory requirement is built in: ratings are 1-5
--     judgements typed in by staff, and the score is only likelihood x impact. This is a register of judgements, not a
--     risk model: it computes no VaR, exposure or limit breach, and it is not legal or investment advice.
--   * Workflow: identified -> mitigating (the owner records the plan) -> accepted or closed by a DIFFERENT person than the
--     owner (reason required). Re-rating a risk keeps a full history; re-rating an ACCEPTED risk cancels the acceptance
--     (it was given for the old rating) and the risk returns to 'identified'. Closed risks are immutable; nothing is deleted.
--   * Every step is written to an append-only event log (with the rating at that time) and to the investment audit log.
--   * Staff only. Investors and anon have no access.
-- ================================================================

insert into public.investment_permissions (role, resource, action) values
  ('investment_admin','risk','read'), ('investment_admin','risk','manage'), ('investment_admin','risk','approve'),
  ('compliance_officer','risk','read'), ('compliance_officer','risk','manage'), ('compliance_officer','risk','approve'),
  ('portfolio_manager','risk','read'), ('portfolio_manager','risk','manage'),
  ('operations_officer','risk','read'), ('operations_officer','risk','manage'),
  ('investment_analyst','risk','read'), ('fund_accountant','risk','read'), ('auditor','risk','read');

create table public.risk_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 160),
  category text not null check (category in ('market', 'credit', 'liquidity', 'operational', 'compliance', 'counterparty', 'technology', 'reputational', 'other')),
  description text check (description is null or char_length(description) <= 2000),
  owner_id uuid not null references public.profiles(id),
  likelihood smallint not null check (likelihood between 1 and 5),
  impact smallint not null check (impact between 1 and 5),
  score smallint generated always as (likelihood * impact) stored,
  mitigation text check (mitigation is null or char_length(mitigation) between 10 and 2000),
  next_review_on date not null,
  status text not null default 'identified' check (status in ('identified', 'mitigating', 'accepted', 'closed')),
  decided_by uuid references public.profiles(id),
  decided_at timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) between 10 and 2000),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint risk_status_shape check (
    (status in ('identified', 'mitigating') and decided_by is null and decided_at is null)
    or (status in ('accepted', 'closed') and decided_by is not null and decided_at is not null and decision_note is not null)),
  constraint risk_mitigating_has_plan check (status <> 'mitigating' or mitigation is not null),
  constraint risk_decision_independent check (decided_by is null or decided_by <> owner_id)
);
create index risk_items_status_idx on public.risk_items (status, next_review_on);

create table public.risk_events (
  id bigint generated always as identity primary key,
  risk_id uuid not null references public.risk_items(id),
  action text not null check (action in ('created', 'updated', 'reassessed', 'treatment_recorded', 'accepted', 'closed', 'acceptance_withdrawn')),
  actor_id uuid references public.profiles(id),
  note text check (note is null or char_length(note) <= 2000),
  likelihood smallint,
  impact smallint,
  created_at timestamptz not null default timezone('utc', now())
);
create index risk_events_risk_idx on public.risk_events (risk_id, id);

create or replace function public.risk_items_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then raise exception 'Risks are never deleted. Close instead.' using errcode = '22023'; end if;
  if old.status = 'closed' then raise exception 'A closed risk cannot be changed.' using errcode = '22023'; end if;
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;
create trigger risk_items_guard before update or delete on public.risk_items for each row execute function public.risk_items_guard();

create or replace function public.risk_events_append_only() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'The risk event log is append-only.' using errcode = '22023'; end; $$;
create trigger risk_events_immutable before update or delete on public.risk_events for each row execute function public.risk_events_append_only();

alter table public.risk_items enable row level security;
alter table public.risk_items force row level security;
alter table public.risk_events enable row level security;
alter table public.risk_events force row level security;
revoke all on public.risk_items, public.risk_events from anon, authenticated;
grant select on public.risk_items, public.risk_events to authenticated;
create policy risk_items_staff_select on public.risk_items for select to authenticated using (public.investment_has_permission('risk', 'read'));
create policy risk_events_staff_select on public.risk_events for select to authenticated using (public.investment_has_permission('risk', 'read'));

-- ---------------------------------------------------------------- internal helpers (not callable by clients)
create or replace function public.risk_owner_ok(p_owner uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.investment_role_assignments a where a.user_id = p_owner and a.revoked_at is null and a.role <> 'investor');
$$;
revoke all on function public.risk_owner_ok(uuid) from public, anon, authenticated;

create or replace function public.risk_record(p_risk uuid, p_action text, p_actor uuid, p_note text, p_l smallint, p_i smallint, p_prev text, p_new text, p_correlation uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.risk_events (risk_id, action, actor_id, note, likelihood, impact) values (p_risk, p_action, p_actor, p_note, p_l, p_i);
  perform public.investment_audit_write(p_actor, 'risk.' || p_action, 'risk_item', p_risk::text,
    case when p_prev is null then null else jsonb_build_object('status', p_prev) end,
    jsonb_build_object('status', p_new, 'likelihood', p_l, 'impact', p_i), null, p_correlation);
end;
$$;
revoke all on function public.risk_record(uuid, text, uuid, text, smallint, smallint, text, text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- mutations
create or replace function public.create_risk(p_title text, p_category text, p_description text, p_owner uuid, p_likelihood int, p_impact int,
  p_next_review date, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_title text := btrim(coalesce(p_title, ''));
begin
  if v_actor is null or not public.investment_has_permission('risk', 'manage') then raise exception 'You do not have permission to manage risks.' using errcode = '42501'; end if;
  if char_length(v_title) not between 3 and 160 then raise exception 'Enter a title of 3 to 160 characters.' using errcode = '22023'; end if;
  if p_category not in ('market', 'credit', 'liquidity', 'operational', 'compliance', 'counterparty', 'technology', 'reputational', 'other') then raise exception 'Choose a category.' using errcode = '22023'; end if;
  if p_likelihood is null or p_likelihood not between 1 and 5 or p_impact is null or p_impact not between 1 and 5 then raise exception 'Likelihood and impact are each rated 1 to 5.' using errcode = '22023'; end if;
  if p_next_review is null or p_next_review < current_date - 30 or p_next_review > current_date + 1095 then raise exception 'The next review must be within the last 30 days and the next 3 years.' using errcode = '22023'; end if;
  if p_owner is null or not public.risk_owner_ok(p_owner) then raise exception 'The owner must be a member of staff with an investment role.' using errcode = '22023'; end if;
  if char_length(coalesce(p_description, '')) > 2000 then raise exception 'The description is too long (2000 characters).' using errcode = '22023'; end if;
  insert into public.risk_items (title, category, description, owner_id, likelihood, impact, next_review_on, created_by)
  values (v_title, p_category, nullif(btrim(coalesce(p_description, '')), ''), p_owner, p_likelihood, p_impact, p_next_review, v_actor) returning id into v_id;
  perform public.risk_record(v_id, 'created', v_actor, null, p_likelihood::smallint, p_impact::smallint, null, 'identified', p_correlation);
  return v_id;
end;
$$;

create or replace function public.update_risk(p_id uuid, p_title text, p_description text, p_owner uuid, p_next_review date, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.risk_items%rowtype; v_title text := btrim(coalesce(p_title, ''));
begin
  if v_actor is null or not public.investment_has_permission('risk', 'manage') then raise exception 'You do not have permission to manage risks.' using errcode = '42501'; end if;
  select * into v from public.risk_items where id = p_id for update;
  if not found then raise exception 'Risk not found.' using errcode = 'P0002'; end if;
  if v.status = 'closed' then raise exception 'A closed risk cannot be changed.' using errcode = '22023'; end if;
  if char_length(v_title) not between 3 and 160 then raise exception 'Enter a title of 3 to 160 characters.' using errcode = '22023'; end if;
  if p_next_review is null or p_next_review < current_date - 30 or p_next_review > current_date + 1095 then raise exception 'The next review must be within the last 30 days and the next 3 years.' using errcode = '22023'; end if;
  if p_owner is null or not public.risk_owner_ok(p_owner) then raise exception 'The owner must be a member of staff with an investment role.' using errcode = '22023'; end if;
  if v.status = 'accepted' and p_owner <> v.owner_id then raise exception 'An accepted risk cannot change owner. Re-rate it first, which withdraws the acceptance.' using errcode = '22023'; end if;
  if char_length(coalesce(p_description, '')) > 2000 then raise exception 'The description is too long (2000 characters).' using errcode = '22023'; end if;
  update public.risk_items set title = v_title, description = nullif(btrim(coalesce(p_description, '')), ''), owner_id = p_owner, next_review_on = p_next_review where id = p_id;
  perform public.risk_record(p_id, 'updated', v_actor, null, v.likelihood, v.impact, v.status, v.status, p_correlation);
end;
$$;

create or replace function public.reassess_risk(p_id uuid, p_likelihood int, p_impact int, p_note text, p_next_review date, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.risk_items%rowtype; v_note text := btrim(coalesce(p_note, '')); v_new text;
begin
  if v_actor is null or not public.investment_has_permission('risk', 'manage') then raise exception 'You do not have permission to manage risks.' using errcode = '42501'; end if;
  select * into v from public.risk_items where id = p_id for update;
  if not found then raise exception 'Risk not found.' using errcode = 'P0002'; end if;
  if v.status = 'closed' then raise exception 'A closed risk cannot be changed.' using errcode = '22023'; end if;
  if p_likelihood is null or p_likelihood not between 1 and 5 or p_impact is null or p_impact not between 1 and 5 then raise exception 'Likelihood and impact are each rated 1 to 5.' using errcode = '22023'; end if;
  if char_length(v_note) not between 10 and 2000 then raise exception 'Explain the assessment (10 to 2000 characters).' using errcode = '22023'; end if;
  if p_next_review is null or p_next_review < current_date - 30 or p_next_review > current_date + 1095 then raise exception 'The next review must be within the last 30 days and the next 3 years.' using errcode = '22023'; end if;
  v_new := case when v.status = 'accepted' then 'identified' else v.status end;
  update public.risk_items set likelihood = p_likelihood, impact = p_impact, next_review_on = p_next_review, status = v_new,
         decided_by = case when v.status = 'accepted' then null else decided_by end,
         decided_at = case when v.status = 'accepted' then null else decided_at end,
         decision_note = case when v.status = 'accepted' then null else decision_note end
   where id = p_id;
  perform public.risk_record(p_id, 'reassessed', v_actor, v_note, p_likelihood::smallint, p_impact::smallint, v.status, v_new, p_correlation);
  if v.status = 'accepted' then
    perform public.risk_record(p_id, 'acceptance_withdrawn', v_actor, 'The risk was re-rated, so the earlier acceptance no longer applies.', p_likelihood::smallint, p_impact::smallint, 'accepted', 'identified', p_correlation);
  end if;
end;
$$;

create or replace function public.record_risk_treatment(p_id uuid, p_mitigation text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.risk_items%rowtype; v_m text := btrim(coalesce(p_mitigation, ''));
begin
  if v_actor is null or not public.investment_has_permission('risk', 'manage') then raise exception 'You do not have permission to manage risks.' using errcode = '42501'; end if;
  select * into v from public.risk_items where id = p_id for update;
  if not found then raise exception 'Risk not found.' using errcode = 'P0002'; end if;
  if v.status not in ('identified', 'mitigating') then raise exception 'Treatment can be recorded while a risk is identified or being mitigated.' using errcode = '22023'; end if;
  if v.owner_id <> v_actor then raise exception 'Only the risk owner can record the mitigation plan. Reassign the risk first if the owner has changed.' using errcode = '42501'; end if;
  if char_length(v_m) not between 10 and 2000 then raise exception 'Describe the mitigation (10 to 2000 characters).' using errcode = '22023'; end if;
  update public.risk_items set mitigation = v_m, status = 'mitigating' where id = p_id;
  perform public.risk_record(p_id, 'treatment_recorded', v_actor, v_m, v.likelihood, v.impact, v.status, 'mitigating', p_correlation);
end;
$$;

create or replace function public.accept_risk(p_id uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.risk_items%rowtype; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if v_actor is null or not public.investment_has_permission('risk', 'approve') then raise exception 'You do not have permission to accept or close risks.' using errcode = '42501'; end if;
  select * into v from public.risk_items where id = p_id for update;
  if not found then raise exception 'Risk not found.' using errcode = 'P0002'; end if;
  if v.status not in ('identified', 'mitigating') then raise exception 'Only identified or mitigating risks can be accepted.' using errcode = '22023'; end if;
  if v.owner_id = v_actor then raise exception 'You own this risk. A different person must accept it.' using errcode = '42501'; end if;
  if char_length(v_reason) not between 10 and 2000 then raise exception 'Give the reason for accepting the risk (10 to 2000 characters).' using errcode = '22023'; end if;
  update public.risk_items set status = 'accepted', decided_by = v_actor, decided_at = timezone('utc', now()), decision_note = v_reason where id = p_id;
  perform public.risk_record(p_id, 'accepted', v_actor, v_reason, v.likelihood, v.impact, v.status, 'accepted', p_correlation);
end;
$$;

create or replace function public.close_risk(p_id uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.risk_items%rowtype; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if v_actor is null or not public.investment_has_permission('risk', 'approve') then raise exception 'You do not have permission to accept or close risks.' using errcode = '42501'; end if;
  select * into v from public.risk_items where id = p_id for update;
  if not found then raise exception 'Risk not found.' using errcode = 'P0002'; end if;
  if v.status = 'closed' then raise exception 'This risk is already closed.' using errcode = '22023'; end if;
  if v.owner_id = v_actor then raise exception 'You own this risk. A different person must close it.' using errcode = '42501'; end if;
  if char_length(v_reason) not between 10 and 2000 then raise exception 'Give the reason for closing the risk (10 to 2000 characters).' using errcode = '22023'; end if;
  update public.risk_items set status = 'closed', decided_by = v_actor, decided_at = timezone('utc', now()), decision_note = v_reason where id = p_id;
  perform public.risk_record(p_id, 'closed', v_actor, v_reason, v.likelihood, v.impact, v.status, 'closed', p_correlation);
end;
$$;

do $$ declare f text; begin
  foreach f in array array[
    'create_risk(text, text, text, uuid, int, int, date, uuid)', 'update_risk(uuid, text, text, uuid, date, uuid)',
    'reassess_risk(uuid, int, int, text, date, uuid)', 'record_risk_treatment(uuid, text, uuid)',
    'accept_risk(uuid, text, uuid)', 'close_risk(uuid, text, uuid)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
