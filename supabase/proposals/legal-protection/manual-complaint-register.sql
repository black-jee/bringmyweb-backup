-- REVIEW ONLY: manual legal complaint register. Requires site-restrictions.sql.
-- No public intake, no claimant personal data, no restriction on receipt.
begin;
create table private.site_legal_cases (
 case_id uuid primary key default gen_random_uuid(),
 project_id uuid not null,
 reason_code text not null check(reason_code in ('copyright','phishing','fraud','malware','legal_order','other_unlawful_content')),
 receipt_reference text not null unique check(char_length(btrim(receipt_reference)) between 3 and 120 and receipt_reference !~ '[[:cntrl:]]'),
 received_at timestamptz not null,
 registered_at timestamptz not null default clock_timestamp(),
 registered_by uuid not null,
 review_deadline timestamptz,
 check(received_at<=registered_at),
 check(review_deadline is null or review_deadline>=received_at)
);
create index site_legal_cases_project_idx on private.site_legal_cases(project_id,received_at);
alter table private.site_legal_cases enable row level security;
revoke all on table private.site_legal_cases from public,anon,authenticated,service_role;
-- A project ID is a snapshot, deliberately not ON DELETE CASCADE. Actual evidence
-- stays in the approved restricted mailbox/register. Receipt reference must be opaque.
create function private.register_site_legal_case(p_project uuid,p_reason text,p_receipt_reference text,p_received_at timestamptz,p_deadline timestamptz)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid:=private.require_site_legal_operator();v_id uuid;
begin
 if p_received_at is null or p_received_at>clock_timestamp() or (p_deadline is not null and p_deadline<p_received_at) then
  raise exception using errcode='22023',message='site_legal_case_time_invalid';
 end if;
 perform private.lock_site_legal_target(p_project);
 perform private.require_site_legal_operator();
 insert into private.site_legal_cases(project_id,reason_code,receipt_reference,received_at,registered_by,review_deadline)
 values(p_project,p_reason,btrim(p_receipt_reference),p_received_at,v_actor,p_deadline)
 returning case_id into v_id;
 return v_id;
end $fn$;
revoke all on function private.register_site_legal_case(uuid,text,text,timestamptz,timestamptz) from public,anon,authenticated,service_role;
commit;
