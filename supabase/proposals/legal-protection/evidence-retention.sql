-- REVIEW ONLY. Requires operator-review.sql. No customer deletion override,
-- actual evidence copying, storage policy change, or automatic purge.
begin;
create table private.site_legal_evidence_manifest (
 evidence_id uuid primary key default gen_random_uuid(),
 case_id uuid not null references private.site_legal_cases(case_id) on delete restrict,
 archive_reference text not null unique check(archive_reference ~ '^[A-Za-z0-9_-]{8,120}$'),
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 recorded_by uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 retain_until timestamptz not null,
 check(retain_until>=recorded_at)
);
create table private.site_legal_evidence_holds (
 hold_id uuid primary key default gen_random_uuid(),
 case_id uuid not null references private.site_legal_cases(case_id) on delete restrict,
 authority_reference text not null check(authority_reference ~ '^[A-Za-z0-9_-]{8,120}$'),
 placed_by uuid not null,
 placed_at timestamptz not null default clock_timestamp(),
 released_by uuid,
 released_at timestamptz,
 release_reference text check(release_reference is null or release_reference ~ '^[A-Za-z0-9_-]{8,120}$'),
 check((released_by is null and released_at is null and release_reference is null)
 or (released_by is not null and released_at is not null and release_reference is not null and released_at>=placed_at))
);
create index site_legal_evidence_active_holds_idx on private.site_legal_evidence_holds(case_id) where released_at is null;
alter table private.site_legal_evidence_manifest enable row level security;
alter table private.site_legal_evidence_holds enable row level security;
revoke all on private.site_legal_evidence_manifest,private.site_legal_evidence_holds from public,anon,authenticated,service_role;

-- Metadata is recorded only after a human has verified a separate restricted
-- archive copy and its hash. This function does not create or verify that copy.
create function private.record_site_legal_evidence(p_case_id uuid,p_archive_reference text,p_sha256 text,p_retain_until timestamptz)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid;v_id uuid;
begin
 v_actor:=private.require_site_legal_review_enabled();
 perform 1 from private.site_legal_cases where case_id=p_case_id for update;
 if not found then raise exception using errcode='P0002',message='site_legal_case_missing'; end if;
 perform private.require_site_legal_review_enabled();
 insert into private.site_legal_evidence_manifest(case_id,archive_reference,sha256,recorded_by,retain_until)
 values(p_case_id,p_archive_reference,p_sha256,v_actor,p_retain_until) returning evidence_id into v_id;
 return v_id;
end $fn$;
revoke all on function private.record_site_legal_evidence(uuid,text,text,timestamptz) from public,anon,authenticated,service_role;

create function private.place_site_legal_evidence_hold(p_case_id uuid,p_authority_reference text)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid;v_id uuid;
begin
 v_actor:=private.require_site_legal_review_enabled();
 perform 1 from private.site_legal_cases where case_id=p_case_id for update;
 if not found then raise exception using errcode='P0002',message='site_legal_case_missing'; end if;
 perform private.require_site_legal_review_enabled();
 insert into private.site_legal_evidence_holds(case_id,authority_reference,placed_by)
 values(p_case_id,p_authority_reference,v_actor) returning hold_id into v_id;
 return v_id;
end $fn$;
revoke all on function private.place_site_legal_evidence_hold(uuid,text) from public,anon,authenticated,service_role;

create function private.release_site_legal_evidence_hold(p_case_id uuid,p_hold_id uuid,p_reference text)
returns void language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid;
begin
 v_actor:=private.require_site_legal_review_enabled();
 perform 1 from private.site_legal_cases where case_id=p_case_id for update;
 if not found then raise exception using errcode='P0002',message='site_legal_case_missing'; end if;
 perform private.require_site_legal_review_enabled();
 update private.site_legal_evidence_holds set released_at=clock_timestamp(),released_by=v_actor,release_reference=p_reference
 where hold_id=p_hold_id and case_id=p_case_id and released_at is null;
 if not found then raise exception using errcode='P0002',message='site_legal_active_hold_missing'; end if;
end $fn$;
revoke all on function private.release_site_legal_evidence_hold(uuid,uuid,text) from public,anon,authenticated,service_role;

-- Advisory review only. A true result is NOT authorization to delete files;
-- actual retention, hold coordination and archive purge require review.
create function private.site_legal_evidence_disposal_candidate(p_evidence_id uuid)
returns boolean language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_site_legal_review_enabled();
 return exists(select 1 from private.site_legal_evidence_manifest e
 join private.site_legal_cases c on c.case_id=e.case_id
 where e.evidence_id=p_evidence_id and c.review_status='closed'
 and e.retain_until<=clock_timestamp()
 and not exists(select 1 from private.site_legal_evidence_holds h where h.case_id=c.case_id and h.released_at is null)
 and not exists(select 1 from private.site_legal_restrictions r where r.case_id=c.case_id and r.released_at is null));
end $fn$;
revoke all on function private.site_legal_evidence_disposal_candidate(uuid) from public,anon,authenticated,service_role;
commit;
