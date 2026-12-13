-- ================================================================
-- 00034: Private tutoring + monthly Killzone Journal access
--   * New order kind 'tutoring' (paid through the normal /checkout flow)
--   * tutoring_memberships: one row per paid order = one month of access
--   * community_access.expires_at: Killzone becomes a monthly pass (older passes with no end date stay permanent)
--   * Functions that count and claim tutoring places and grant a month of access
-- Browsers can only READ their own tutoring rows. Everything else goes through the server (service role).
-- ================================================================

-- 1. Order kind -------------------------------------------------------------------------
alter table public.orders drop constraint if exists orders_kind_check;
alter table public.orders
  add constraint orders_kind_check
  check (kind in ('course', 'community', 'ai_membership', 'ai_assistance', 'tutoring'));

-- 2. Killzone: monthly pass -------------------------------------------------------------
-- NULL = no end date (passes bought before this change, and manual grants). A date = access ends then.
alter table public.community_access add column if not exists expires_at timestamptz;

-- 3. Tutoring memberships -----------------------------------------------------------------
-- Access = a row whose end has not passed and whose order is still confirmed (a refund stops it counting by itself).
create table if not exists public.tutoring_memberships (
  order_id uuid primary key references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists tutoring_memberships_user_idx on public.tutoring_memberships (user_id, ends_at desc);
create index if not exists tutoring_memberships_active_idx on public.tutoring_memberships (ends_at);
alter table public.tutoring_memberships enable row level security;
drop policy if exists "Users see own tutoring memberships" on public.tutoring_memberships;
create policy "Users see own tutoring memberships"
  on public.tutoring_memberships for select using (auth.uid() = user_id);

-- 4. Places -----------------------------------------------------------------------------------
-- A place is held by (a) a member whose month has not ended, or (b) someone with an unpaid tutoring order opened in the
-- last 24 hours (so a person in the middle of paying is not beaten to the last place).
create or replace function public.tutoring_spots_taken()
returns int
language sql
stable
security definer
set search_path = public
as $$
  with holders as (
    select m.user_id
    from public.tutoring_memberships m
    join public.orders o on o.id = m.order_id and o.status = 'confirmed'
    where m.ends_at > now() and m.starts_at <= now()
    union
    select o.user_id
    from public.orders o
    where o.kind = 'tutoring' and o.status = 'pending' and o.created_at > now() - interval '24 hours'
  )
  select count(*)::int from holders;
$$;

-- Where does this order's buyer stand in the queue for places? 1 = first. The buyer gets a place when position <= capacity.
-- Counts other people's active members first, then earlier unpaid orders, so the answer is the same for everyone who asks.
create or replace function public.tutoring_order_position(p_order uuid)
returns int
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_created timestamptz;
  v_members int;
  v_earlier int;
begin
  select user_id, created_at into v_user, v_created from public.orders where id = p_order and kind = 'tutoring';
  if v_user is null then
    raise exception 'not a tutoring order';
  end if;

  select count(distinct m.user_id) into v_members
  from public.tutoring_memberships m
  join public.orders o on o.id = m.order_id and o.status = 'confirmed'
  where m.ends_at > now() and m.starts_at <= now() and m.user_id <> v_user;

  select count(distinct o.user_id) into v_earlier
  from public.orders o
  where o.kind = 'tutoring' and o.status = 'pending'
    and o.created_at > now() - interval '24 hours'
    and o.user_id <> v_user
    and (o.created_at, o.id) < (v_created, p_order)
    and not exists (
      select 1 from public.tutoring_memberships m2
      join public.orders o2 on o2.id = m2.order_id and o2.status = 'confirmed'
      where m2.user_id = o.user_id and m2.ends_at > now() and m2.starts_at <= now()
    );

  return v_members + v_earlier + 1;
end;
$$;

-- 5. Granting a month ------------------------------------------------------------------------
-- Safe to call twice for the same order. A member who renews before their month ends starts the new month when the old one ends.
create or replace function public.grant_tutoring_period(p_order uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_start timestamptz;
  v_end timestamptz;
begin
  select ends_at into v_end from public.tutoring_memberships where order_id = p_order;
  if v_end is not null then
    return v_end;
  end if;

  select user_id into v_user from public.orders where id = p_order and kind = 'tutoring' and status = 'confirmed';
  if v_user is null then
    raise exception 'order is not a confirmed tutoring order';
  end if;

  select greatest(now(), coalesce(max(m.ends_at) filter (where m.ends_at > now()), now()))
    into v_start
  from public.tutoring_memberships m
  join public.orders o on o.id = m.order_id and o.status = 'confirmed'
  where m.user_id = v_user;

  v_end := v_start + interval '1 month';
  insert into public.tutoring_memberships (order_id, user_id, starts_at, ends_at)
  values (p_order, v_user, v_start, v_end)
  on conflict (order_id) do nothing;

  select ends_at into v_end from public.tutoring_memberships where order_id = p_order;
  return v_end;
end;
$$;

-- Killzone: one month from payment (or from the end of the current month when renewing early). Manual grants are left alone.
create or replace function public.grant_community_month(p_order uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_existing public.community_access%rowtype;
  v_start timestamptz;
  v_end timestamptz;
begin
  select user_id into v_user from public.orders where id = p_order and kind = 'community' and status = 'confirmed';
  if v_user is null then
    raise exception 'order is not a confirmed community order';
  end if;

  select * into v_existing from public.community_access where user_id = v_user;

  if found and v_existing.order_id = p_order then
    return v_existing.expires_at; -- already granted for this order
  end if;
  if found and v_existing.source = 'manual' then
    return v_existing.expires_at; -- staff grant: never overwritten by a payment
  end if;

  v_start := greatest(now(), coalesce(case when found and v_existing.expires_at > now() then v_existing.expires_at end, now()));
  v_end := v_start + interval '1 month';

  insert into public.community_access (user_id, source, order_id, expires_at)
  values (v_user, 'unlock_fee', p_order, v_end)
  on conflict (user_id) do update
    set source = 'unlock_fee', order_id = excluded.order_id, expires_at = excluded.expires_at;
  return v_end;
end;
$$;

revoke all on function public.tutoring_spots_taken() from public, anon, authenticated;
revoke all on function public.tutoring_order_position(uuid) from public, anon, authenticated;
revoke all on function public.grant_tutoring_period(uuid) from public, anon, authenticated;
revoke all on function public.grant_community_month(uuid) from public, anon, authenticated;
grant execute on function public.tutoring_spots_taken() to service_role;
grant execute on function public.tutoring_order_position(uuid) to service_role;
grant execute on function public.grant_tutoring_period(uuid) to service_role;
grant execute on function public.grant_community_month(uuid) to service_role;
