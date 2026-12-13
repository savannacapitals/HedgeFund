-- 00035: places left only change when a payment is confirmed.
-- Unpaid (pending) tutoring orders no longer hold a place.
create or replace function public.tutoring_spots_taken()
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(distinct m.user_id)::int
  from public.tutoring_memberships m
  join public.orders o on o.id = m.order_id and o.status = 'confirmed'
  where m.ends_at > now() and m.starts_at <= now();
$$;

revoke all on function public.tutoring_spots_taken() from public, anon, authenticated;
grant execute on function public.tutoring_spots_taken() to service_role;
