-- Testing001 candidate: record an operator-attested archive reference.
-- This is not an R2 upload, server proof of bytes, legal hold or deletion authorization.
begin;
create function public.record_site_legal_operator_evidence(p_case_id uuid,p_archive_reference text,p_sha256 text,p_retain_until timestamptz,p_confirmed boolean)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_existing private.site_legal_evidence_manifest%rowtype;
begin
 perform private.require_site_legal_review_enabled();
 perform 1 from private.site_legal_operator_settings where singleton and enabled for share;
 if not found then raise exception using errcode='55000',message='site_legal_review_not_released';end if;
 if p_confirmed is distinct from true or p_case_id is null or p_archive_reference is null or p_archive_reference !~ '^[A-Za-z0-9_-]{8,120}$' or p_sha256 is null or p_sha256 !~ '^[a-f0-9]{64}$' or p_retain_until is null or not isfinite(p_retain_until) then
  raise exception using errcode='22023',message='site_legal_evidence_invalid';end if;
 perform 1 from private.site_legal_cases where case_id=p_case_id for update;
 if not found then raise exception using errcode='P0002',message='site_legal_case_missing';end if;
 select * into v_existing from private.site_legal_evidence_manifest where archive_reference=p_archive_reference;
 if found then
  if v_existing.case_id=p_case_id and v_existing.sha256=p_sha256 and v_existing.retain_until=p_retain_until then return v_existing.evidence_id;end if;
  raise exception using errcode='23505',message='site_legal_evidence_reference_conflict';
 end if;
 if p_retain_until<=clock_timestamp() then raise exception using errcode='22023',message='site_legal_evidence_retention_invalid';end if;
 return private.record_site_legal_evidence(p_case_id,p_archive_reference,p_sha256,p_retain_until);
end $fn$;
revoke all on function public.record_site_legal_operator_evidence(uuid,text,text,timestamptz,boolean) from public,anon,authenticated,service_role;
grant execute on function public.record_site_legal_operator_evidence(uuid,text,text,timestamptz,boolean) to authenticated;

create function public.get_site_legal_operator_evidence(p_case_id uuid,p_before_recorded_at timestamptz default null,p_before_evidence_id uuid default null,p_limit integer default 30)
returns table(evidence_id uuid,archive_reference text,sha256 text,recorded_at timestamptz,retain_until timestamptz)
language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_site_legal_review_enabled();
 if p_case_id is null or (p_before_recorded_at is null)<>(p_before_evidence_id is null) or p_limit is null or p_limit not between 1 and 100 then raise exception using errcode='22023',message='site_legal_page_invalid';end if;
 if not exists(select 1 from private.site_legal_cases c where c.case_id=p_case_id) then raise exception using errcode='P0002',message='site_legal_case_missing';end if;
 return query select e.evidence_id,e.archive_reference,e.sha256,e.recorded_at,e.retain_until
 from private.site_legal_evidence_manifest e where e.case_id=p_case_id
 and (p_before_recorded_at is null or (e.recorded_at,e.evidence_id)<(p_before_recorded_at,p_before_evidence_id))
 order by e.recorded_at desc,e.evidence_id desc limit p_limit;
end $fn$;
revoke all on function public.get_site_legal_operator_evidence(uuid,timestamptz,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.get_site_legal_operator_evidence(uuid,timestamptz,uuid,integer) to authenticated;
commit;
