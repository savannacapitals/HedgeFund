-- ================================================================
-- 00030: Investor self-upload of verification documents  (Phase 8)
--
--   * An investor whose login is LINKED to a profile can send their own identity / eligibility documents,
--     so the verification team does not have to collect them by email.
--   * Nothing about review changes: the upload lands as 'pending_review' and 'internal_only'. A staff member
--     (never the uploader) must accept it, exactly as for staff uploads. Investors can neither accept, publish,
--     download nor delete anything.
--   * The investor may SEE the status of what they sent (and the reason if one was rejected), including before
--     they are verified. They never see another person's documents, and never see storage paths.
--   * Only the investor's own, linked profile is ever targeted: the profile is found from auth.uid(), not from
--     anything the browser sends. Rejected or suspended profiles cannot upload.
--   * Limits: at most 10 documents waiting for review and 50 in total per investor.
--   * Files still live in the private bucket and are written by the server only (no storage policy is added).
-- ================================================================

-- The investor can read the metadata (not the storage path; it is not granted) of documents THEY uploaded.
create policy investor_documents_own_uploads_select on public.investor_documents
  for select to authenticated
  using (
    uploaded_by = auth.uid()
    and exists (
      select 1 from public.investor_profiles p
      where p.id = investor_documents.investor_profile_id and p.user_id = auth.uid()
    )
  );

-- Returns the caller's linked profile id and whether they may upload now. Used by the server before it stores a file.
create or replace function public.my_upload_profile()
returns table (profile_id uuid, can_upload boolean, reason text)
language plpgsql stable security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_p public.investor_profiles%rowtype;
begin
  if v_actor is null then raise exception 'Authentication required.' using errcode = '42501'; end if;
  select * into v_p from public.investor_profiles where user_id = v_actor order by created_at limit 1;
  if not found then
    return query select null::uuid, false, 'No investor profile is linked to this login.'::text; return;
  end if;
  if v_p.verification_status in ('rejected', 'suspended') then
    return query select v_p.id, false, 'Documents cannot be sent for this profile. Please contact us.'::text; return;
  end if;
  if (select count(*) from public.investor_documents where uploaded_by = v_actor and status = 'pending_review') >= 10 then
    return query select v_p.id, false, 'You already have 10 documents waiting for review. Please wait for them to be reviewed.'::text; return;
  end if;
  if (select count(*) from public.investor_documents where uploaded_by = v_actor) >= 50 then
    return query select v_p.id, false, 'The document limit for this profile has been reached. Please contact us.'::text; return;
  end if;
  return query select v_p.id, true, null::text;
end;
$$;
revoke all on function public.my_upload_profile() from public, anon;
grant execute on function public.my_upload_profile() to authenticated;

create or replace function public.register_my_investor_document(
  p_document_type text, p_title text, p_storage_path text, p_original_filename text,
  p_mime_type text, p_size_bytes bigint, p_sha256 text, p_correlation uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid(); v_pid uuid; v_can boolean; v_reason text; v_id uuid; v_title text := btrim(coalesce(p_title, ''));
begin
  if v_actor is null then raise exception 'Authentication required.' using errcode = '42501'; end if;
  select profile_id, can_upload, reason into v_pid, v_can, v_reason from public.my_upload_profile();
  if v_pid is null then raise exception '%', v_reason using errcode = 'P0002'; end if;
  if not v_can then raise exception '%', v_reason using errcode = '42501'; end if;
  if p_document_type not in ('identity', 'proof_of_address', 'source_of_funds', 'entity_documents', 'other') then
    raise exception 'Choose one of the document types offered.' using errcode = '22023';
  end if;
  if char_length(v_title) not between 1 and 160 then raise exception 'Enter a title of up to 160 characters.' using errcode = '22023'; end if;
  if p_storage_path not like v_pid::text || '/%' then
    raise exception 'The storage path does not belong to this investor.' using errcode = '22023';
  end if;
  insert into public.investor_documents
    (investor_profile_id, document_type, title, storage_path, original_filename, mime_type, size_bytes, sha256, uploaded_by)
  values (v_pid, p_document_type, v_title, p_storage_path, p_original_filename, p_mime_type, p_size_bytes, p_sha256, v_actor)
  returning id into v_id;
  perform public.investment_audit_write(v_actor, 'investor_document.uploaded_by_investor', 'investor_document', v_id::text, null,
    jsonb_build_object('investor_profile_id', v_pid, 'document_type', p_document_type, 'sha256', p_sha256, 'size_bytes', p_size_bytes),
    null, p_correlation);
  return v_id;
end;
$$;
revoke all on function public.register_my_investor_document(text, text, text, text, text, bigint, text, uuid) from public, anon;
grant execute on function public.register_my_investor_document(text, text, text, text, text, bigint, text, uuid) to authenticated;
