-- REVIEW ONLY. No case seeded, no public RPC, no payment or publication mutation.
begin;
create table private.site_legal_restrictions (
 case_id uuid primary key,
 project_id uuid not null,
 reason_code text not null check(reason_code in ('copyright','phishing','fraud','malware','legal_order','other_unlawful_content')),
 opened_by uuid not null,
 opened_at timestamptz not null default clock_timestamp(),
 decision_reference text not null check(char_length(btrim(decision_reference)) between 3 and 120),
 released_by uuid,
 released_at timestamptz,
 release_reference text check(release_reference is null or char_length(btrim(release_reference)) between 3 and 120),
 check((released_at is null and released_by is null and release_reference is null)
 or (released_at is not null and released_by is not null and release_reference is not null and released_at>=opened_at))
);
create index site_legal_restrictions_active_project_idx on private.site_legal_restrictions(project_id) where released_at is null;
alter table private.site_legal_restrictions enable row level security;
revoke all on table private.site_legal_restrictions from public,anon,authenticated,service_role;
create function private.site_legal_public_access_allowed(p_project_id uuid)
returns boolean language sql stable security definer set search_path='' as $fn$
 select p_project_id is not null and not exists(
 select 1 from private.site_legal_restrictions r where r.project_id=p_project_id and r.released_at is null);
$fn$;
revoke all on function private.site_legal_public_access_allowed(uuid) from public,anon,authenticated,service_role;
create function private.require_site_legal_operator()
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid:=auth.uid();
begin
 if v_actor is null or (auth.jwt()->>'aal') is distinct from 'aal2'
 or not coalesce(private.is_platform_owner_aal2(),false)
 or not coalesce(private.is_active_account(),false) then
 raise exception using errcode='42501',message='site_legal_operator_required';
 end if;
 return v_actor;
end $fn$;
revoke all on function private.require_site_legal_operator() from public,anon,authenticated,service_role;
create function private.lock_site_legal_target(p_project_id uuid)
returns void language plpgsql security definer set search_path='' as $fn$
declare v_owner uuid;
begin
 if current_setting('transaction_isolation') <> 'read committed' then
 raise exception using errcode='40001',message='site_legal_requires_read_committed';
 end if;
 select owner_user_id into v_owner from public.site_projects where id=p_project_id;
 if not found or v_owner is null then raise exception using errcode='P0002',message='site_legal_target_missing'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_owner::text,0));
 perform pg_advisory_xact_lock(hashtextextended('site-test-payment:'||p_project_id::text,0));
 if not exists(select 1 from public.site_projects where id=p_project_id and owner_user_id=v_owner) then
 raise exception using errcode='P0002',message='site_legal_target_changed';
 end if;
end $fn$;
revoke all on function private.lock_site_legal_target(uuid) from public,anon,authenticated,service_role;
create function private.open_site_legal_restriction(p_case_id uuid,p_project_id uuid,p_reason text,p_reference text)
returns void language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid:=private.require_site_legal_operator();
begin
 perform private.lock_site_legal_target(p_project_id);
 perform private.require_site_legal_operator();
 insert into private.site_legal_restrictions(case_id,project_id,reason_code,opened_by,decision_reference)
 values(p_case_id,p_project_id,p_reason,v_actor,btrim(p_reference));
end $fn$;
revoke all on function private.open_site_legal_restriction(uuid,uuid,text,text) from public,anon,authenticated,service_role;
create function private.release_site_legal_restriction(p_case_id uuid,p_project_id uuid,p_reference text)
returns void language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid:=private.require_site_legal_operator();
begin
 perform private.lock_site_legal_target(p_project_id);
 perform private.require_site_legal_operator();
 update private.site_legal_restrictions
 set released_at=clock_timestamp(),released_by=v_actor,release_reference=btrim(p_reference)
 where case_id=p_case_id and project_id=p_project_id and released_at is null;
 if not found then raise exception using errcode='P0002',message='site_legal_active_case_missing'; end if;
 -- No republish or billing extension: existing entitlement still governs access.
end $fn$;
revoke all on function private.release_site_legal_restriction(uuid,uuid,text) from public,anon,authenticated,service_role;
commit;
