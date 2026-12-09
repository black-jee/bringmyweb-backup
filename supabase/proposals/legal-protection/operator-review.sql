-- REVIEW ONLY. Apply to disposable validation database after site-restrictions.sql
-- and manual-complaint-register.sql. No customer dashboard or public RPC exposed.
begin;
create table private.site_legal_operator_settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into private.site_legal_operator_settings(singleton,enabled) values(true,false);
alter table private.site_legal_operator_settings enable row level security;
revoke all on private.site_legal_operator_settings from public,anon,authenticated,service_role;

alter table private.site_legal_cases
 add column review_status text not null default 'received'
 check(review_status in ('received','reviewing','restricted','appeal_pending','closed')),
 add column review_revision bigint not null default 0 check(review_revision>=0);

-- Composite FK binds decisions to the registered case and project, not a
-- caller-supplied alternative site. No cascade deletion of evidence.
alter table private.site_legal_cases add constraint site_legal_cases_identity
 unique(case_id,project_id,reason_code);
alter table private.site_legal_restrictions add constraint site_legal_restriction_registered_case
 foreign key(case_id,project_id,reason_code)
 references private.site_legal_cases(case_id,project_id,reason_code) on delete restrict;

create table private.site_legal_case_events (
 event_id uuid primary key default gen_random_uuid(),
 case_id uuid not null references private.site_legal_cases(case_id) on delete restrict,
 revision bigint not null check(revision>0),
 action text not null check(action in ('start_review','dismiss','restrict','record_appeal','uphold','release')),
 previous_status text not null,
 new_status text not null,
 decision_reference text not null check(char_length(btrim(decision_reference)) between 3 and 120 and decision_reference !~ '[[:cntrl:]]'),
 actor_id uuid not null,
 recorded_at timestamptz not null default clock_timestamp(),
 unique(case_id,revision)
);
alter table private.site_legal_case_events enable row level security;
revoke all on private.site_legal_case_events from public,anon,authenticated,service_role;

create function private.require_site_legal_review_enabled()
returns uuid language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid;
begin
 v_actor:=private.require_site_legal_operator();
 if not exists(select 1 from private.site_legal_operator_settings where singleton and enabled) then
 raise exception using errcode='55000',message='site_legal_review_not_released';
 end if;
 return v_actor;
end $fn$;
revoke all on function private.require_site_legal_review_enabled() from public,anon,authenticated,service_role;

create function private.site_legal_review_next(p_status text,p_action text)
returns text language sql immutable set search_path='' as $fn$
 select case
 when p_status='received' and p_action='start_review' then 'reviewing'
 when p_status='reviewing' and p_action='dismiss' then 'closed'
 when p_status='reviewing' and p_action='restrict' then 'restricted'
 when p_status='restricted' and p_action='record_appeal' then 'appeal_pending'
 when p_status='appeal_pending' and p_action='uphold' then 'restricted'
 when p_status in ('restricted','appeal_pending') and p_action='release' then 'closed'
 else null end;
$fn$;
revoke all on function private.site_legal_review_next(text,text) from public,anon,authenticated,service_role;

create function private.decide_site_legal_case(p_case_id uuid,p_expected_revision bigint,p_action text,p_reference text)
returns bigint language plpgsql security definer set search_path='' as $fn$
declare v_actor uuid;v_case private.site_legal_cases%rowtype;v_project uuid;v_next text;
begin
 v_actor:=private.require_site_legal_review_enabled();
 if p_reference is null or char_length(btrim(p_reference)) not between 3 and 120 or p_reference ~ '[[:cntrl:]]' then
 raise exception using errcode='22023',message='site_legal_reference_invalid';
 end if;
 select project_id into v_project from private.site_legal_cases where case_id=p_case_id;
 if not found then raise exception using errcode='P0002',message='site_legal_case_missing'; end if;
 -- Existing canonical owner/project mutex before case row locks.
 perform private.lock_site_legal_target(v_project);
 perform private.require_site_legal_review_enabled();
 select * into v_case from private.site_legal_cases where case_id=p_case_id and project_id=v_project for update;
 if not found or v_case.review_revision is distinct from p_expected_revision then
 raise exception using errcode='40001',message='site_legal_case_revision_conflict';
 end if;
 v_next:=private.site_legal_review_next(v_case.review_status,p_action);
 if v_next is null then raise exception using errcode='22023',message='site_legal_transition_invalid'; end if;
 if p_action='restrict' then
 perform private.open_site_legal_restriction(v_case.case_id,v_case.project_id,v_case.reason_code,btrim(p_reference));
 elsif p_action='release' then
 -- A legal order must have documented authority to lift it; this is a
 -- human verification requirement, not an automated legal determination.
 perform private.release_site_legal_restriction(v_case.case_id,v_case.project_id,btrim(p_reference));
 end if;
 update private.site_legal_cases set review_status=v_next,review_revision=v_case.review_revision+1 where case_id=v_case.case_id;
 insert into private.site_legal_case_events(case_id,revision,action,previous_status,new_status,decision_reference,actor_id)
 values(v_case.case_id,v_case.review_revision+1,p_action,v_case.review_status,v_next,btrim(p_reference),v_actor);
 return v_case.review_revision+1;
end $fn$;
revoke all on function private.decide_site_legal_case(uuid,bigint,text,text) from public,anon,authenticated,service_role;

-- Bounded private list; no claimant information or untrusted evidence returned.
create function private.list_site_legal_cases(p_limit integer default 30)
returns table(case_id uuid,project_id uuid,reason_code text,received_at timestamptz,review_deadline timestamptz,review_status text,review_revision bigint)
language plpgsql security definer set search_path='' as $fn$
begin
 perform private.require_site_legal_review_enabled();
 return query select c.case_id,c.project_id,c.reason_code,c.received_at,c.review_deadline,c.review_status,c.review_revision
 from private.site_legal_cases c order by c.received_at desc,c.case_id desc limit greatest(1,least(coalesce(p_limit,30),100));
end $fn$;
revoke all on function private.list_site_legal_cases(integer) from public,anon,authenticated,service_role;
commit;
