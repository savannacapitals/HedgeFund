-- Required investor documents. Every investor must provide identity, proof of address and source of funds;
-- family offices and institutional investors must also provide entity documents. A type counts only once a
-- reviewer has ACCEPTED a file of that type (rejected and superseded files do not count). Verification
-- (the recommendation and the final decision) is refused until every required type is accepted.
-- Keep in step with src/lib/investments/investor/requiredDocuments.ts (a test compares them).

create or replace function public.investment_required_document_types(p_category text)
returns text[] language sql immutable set search_path = '' as $$
  select case when p_category in ('Family office', 'Institutional investor')
    then array['identity', 'proof_of_address', 'source_of_funds', 'entity_documents']
    else array['identity', 'proof_of_address', 'source_of_funds'] end;
$$;
revoke all on function public.investment_required_document_types(text) from public, anon;
grant execute on function public.investment_required_document_types(text) to authenticated;

-- Required types with no accepted file. Internal: used by the verification decision below.
create or replace function public.investor_missing_required_documents(p_profile_id uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare v_cat text; v_out text[];
begin
  select investor_category into v_cat from public.investor_profiles where id = p_profile_id;
  select coalesce(array_agg(t order by ord), '{}') into v_out
    from unnest(public.investment_required_document_types(v_cat)) with ordinality as r(t, ord)
   where not exists (select 1 from public.investor_documents d
                      where d.investor_profile_id = p_profile_id and d.document_type = r.t and d.status = 'accepted');
  return v_out;
end;
$$;
revoke all on function public.investor_missing_required_documents(uuid) from public, anon, authenticated;

create or replace function public.record_investor_verification(
  p_profile_id uuid, p_decision text, p_note text default null, p_correlation uuid default null
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_p public.investor_profiles%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_to text;
  v_start bigint;
  v_rec record;
  v_rec_id bigint := null;
  v_missing text[];
begin
  if v_actor is null then raise exception 'Authentication required.' using errcode = '42501'; end if;
  if p_decision not in ('start_review', 'request_information', 'recommend_verify', 'recommend_reject', 'verify', 'reject', 'suspend') then
    raise exception 'Unknown verification decision.' using errcode = '22023';
  end if;
  if p_decision in ('verify', 'reject', 'suspend') then
    if not public.investment_has_permission('investor_verification', 'approve') then
      raise exception 'Approving verification decisions needs the approve permission.' using errcode = '42501';
    end if;
  elsif not public.investment_has_permission('investor_verification', 'review') then
    raise exception 'You do not have permission to review investor verification.' using errcode = '42501';
  end if;
  if v_note is not null and char_length(v_note) > 2000 then
    raise exception 'The note is too long.' using errcode = '22023';
  end if;

  select * into v_p from public.investor_profiles where id = p_profile_id for update;
  if not found then raise exception 'Investor profile not found.' using errcode = 'P0002'; end if;
  if v_p.user_id = v_actor then
    raise exception 'You cannot act on your own investor profile.' using errcode = '42501';
  end if;
  if p_decision <> 'start_review' and (v_note is null or char_length(v_note) < 3) then
    raise exception 'A note is required for this decision.' using errcode = '22023';
  end if;

  if p_decision = 'start_review' then
    if v_p.verification_status not in ('not_started', 'info_requested', 'rejected', 'suspended') then
      raise exception 'Review cannot be started from "%".', v_p.verification_status using errcode = '22023';
    end if;
    v_to := 'in_review';
  elsif p_decision = 'request_information' then
    if v_p.verification_status <> 'in_review' then raise exception 'Only a profile in review can have information requested.' using errcode = '22023'; end if;
    v_to := 'info_requested';
  elsif p_decision in ('recommend_verify', 'recommend_reject') then
    if v_p.verification_status <> 'in_review' then raise exception 'Recommendations are made while a profile is in review.' using errcode = '22023'; end if;
    if p_decision = 'recommend_verify' and v_p.eligibility_status <> 'eligible' then
      raise exception 'Assess the investor as eligible before recommending verification.' using errcode = '22023';
    end if;
    if p_decision = 'recommend_verify' then
      v_missing := public.investor_missing_required_documents(p_profile_id);
      if cardinality(v_missing) > 0 then
        raise exception 'Required documents are not all accepted yet: %.', array_to_string(v_missing, ', ') using errcode = '22023';
      end if;
    end if;
    v_to := 'in_review';
  elsif p_decision in ('verify', 'reject') then
    if v_p.verification_status <> 'in_review' then raise exception 'Only a profile in review can be verified or rejected.' using errcode = '22023'; end if;
    select coalesce(max(id), 0) into v_start from public.investor_verification_events
      where investor_profile_id = p_profile_id and decision = 'start_review';
    select * into v_rec from public.investor_verification_events
      where investor_profile_id = p_profile_id and id > v_start and decision in ('recommend_verify', 'recommend_reject')
      order by id desc limit 1;
    if not found or v_rec.decision <> (case p_decision when 'verify' then 'recommend_verify' else 'recommend_reject' end) then
      raise exception 'A matching recommendation from a reviewer is required first.' using errcode = '22023';
    end if;
    v_rec_id := v_rec.id;
    if v_rec.decided_by is not distinct from v_actor then
      raise exception 'The recommendation was made by you. A different person must make this decision.' using errcode = '42501';
    end if;
    if p_decision = 'verify' and v_p.eligibility_status <> 'eligible' then
      raise exception 'The investor must be assessed as eligible before verification.' using errcode = '22023';
    end if;
    if p_decision = 'verify' then
      v_missing := public.investor_missing_required_documents(p_profile_id);
      if cardinality(v_missing) > 0 then
        raise exception 'Required documents are not all accepted yet: %.', array_to_string(v_missing, ', ') using errcode = '22023';
      end if;
    end if;
    v_to := case p_decision when 'verify' then 'verified' else 'rejected' end;
  else -- suspend
    if v_p.verification_status <> 'verified' then raise exception 'Only a verified profile can be suspended.' using errcode = '22023'; end if;
    v_to := 'suspended';
  end if;

  update public.investor_profiles
     set verification_status = v_to,
         verified_at = case when v_to = 'verified' then timezone('utc', now()) else null end,
         verified_by = case when v_to = 'verified' then v_actor else null end
   where id = p_profile_id;
  insert into public.investor_verification_events (investor_profile_id, decision, from_status, to_status, decided_by, note)
  values (p_profile_id, p_decision, v_p.verification_status, v_to, v_actor, v_note);
  perform public.investment_audit_write(v_actor, 'investor.verification.' || p_decision, 'investor_profile', p_profile_id::text,
    jsonb_build_object('verification_status', v_p.verification_status),
    jsonb_build_object('verification_status', v_to), v_rec_id::text, p_correlation);
  return v_to;
end;
$$;
revoke all on function public.record_investor_verification(uuid, text, text, uuid) from public, anon;
grant execute on function public.record_investor_verification(uuid, text, text, uuid) to authenticated;
