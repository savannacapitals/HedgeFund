-- 00043: a signed-in member can read only their own profile row.
--
-- Until now the policy "Public profiles are viewable by authenticated users" let ANY signed-in account
-- read EVERY row of public.profiles (email, full name, role). Anyone can register, so anyone could list
-- every member's email and see which accounts are administrators, using the public API key.
--
-- The website reads other people's profiles only on the server with the service key (which bypasses row
-- level security), and every other policy or function that looks at profiles checks the caller's own row
-- (p.id = auth.uid()) or runs as security definer. So narrowing this policy changes nothing the site relies on.
-- Safe to run more than once.

drop policy if exists "Public profiles are viewable by authenticated users." on public.profiles;
drop policy if exists "Users can read own profile." on public.profiles;

create policy "Users can read own profile." on public.profiles
  for select to authenticated
  using (id = auth.uid());
