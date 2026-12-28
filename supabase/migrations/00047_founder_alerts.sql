-- 00047: Alerts for the founder's phone.
--
-- Whenever an order or request arrives, a short row is noted here. It holds no names, emails or amounts, only which
-- record it is about. The website sends the phone a generic notification and reads the details only for the founder.
-- A problem while noting an alert is swallowed: it must never stop the order or form itself.
-- Server access only. Safe to run more than once.

create table if not exists public.founder_alerts (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  topic text not null check (topic in ('orders', 'requests', 'signups', 'newsletter')),
  ref_table text not null,
  ref_id text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  read_at timestamptz,
  constraint founder_alert_once unique (kind, ref_id)
);
create index if not exists founder_alerts_recent_idx on public.founder_alerts (created_at desc);

create table if not exists public.founder_devices (
  token text primary key check (char_length(token) between 20 and 4096),
  user_id uuid not null references public.profiles(id) on delete cascade,
  updated_at timestamptz not null default now()
);

create table if not exists public.founder_alert_settings (
  one boolean primary key default true check (one),
  orders boolean not null default true,
  requests boolean not null default true,
  signups boolean not null default true,
  newsletter boolean not null default false
);
insert into public.founder_alert_settings (one) values (true) on conflict do nothing;

-- Arguments: kind, topic, and optionally a status the row must have just reached.
create or replace function public.note_founder_alert() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    if tg_nargs > 2 then
      if (to_jsonb(new) ->> 'status') is distinct from tg_argv[2] then return new; end if;
      if tg_op = 'UPDATE' and (to_jsonb(old) ->> 'status') is not distinct from tg_argv[2] then return new; end if;
    end if;
    insert into public.founder_alerts (kind, topic, ref_table, ref_id)
    values (tg_argv[0], tg_argv[1], tg_table_name, to_jsonb(new) ->> 'id')
    on conflict do nothing;
  exception when others then
    raise warning 'founder alert not noted: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.note_founder_alert() from public, anon, authenticated;

do $$
declare r record; t text;
begin
  for r in select * from (values
    ('founder_alert_new',       'orders',                 'insert',                     $a$'order_new', 'orders'$a$),
    ('founder_alert_paid',      'orders',                 'update of status',           $a$'order_paid', 'orders', 'confirmed'$a$),
    ('founder_alert_manual',    'manual_payments',        'insert or update of status', $a$'payment_to_confirm', 'orders', 'submitted'$a$),
    ('founder_alert_new',       'contact_messages',       'insert',                     $a$'contact_message', 'requests'$a$),
    ('founder_alert_new',       'investor_enquiries',     'insert',                     $a$'investor_enquiry', 'requests'$a$),
    ('founder_alert_ready',     'ai_assistance_requests', 'insert or update of status', $a$'assistance_request', 'requests', 'request_received'$a$),
    ('founder_alert_new',       'profiles',               'insert',                     $a$'new_account', 'signups'$a$),
    ('founder_alert_new',       'course_enrolments',      'insert',                     $a$'enrolment', 'signups'$a$),
    ('founder_alert_new',       'newsletter_subscribers', 'insert',                     $a$'subscriber', 'newsletter'$a$)
  ) as x(name, tbl, events, args)
  loop
    -- A table this database does not have yet is skipped.
    if to_regclass('public.' || r.tbl) is null then continue; end if;
    execute format('drop trigger if exists %I on public.%I', r.name, r.tbl);
    execute format('create trigger %I after %s on public.%I for each row execute function public.note_founder_alert(%s)', r.name, r.events, r.tbl, r.args);
  end loop;

  foreach t in array array['founder_alerts', 'founder_devices', 'founder_alert_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
