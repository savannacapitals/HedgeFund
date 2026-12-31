-- ================================================================
-- 00049: Investor messages (a private two-way thread between an investor and an office)
--
-- RULES
--   * An investor opens a thread with one of three offices: Investor relations, Accounts, or Compliance.
--     Staff see and answer only the offices their role covers (permission resources messages_<office>).
--   * Messages are plain text, 1 to 2,000 characters, and are append-only: nobody can edit or delete one.
--   * An investor sees only their own threads. This works for any linked investor profile, verified or not,
--     so someone waiting for verification can still ask Compliance a question.
--   * Nothing here carries money, units or documents. Audit rows hold ids and statuses, never message text.
--   * Limits per investor per 24 hours: 5 new threads and 40 messages.
--   * Phone alerts never carry message text. The investor's phone token is stored in investor_devices;
--     the website (service role) reads it to send a generic "you have a reply" notification.
-- Safe to run more than once.
-- ================================================================

-- ---------------------------------------------------------------- permissions
insert into public.investment_permissions (role, resource, action) values
  ('investment_admin', 'messages_investor_relations', 'read'), ('investment_admin', 'messages_investor_relations', 'reply'),
  ('investment_admin', 'messages_accounts', 'read'),           ('investment_admin', 'messages_accounts', 'reply'),
  ('investment_admin', 'messages_compliance', 'read'),         ('investment_admin', 'messages_compliance', 'reply'),
  ('fund_accountant', 'messages_accounts', 'read'),            ('fund_accountant', 'messages_accounts', 'reply'),
  ('compliance_officer', 'messages_compliance', 'read'),       ('compliance_officer', 'messages_compliance', 'reply')
on conflict do nothing;

-- ---------------------------------------------------------------- helpers
-- Every investor profile linked to the signed-in user, verified or not.
create or replace function public.investment_my_profile_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select id from public.investor_profiles where user_id = auth.uid();
$$;
revoke all on function public.investment_my_profile_ids() from public, anon;
grant execute on function public.investment_my_profile_ids() to authenticated;

create or replace function public.message_office_read(p_office text)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.investment_has_permission('messages_' || p_office, 'read');
$$;
revoke all on function public.message_office_read(text) from public, anon;
grant execute on function public.message_office_read(text) to authenticated;

-- ---------------------------------------------------------------- tables
create table if not exists public.message_threads (
  id uuid primary key default gen_random_uuid(),
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  office text not null check (office in ('investor_relations', 'accounts', 'compliance')),
  subject text not null check (char_length(btrim(subject)) between 3 and 120),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  last_sender text not null check (last_sender in ('investor', 'staff')),
  last_message_at timestamptz not null default timezone('utc', now()),
  investor_read_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists message_threads_investor_idx on public.message_threads (investor_profile_id, last_message_at desc);
create index if not exists message_threads_office_idx on public.message_threads (office, status, last_message_at desc);

create table if not exists public.thread_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.message_threads(id) on delete restrict,
  sender_kind text not null check (sender_kind in ('investor', 'staff')),
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now())
);
create index if not exists thread_messages_thread_idx on public.thread_messages (thread_id, id);

create or replace function public.thread_messages_append_only() returns trigger language plpgsql as $$
begin raise exception 'Messages cannot be changed or deleted.' using errcode = '42501'; end $$;
drop trigger if exists thread_messages_no_change on public.thread_messages;
create trigger thread_messages_no_change before update or delete on public.thread_messages for each row execute function public.thread_messages_append_only();
drop trigger if exists thread_messages_no_truncate on public.thread_messages;
create trigger thread_messages_no_truncate before truncate on public.thread_messages for each statement execute function public.thread_messages_append_only();

-- Phone tokens for investors. Read only by the website's service role; the app registers through an RPC.
create table if not exists public.investor_devices (
  token text primary key check (char_length(token) between 20 and 4096),
  user_id uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default timezone('utc', now())
);

-- ---------------------------------------------------------------- access
revoke all on public.message_threads, public.thread_messages, public.investor_devices from anon, authenticated;
grant select on public.message_threads, public.thread_messages to authenticated;
grant select, insert, update, delete on public.investor_devices to service_role;
alter table public.message_threads enable row level security;
alter table public.thread_messages enable row level security;
alter table public.investor_devices enable row level security;

drop policy if exists message_threads_investor_select on public.message_threads;
create policy message_threads_investor_select on public.message_threads for select to authenticated
  using (investor_profile_id in (select public.investment_my_profile_ids()));
drop policy if exists message_threads_staff_select on public.message_threads;
create policy message_threads_staff_select on public.message_threads for select to authenticated
  using (public.message_office_read(office));

drop policy if exists thread_messages_investor_select on public.thread_messages;
create policy thread_messages_investor_select on public.thread_messages for select to authenticated
  using (thread_id in (select id from public.message_threads where investor_profile_id in (select public.investment_my_profile_ids())));
drop policy if exists thread_messages_staff_select on public.thread_messages;
create policy thread_messages_staff_select on public.thread_messages for select to authenticated
  using (thread_id in (select id from public.message_threads where public.message_office_read(office)));

-- ---------------------------------------------------------------- investor actions
create or replace function public.open_message_thread(p_investor uuid, p_office text, p_subject text, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid; v_subject text := btrim(coalesce(p_subject, '')); v_body text := btrim(coalesce(p_body, ''));
begin
  if v_actor is null or p_investor not in (select public.investment_my_profile_ids()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
  if p_office is null or p_office not in ('investor_relations', 'accounts', 'compliance') then raise exception 'Choose an office.' using errcode = '22023'; end if;
  if char_length(v_subject) not between 3 and 120 then raise exception 'Give the message a subject of 3 to 120 characters.' using errcode = '22023'; end if;
  if char_length(v_body) not between 1 and 2000 then raise exception 'Write a message of up to 2,000 characters.' using errcode = '22023'; end if;
  perform 1 from public.investor_profiles where id = p_investor for update;
  if (select count(*) from public.message_threads where investor_profile_id = p_investor and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'You have started several conversations today. Please wait, or add to one you already have.' using errcode = '22023';
  end if;
  insert into public.message_threads (investor_profile_id, office, subject, last_sender, investor_read_at, created_by)
  values (p_investor, p_office, v_subject, 'investor', now(), v_actor) returning id into v_id;
  insert into public.thread_messages (thread_id, sender_kind, sender_id, body) values (v_id, 'investor', v_actor, v_body);
  perform public.investment_audit_write(v_actor, 'message_thread.opened', 'message_thread', v_id::text, null, jsonb_build_object('office', p_office, 'investor', p_investor), null, null);
  return v_id;
end;
$$;

create or replace function public.send_investor_message(p_thread uuid, p_body text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); t public.message_threads%rowtype; v_body text := btrim(coalesce(p_body, '')); v_id bigint;
begin
  select * into t from public.message_threads where id = p_thread for update;
  if not found or v_actor is null or t.investor_profile_id not in (select public.investment_my_profile_ids()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
  if t.status = 'closed' then raise exception 'This conversation is closed. Start a new one if you need more help.' using errcode = '22023'; end if;
  if char_length(v_body) not between 1 and 2000 then raise exception 'Write a message of up to 2,000 characters.' using errcode = '22023'; end if;
  if (select count(*) from public.thread_messages m join public.message_threads x on x.id = m.thread_id
      where x.investor_profile_id = t.investor_profile_id and m.sender_kind = 'investor' and m.created_at > now() - interval '24 hours') >= 40 then
    raise exception 'You have sent many messages today. Please wait before sending more.' using errcode = '22023';
  end if;
  insert into public.thread_messages (thread_id, sender_kind, sender_id, body) values (p_thread, 'investor', v_actor, v_body) returning id into v_id;
  update public.message_threads set status = 'open', last_sender = 'investor', last_message_at = now(), investor_read_at = now() where id = p_thread;
  return v_id;
end;
$$;

create or replace function public.mark_thread_read(p_thread uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.message_threads set investor_read_at = now()
  where id = p_thread and investor_profile_id in (select public.investment_my_profile_ids()) and auth.uid() is not null;
end;
$$;

create or replace function public.register_investor_device(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.investor_profiles where user_id = auth.uid()) then raise exception 'Not permitted.' using errcode = '42501'; end if;
  if p_token is null or char_length(p_token) not between 20 and 4096 then raise exception 'Invalid device.' using errcode = '22023'; end if;
  insert into public.investor_devices (token, user_id) values (p_token, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end;
$$;

create or replace function public.unregister_investor_device(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.investor_devices where token = p_token and user_id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------- staff actions
create or replace function public.reply_to_thread(p_thread uuid, p_body text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); t public.message_threads%rowtype; v_body text := btrim(coalesce(p_body, '')); v_id bigint;
begin
  select * into t from public.message_threads where id = p_thread for update;
  if not found or v_actor is null or not public.investment_has_permission('messages_' || t.office, 'reply') then raise exception 'Not permitted.' using errcode = '42501'; end if;
  if t.status = 'closed' then raise exception 'This conversation is closed. Reopen it to reply.' using errcode = '22023'; end if;
  if char_length(v_body) not between 1 and 2000 then raise exception 'Write a reply of up to 2,000 characters.' using errcode = '22023'; end if;
  insert into public.thread_messages (thread_id, sender_kind, sender_id, body) values (p_thread, 'staff', v_actor, v_body) returning id into v_id;
  update public.message_threads set status = 'answered', last_sender = 'staff', last_message_at = now() where id = p_thread;
  perform public.investment_audit_write(v_actor, 'message_thread.replied', 'message_thread', p_thread::text, null, jsonb_build_object('office', t.office, 'message', v_id), null, null);
  return v_id;
end;
$$;

create or replace function public.set_thread_status(p_thread uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); t public.message_threads%rowtype;
begin
  select * into t from public.message_threads where id = p_thread for update;
  if not found or v_actor is null or not public.investment_has_permission('messages_' || t.office, 'reply') then raise exception 'Not permitted.' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('open', 'closed') then raise exception 'Choose open or closed.' using errcode = '22023'; end if;
  if t.status = p_status or (p_status = 'open' and t.status = 'answered') then return; end if;
  update public.message_threads set status = case when p_status = 'open' then (case when last_sender = 'staff' then 'answered' else 'open' end) else 'closed' end where id = p_thread;
  perform public.investment_audit_write(v_actor, 'message_thread.status', 'message_thread', p_thread::text, jsonb_build_object('status', t.status), jsonb_build_object('status', p_status), null, null);
end;
$$;

-- The name of each investor in a conversation the caller may read, so Accounts staff can see who wrote
-- without holding the permission to read investor profiles in general.
create or replace function public.message_thread_investors()
returns table (investor_profile_id uuid, full_name text) language sql stable security definer set search_path = '' as $$
  select distinct p.id, p.full_name
  from public.message_threads t join public.investor_profiles p on p.id = t.investor_profile_id
  where auth.uid() is not null and public.message_office_read(t.office);
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'message_thread_investors()', 'open_message_thread(uuid, text, text, text)', 'send_investor_message(uuid, text)', 'mark_thread_read(uuid)',
    'register_investor_device(text)', 'unregister_investor_device(text)', 'reply_to_thread(uuid, text)', 'set_thread_status(uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- alert for the founder's phone
-- A new investor message is noted for the founder's phone. It holds no text, only which message it is.
alter table public.founder_alerts drop constraint if exists founder_alerts_topic_check;
alter table public.founder_alerts add constraint founder_alerts_topic_check check (topic in ('orders', 'requests', 'signups', 'newsletter', 'messages'));
alter table public.founder_alert_settings add column if not exists messages boolean not null default true;

create or replace function public.note_investor_message_alert() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    if new.sender_kind = 'investor' then
      insert into public.founder_alerts (kind, topic, ref_table, ref_id) values ('investor_message', 'messages', 'thread_messages', new.id::text) on conflict do nothing;
    end if;
  exception when others then
    raise warning 'investor message alert not noted: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.note_investor_message_alert() from public, anon, authenticated;
drop trigger if exists investor_message_alert on public.thread_messages;
create trigger investor_message_alert after insert on public.thread_messages for each row execute function public.note_investor_message_alert();
