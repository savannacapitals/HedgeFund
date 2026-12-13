-- Allows a member account to be signed in on a limited number of devices at once.
-- After a sign-in, the app calls this with the account, the session that just signed in, and how many to keep.
-- The oldest sessions beyond that number are removed (their refresh tokens go with them), so those devices are signed out.
-- It never removes the session passed as p_current, and it can only be run by the service role (the server), not by browsers.

create or replace function public.limit_user_sessions(p_user uuid, p_current uuid, p_keep int default 2)
returns int
language plpgsql
security definer
set search_path = auth, public
as $$
declare
  v_removed int;
begin
  if p_keep is null or p_keep < 1 then
    raise exception 'p_keep must be at least 1';
  end if;

  with ranked as (
    select id,
           row_number() over (order by (id = p_current) desc, created_at desc, id) as rn
    from auth.sessions
    where user_id = p_user
  ),
  doomed as (
    delete from auth.sessions s
    using ranked r
    where s.id = r.id and r.rn > p_keep
    returning s.id
  )
  select count(*) into v_removed from doomed;

  return v_removed;
end;
$$;

revoke all on function public.limit_user_sessions(uuid, uuid, int) from public, anon, authenticated;
grant execute on function public.limit_user_sessions(uuid, uuid, int) to service_role;
