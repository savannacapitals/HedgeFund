-- ================================================================
-- Phase 6: investment strategy registry (INTERNAL).
--
--   * Staff-only. No policy for anon or investors, no public read: the public /investments/strategies pages keep their
--     reviewed static content and are NOT changed by this migration.
--   * A strategy is drafted by one person and published by a different person (maker-checker). Content is immutable once
--     published (a trigger enforces it); a change is a new draft that replaces the published one when it is published.
--   * Every strategy is "proposed" for ever as far as this table is concerned: there is no column or function that marks a
--     strategy as authorised, approved by a regulator, active or allocated. That would be a separate, explicit change.
--   * No rows are seeded. Nothing is invented here.
-- ================================================================

insert into public.investment_permissions (role, resource, action) values
  ('investment_admin','strategies','read'), ('investment_admin','strategies','create'), ('investment_admin','strategies','publish'),
  ('portfolio_manager','strategies','read'), ('portfolio_manager','strategies','create'),
  ('investment_analyst','strategies','read'), ('investment_analyst','strategies','create'),
  ('compliance_officer','strategies','read'), ('compliance_officer','strategies','publish'),
  ('operations_officer','strategies','read'),
  ('auditor','strategies','read');

create table public.investment_strategies (
  id uuid primary key default gen_random_uuid(),
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 60),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  summary text not null check (char_length(btrim(summary)) between 10 and 300),
  description text not null check (char_length(btrim(description)) between 10 and 4000),
  thesis text not null check (char_length(btrim(thesis)) between 10 and 4000),
  geographic_scope text not null check (char_length(btrim(geographic_scope)) between 2 and 500),
  asset_classes text[] not null check (cardinality(asset_classes) between 1 and 20),
  principal_risks text[] not null check (cardinality(principal_risks) between 1 and 20),
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published', 'archived', 'discarded')),
  created_by uuid not null references public.profiles(id),
  last_edited_by uuid not null references public.profiles(id),
  published_by uuid references public.profiles(id),
  published_at timestamptz,
  closed_reason text check (closed_reason is null or char_length(closed_reason) between 3 and 500),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint strategy_published_shape check ((publication_status in ('published', 'archived') and published_by is not null and published_at is not null)
                                          or publication_status in ('draft', 'discarded')),
  constraint strategy_publisher_independent check (published_by is null or (published_by <> created_by and published_by <> last_edited_by))
);
-- one live (draft or published) row per slug
create unique index investment_strategies_live_slug on public.investment_strategies (slug) where publication_status = 'published';
create unique index investment_strategies_draft_slug on public.investment_strategies (slug) where publication_status = 'draft';

create or replace function public.strategy_content_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.publication_status <> 'draft' and (
       (old.slug, old.name, old.summary, old.description, old.thesis, old.geographic_scope, old.asset_classes, old.principal_risks)
       is distinct from
       (new.slug, new.name, new.summary, new.description, new.thesis, new.geographic_scope, new.asset_classes, new.principal_risks)) then
    raise exception 'A published or closed strategy cannot be edited. Create a new draft.' using errcode = '22023';
  end if;
  if old.publication_status in ('archived', 'discarded') and new.publication_status <> old.publication_status then
    raise exception 'A closed strategy cannot be reopened.' using errcode = '22023';
  end if;
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;
create trigger investment_strategies_immutable before update on public.investment_strategies for each row execute function public.strategy_content_immutable();

create or replace function public.strategy_no_delete() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Strategies are never deleted. Discard or archive instead.' using errcode = '22023'; end; $$;
create trigger investment_strategies_no_delete before delete on public.investment_strategies for each row execute function public.strategy_no_delete();

alter table public.investment_strategies enable row level security;
alter table public.investment_strategies force row level security;
revoke all on public.investment_strategies from anon, authenticated;
grant select on public.investment_strategies to authenticated;
create policy investment_strategies_staff_select on public.investment_strategies for select to authenticated
  using (public.investment_has_permission('strategies', 'read'));

-- ---------------------------------------------------------------- helpers
create or replace function public.strategy_clean_list(p_in jsonb, p_label text)
returns text[] language plpgsql immutable set search_path = '' as $$
declare v text[]; e jsonb; s text;
begin
  if p_in is null or jsonb_typeof(p_in) <> 'array' then raise exception '% must be a list.', p_label using errcode = '22023'; end if;
  for e in select * from jsonb_array_elements(p_in) loop
    if jsonb_typeof(e) <> 'string' then raise exception '% must contain text only.', p_label using errcode = '22023'; end if;
    s := btrim(e #>> '{}');
    if char_length(s) = 0 then continue; end if;
    if char_length(s) > 300 then raise exception 'Each item in % must be 300 characters or fewer.', p_label using errcode = '22023'; end if;
    v := array_append(v, s);
  end loop;
  if v is null or cardinality(v) < 1 or cardinality(v) > 20 then raise exception '% needs between 1 and 20 items.', p_label using errcode = '22023'; end if;
  return v;
end;
$$;
revoke all on function public.strategy_clean_list(jsonb, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- mutations
create or replace function public.create_strategy(p_slug text, p_name text, p_summary text, p_description text, p_thesis text, p_scope text,
  p_asset_classes jsonb, p_principal_risks jsonb, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('strategies', 'create') then raise exception 'You do not have permission to draft strategies.' using errcode = '42501'; end if;
  begin
    insert into public.investment_strategies (slug, name, summary, description, thesis, geographic_scope, asset_classes, principal_risks, created_by, last_edited_by)
    values (lower(btrim(coalesce(p_slug, ''))), btrim(coalesce(p_name, '')), btrim(coalesce(p_summary, '')), btrim(coalesce(p_description, '')), btrim(coalesce(p_thesis, '')), btrim(coalesce(p_scope, '')),
            public.strategy_clean_list(p_asset_classes, 'Asset classes'), public.strategy_clean_list(p_principal_risks, 'Principal risks'), v_actor, v_actor)
    returning id into v_id;
  exception
    when unique_violation then raise exception 'A draft with this slug already exists.' using errcode = '23505';
    when check_violation then raise exception 'Check the strategy fields: lengths or the slug format are not valid.' using errcode = '22023';
  end;
  perform public.investment_audit_write(v_actor, 'strategy.drafted', 'investment_strategy', v_id::text, null, jsonb_build_object('slug', lower(btrim(p_slug))), v_id::text, p_correlation);
  return v_id;
end;
$$;

create or replace function public.update_strategy(p_id uuid, p_name text, p_summary text, p_description text, p_thesis text, p_scope text,
  p_asset_classes jsonb, p_principal_risks jsonb, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investment_strategies%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('strategies', 'create') then raise exception 'You do not have permission to edit strategies.' using errcode = '42501'; end if;
  select * into v from public.investment_strategies where id = p_id for update;
  if not found then raise exception 'Strategy not found.' using errcode = 'P0002'; end if;
  if v.publication_status <> 'draft' then raise exception 'Only a draft can be edited (current: %).', v.publication_status using errcode = '22023'; end if;
  begin
    update public.investment_strategies set name = btrim(coalesce(p_name, '')), summary = btrim(coalesce(p_summary, '')), description = btrim(coalesce(p_description, '')),
      thesis = btrim(coalesce(p_thesis, '')), geographic_scope = btrim(coalesce(p_scope, '')),
      asset_classes = public.strategy_clean_list(p_asset_classes, 'Asset classes'), principal_risks = public.strategy_clean_list(p_principal_risks, 'Principal risks'),
      last_edited_by = v_actor where id = p_id;
  exception when check_violation then raise exception 'Check the strategy fields: lengths are not valid.' using errcode = '22023'; end;
  perform public.investment_audit_write(v_actor, 'strategy.edited', 'investment_strategy', p_id::text, null, jsonb_build_object('slug', v.slug), p_id::text, p_correlation);
end;
$$;

create or replace function public.discard_strategy(p_id uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investment_strategies%rowtype; v_r text := btrim(coalesce(p_reason, ''));
begin
  if v_actor is null or not public.investment_has_permission('strategies', 'create') then raise exception 'You do not have permission to discard strategies.' using errcode = '42501'; end if;
  select * into v from public.investment_strategies where id = p_id for update;
  if not found then raise exception 'Strategy not found.' using errcode = 'P0002'; end if;
  if v.publication_status <> 'draft' then raise exception 'Only a draft can be discarded (current: %).', v.publication_status using errcode = '22023'; end if;
  if char_length(v_r) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  update public.investment_strategies set publication_status = 'discarded', closed_reason = left(v_r, 500) where id = p_id;
  perform public.investment_audit_write(v_actor, 'strategy.discarded', 'investment_strategy', p_id::text, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'discarded', 'reason', v_r), p_id::text, p_correlation);
end;
$$;

create or replace function public.publish_strategy(p_id uuid, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investment_strategies%rowtype; v_old uuid;
begin
  if v_actor is null or not public.investment_has_permission('strategies', 'publish') then raise exception 'You do not have permission to publish strategies.' using errcode = '42501'; end if;
  select * into v from public.investment_strategies where id = p_id for update;
  if not found then raise exception 'Strategy not found.' using errcode = 'P0002'; end if;
  if v.publication_status <> 'draft' then raise exception 'Only a draft can be published (current: %).', v.publication_status using errcode = '22023'; end if;
  if v_actor = v.created_by or v_actor = v.last_edited_by then raise exception 'You drafted or edited this strategy. A different person must publish it.' using errcode = '22023'; end if;
  -- a new version replaces the live one with the same slug
  select id into v_old from public.investment_strategies where slug = v.slug and publication_status = 'published' for update;
  if v_old is not null then
    update public.investment_strategies set publication_status = 'archived', closed_reason = 'Replaced by a newer version.' where id = v_old;
    perform public.investment_audit_write(v_actor, 'strategy.superseded', 'investment_strategy', v_old::text, jsonb_build_object('status', 'published'), jsonb_build_object('status', 'archived', 'replaced_by', p_id), p_id::text, p_correlation);
  end if;
  update public.investment_strategies set publication_status = 'published', published_by = v_actor, published_at = timezone('utc', now()) where id = p_id;
  perform public.investment_audit_write(v_actor, 'strategy.published', 'investment_strategy', p_id::text, jsonb_build_object('status', 'draft'), jsonb_build_object('status', 'published'), p_id::text, p_correlation);
end;
$$;

create or replace function public.archive_strategy(p_id uuid, p_reason text, p_correlation uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v public.investment_strategies%rowtype; v_r text := btrim(coalesce(p_reason, ''));
begin
  if v_actor is null or not public.investment_has_permission('strategies', 'publish') then raise exception 'You do not have permission to archive strategies.' using errcode = '42501'; end if;
  select * into v from public.investment_strategies where id = p_id for update;
  if not found then raise exception 'Strategy not found.' using errcode = 'P0002'; end if;
  if v.publication_status <> 'published' then raise exception 'Only a published strategy can be archived (current: %).', v.publication_status using errcode = '22023'; end if;
  if char_length(v_r) < 3 then raise exception 'A reason is required.' using errcode = '22023'; end if;
  update public.investment_strategies set publication_status = 'archived', closed_reason = left(v_r, 500) where id = p_id;
  perform public.investment_audit_write(v_actor, 'strategy.archived', 'investment_strategy', p_id::text, jsonb_build_object('status', 'published'), jsonb_build_object('status', 'archived', 'reason', v_r), p_id::text, p_correlation);
end;
$$;

revoke all on function public.create_strategy(text, text, text, text, text, text, jsonb, jsonb, uuid) from public, anon;
revoke all on function public.update_strategy(uuid, text, text, text, text, text, jsonb, jsonb, uuid) from public, anon;
revoke all on function public.discard_strategy(uuid, text, uuid) from public, anon;
revoke all on function public.publish_strategy(uuid, uuid) from public, anon;
revoke all on function public.archive_strategy(uuid, text, uuid) from public, anon;
grant execute on function public.create_strategy(text, text, text, text, text, text, jsonb, jsonb, uuid) to authenticated;
grant execute on function public.update_strategy(uuid, text, text, text, text, text, jsonb, jsonb, uuid) to authenticated;
grant execute on function public.discard_strategy(uuid, text, uuid) to authenticated;
grant execute on function public.publish_strategy(uuid, uuid) to authenticated;
grant execute on function public.archive_strategy(uuid, text, uuid) to authenticated;
