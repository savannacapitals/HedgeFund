-- ================================================================
-- 00022: Secure investor documents (architecture)  (Phase 2)
--
--   * Files live in a PRIVATE storage bucket. No storage.objects policy is created for anon or
--     authenticated, so neither can list, read or write objects. Only the server (service role)
--     touches storage, and only after a database function has authorised the action.
--   * The table holds metadata, a SHA-256 of the content, a review status and a visibility flag.
--   * Maker-checker: the person who uploaded a document cannot accept it.
--   * Documents start 'internal_only'. They become visible to the investor only when accepted AND
--     deliberately published by someone with investor_documents:publish.
--   * Every download authorisation is written to the audit log.
--   * There is NO delete path. Retention rules are a legal decision and are not invented here.
--   * Investor-side upload is not part of this phase.
-- ================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('investor-documents', 'investor-documents', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg'];

create table public.investor_documents (
  id uuid primary key default gen_random_uuid(),
  investor_profile_id uuid not null references public.investor_profiles(id) on delete restrict,
  document_type text not null check (document_type in (
    'identity', 'proof_of_address', 'source_of_funds', 'entity_documents', 'agreement', 'statement', 'other'
  )),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  storage_bucket text not null default 'investor-documents' check (storage_bucket = 'investor-documents'),
  storage_path text not null unique check (storage_path !~ '\.\.' and storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|png|jpg)$'),
  original_filename text not null check (char_length(original_filename) between 1 and 200),
  mime_type text not null check (mime_type in ('application/pdf', 'image/png', 'image/jpeg')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  visibility text not null default 'internal_only' check (visibility in ('internal_only', 'investor_visible')),
  status text not null default 'pending_review' check (status in ('pending_review', 'accepted', 'rejected', 'superseded')),
  uploaded_by uuid references public.profiles(id) on delete set null,
  uploaded_at timestamptz not null default timezone('utc', now()),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 2000),
  constraint investor_documents_visible_only_if_accepted check (visibility = 'internal_only' or status = 'accepted')
);
create index investor_documents_profile_idx on public.investor_documents (investor_profile_id, uploaded_at desc);

alter table public.investor_documents enable row level security;
revoke all on public.investor_documents from anon, authenticated;
-- storage_path is not granted to clients: paths are only ever handed to the server by the authorise function.
grant select (id, investor_profile_id, document_type, title, original_filename, mime_type, size_bytes, sha256,
              visibility, status, uploaded_by, uploaded_at, reviewed_by, reviewed_at, review_note)
  on public.investor_documents to authenticated;

create policy investor_documents_staff_select on public.investor_documents
  for select to authenticated using (public.investment_has_permission('investor_documents', 'read'));

-- An investor sees only accepted, published documents on their own VERIFIED, linked profile.
create policy investor_documents_own_select on public.investor_documents
  for select to authenticated
  using (
    visibility = 'investor_visible' and status = 'accepted'
    and exists (
      select 1 from public.investor_profiles p
      where p.id = investor_documents.investor_profile_id
        and p.user_id = auth.uid() and p.verification_status = 'verified'
    )
  );

create or replace function public.register_investor_document(
  p_profile_id uuid, p_document_type text, p_title text, p_storage_path text, p_original_filename text,
  p_mime_type text, p_size_bytes bigint, p_sha256 text, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_id uuid;
begin
  if v_actor is null or not public.investment_has_permission('investor_documents', 'upload') then
    raise exception 'You do not have permission to upload investor documents.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.investor_profiles where id = p_profile_id) then
    raise exception 'Investor profile not found.' using errcode = 'P0002';
  end if;
  if p_storage_path not like p_profile_id::text || '/%' then
    raise exception 'The storage path does not belong to this investor.' using errcode = '22023';
  end if;
  insert into public.investor_documents
    (investor_profile_id, document_type, title, storage_path, original_filename, mime_type, size_bytes, sha256, uploaded_by)
  values (p_profile_id, p_document_type, btrim(p_title), p_storage_path, p_original_filename, p_mime_type, p_size_bytes, p_sha256, v_actor)
  returning id into v_id;
  perform public.investment_audit_write(v_actor, 'investor_document.uploaded', 'investor_document', v_id::text, null,
    jsonb_build_object('investor_profile_id', p_profile_id, 'document_type', p_document_type, 'sha256', p_sha256, 'size_bytes', p_size_bytes),
    null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.register_investor_document(uuid, text, text, text, text, text, bigint, text, uuid) from public, anon;
grant execute on function public.register_investor_document(uuid, text, text, text, text, text, bigint, text, uuid) to authenticated;

create or replace function public.review_investor_document(
  p_document_id uuid, p_status text, p_note text default null, p_correlation uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_d public.investor_documents%rowtype; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_actor is null or not public.investment_has_permission('investor_documents', 'review') then
    raise exception 'You do not have permission to review investor documents.' using errcode = '42501';
  end if;
  if p_status not in ('accepted', 'rejected') then raise exception 'Choose accepted or rejected.' using errcode = '22023'; end if;
  if p_status = 'rejected' and (v_note is null or char_length(v_note) < 3) then
    raise exception 'A note explaining the rejection is required.' using errcode = '22023';
  end if;
  select * into v_d from public.investor_documents where id = p_document_id for update;
  if not found then raise exception 'Document not found.' using errcode = 'P0002'; end if;
  if v_d.status <> 'pending_review' then raise exception 'Only documents pending review can be reviewed.' using errcode = '22023'; end if;
  if v_d.uploaded_by is not distinct from v_actor then
    raise exception 'You uploaded this document. A different person must review it.' using errcode = '42501';
  end if;
  update public.investor_documents set status = p_status, reviewed_by = v_actor, reviewed_at = timezone('utc', now()), review_note = v_note
   where id = p_document_id;
  perform public.investment_audit_write(v_actor, 'investor_document.reviewed', 'investor_document', p_document_id::text,
    jsonb_build_object('status', v_d.status), jsonb_build_object('status', p_status), null, p_correlation);
end;
$$;
revoke all on function public.review_investor_document(uuid, text, text, uuid) from public, anon;
grant execute on function public.review_investor_document(uuid, text, text, uuid) to authenticated;

create or replace function public.set_investor_document_visibility(
  p_document_id uuid, p_visibility text, p_correlation uuid default null
) returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_d public.investor_documents%rowtype;
begin
  if v_actor is null or not public.investment_has_permission('investor_documents', 'publish') then
    raise exception 'You do not have permission to publish investor documents.' using errcode = '42501';
  end if;
  if p_visibility not in ('internal_only', 'investor_visible') then raise exception 'Unknown visibility.' using errcode = '22023'; end if;
  select * into v_d from public.investor_documents where id = p_document_id for update;
  if not found then raise exception 'Document not found.' using errcode = 'P0002'; end if;
  if p_visibility = 'investor_visible' and v_d.status <> 'accepted' then
    raise exception 'Only accepted documents can be shown to the investor.' using errcode = '22023';
  end if;
  update public.investor_documents set visibility = p_visibility where id = p_document_id;
  perform public.investment_audit_write(v_actor, 'investor_document.visibility_changed', 'investor_document', p_document_id::text,
    jsonb_build_object('visibility', v_d.visibility), jsonb_build_object('visibility', p_visibility), null, p_correlation);
end;
$$;
revoke all on function public.set_investor_document_visibility(uuid, text, uuid) from public, anon;
grant execute on function public.set_investor_document_visibility(uuid, text, uuid) to authenticated;

-- Returns the storage location ONLY to a caller who is allowed to download, and records that they did.
create or replace function public.authorize_investor_document_download(p_document_id uuid, p_correlation uuid default null)
returns table (storage_bucket text, storage_path text, original_filename text, mime_type text)
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_d public.investor_documents%rowtype; v_allowed boolean;
begin
  if v_actor is null then raise exception 'Authentication required.' using errcode = '42501'; end if;
  select * into v_d from public.investor_documents where id = p_document_id;
  if not found then raise exception 'Document not found.' using errcode = 'P0002'; end if;
  v_allowed := public.investment_has_permission('investor_documents', 'download')
    or (v_d.visibility = 'investor_visible' and v_d.status = 'accepted' and exists (
          select 1 from public.investor_profiles p
          where p.id = v_d.investor_profile_id and p.user_id = v_actor and p.verification_status = 'verified'));
  if not v_allowed then raise exception 'You do not have access to this document.' using errcode = '42501'; end if;
  perform public.investment_audit_write(v_actor, 'investor_document.download_authorized', 'investor_document', p_document_id::text,
    null, jsonb_build_object('investor_profile_id', v_d.investor_profile_id), null, p_correlation);
  return query select v_d.storage_bucket, v_d.storage_path, v_d.original_filename, v_d.mime_type;
end;
$$;
revoke all on function public.authorize_investor_document_download(uuid, uuid) from public, anon;
grant execute on function public.authorize_investor_document_download(uuid, uuid) to authenticated;
