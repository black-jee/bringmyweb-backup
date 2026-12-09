begin;
-- REVIEW ONLY. Version-specific access hold; does not change payment finalizers.
-- Existing publications are not retroactively held on policy release.
create table private.site_legal_publication_holds (
 version_id uuid primary key references public.site_versions(id) on delete cascade,
 project_id uuid not null,
 held_at timestamptz not null default clock_timestamp(),
 reason text not null check(reason='acceptance_not_confirmed')
);
alter table private.site_legal_publication_holds enable row level security;
revoke all on private.site_legal_publication_holds from public,anon,authenticated,service_role;

create function private.site_legal_version_access_allowed(p_project uuid,p_version uuid)
returns boolean language sql stable security definer set search_path='' as $fn$
 select p_project is not null and p_version is not null and not exists(
 select 1 from private.site_legal_publication_holds h where h.version_id=p_version);
$fn$;
revoke all on function private.site_legal_version_access_allowed(uuid,uuid) from public,anon,authenticated,service_role;

-- No financial state is changed here. A held version is never automatically
-- released; publishing a new accepted version is the recovery path.
create function private.hold_site_publication_without_acceptance()
returns trigger language plpgsql security definer set search_path='' as $fn$
declare v_enabled boolean;v_match boolean:=false;
begin
 if new.is_published is distinct from true then return new;end if;
 if tg_op='UPDATE' then
  if old.is_published is true and old.version_id is not distinct from new.version_id then return new;end if;
 end if;
 select enabled into v_enabled from private.site_legal_acceptance_settings where singleton for share;
 if found and v_enabled is false then return new;end if;
 -- Exact document and package identity must match the currently accepted draft.
 -- For the existing payment finalizer the draft is already locked. Owner/project
 -- mutexes precede publication writes in the supported publication paths.
 select exists(select 1 from public.site_versions v join public.site_drafts d
 on d.project_id=v.project_id and d.owner_user_id=v.owner_user_id
 where v.id=new.version_id and v.project_id=new.project_id and v.owner_user_id=new.owner_user_id
 and (v.package_id,v.package_version,v.schema_version,v.document)=(d.package_id,d.package_version,d.schema_version,d.document)
 and private.site_legal_action_allowed(d.owner_user_id,d.project_id,d.id,d.revision)) into v_match;
 if not coalesce(v_match,false) then
  insert into private.site_legal_publication_holds(version_id,project_id,reason)
  values(new.version_id,new.project_id,'acceptance_not_confirmed') on conflict(version_id) do nothing;
 end if;
 return new;
end $fn$;
revoke all on function private.hold_site_publication_without_acceptance() from public,anon,authenticated,service_role;
create trigger site_legal_hold_unaccepted_publication after insert or update of is_published,version_id on public.site_publications
for each row execute function private.hold_site_publication_without_acceptance();

create function public.get_my_site_legal_publication_status(p_project_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare v_owner uuid:=auth.uid();v_held boolean;
begin
 if v_owner is null or not coalesce(private.is_active_account(),false) then raise exception using errcode='42501',message='site_legal_account_required';end if;
 if not exists(select 1 from public.site_projects p where p.id=p_project_id and p.owner_user_id=v_owner) then raise exception using errcode='42501',message='site_operation_not_authorized';end if;
 select exists(select 1 from public.site_publications p join private.site_legal_publication_holds h on h.version_id=p.version_id where p.project_id=p_project_id and p.owner_user_id=v_owner) into v_held;
 return jsonb_build_object('policy_review_required',v_held);
end $fn$;
revoke all on function public.get_my_site_legal_publication_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_my_site_legal_publication_status(uuid) to authenticated;
do $pre$ begin if md5(pg_get_functiondef('public.site_project_has_public_entitlement(uuid)'::regprocedure)) is distinct from 'b8ef74890257cd38b3aa9747a955f761' then raise exception 'legal_publication_visibility_source_drift';end if;end $pre$;
CREATE OR REPLACE FUNCTION public.site_project_has_public_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not private.site_legal_public_access_allowed(p_project_id) then return false; end if;
 if not exists(select 1 from public.site_projects p join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and p.status='published') then return false;end if;
 if not coalesce((select s.public_enforcement_enabled from private.site_billing_enforcement_settings s where s.singleton),false) then return true;end if;
 return private.site_project_has_preview_entitlement(p_project_id);
end;$function$;
do $verify$ begin if (select proacl::text from pg_proc where oid='public.site_project_has_public_entitlement(uuid)'::regprocedure) is distinct from '{postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}' then raise exception 'legal_publication_visibility_acl_drift';end if;end $verify$;
do $pre$ begin if md5(pg_get_functiondef('private.site_project_has_preview_entitlement(uuid)'::regprocedure)) is distinct from 'e252a18b4531dc007092f2bb0bd4a90e' then raise exception 'legal_publication_visibility_source_drift';end if;end $pre$;
CREATE OR REPLACE FUNCTION private.site_project_has_preview_entitlement(p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select exists(select 1 from public.site_projects p
 join public.site_publications s on s.project_id=p.id and s.owner_user_id=p.owner_user_id and s.is_published
 join public.site_versions v on v.id=s.version_id and v.project_id=p.id and v.owner_user_id=p.owner_user_id
 join public.site_billing_accounts b on b.project_id=p.id and b.owner_user_id=p.owner_user_id
 where p.id=p_project_id and private.site_legal_version_access_allowed(p.id,v.id) and private.site_legal_public_access_allowed(p.id) and p.status='published'
 and (b.billing_status='legacy_review'
 or (b.billing_status='trialing' and b.trial_ends_at>statement_timestamp() and private.test_billing_has_trial_proof(p.id,p.owner_user_id,statement_timestamp()))
 or (b.billing_status='active' and b.cancelled_at is null and b.billing_period_end>statement_timestamp() and private.test_billing_has_verified_capture(p.id,p.owner_user_id,statement_timestamp()))));
$function$;
do $verify$ begin if (select proacl::text from pg_proc where oid='private.site_project_has_preview_entitlement(uuid)'::regprocedure) is distinct from '{postgres=X/postgres}' then raise exception 'legal_publication_visibility_acl_drift';end if;end $verify$;
commit;
