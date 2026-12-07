-- REVIEW ONLY; included in the atomic Production R2 closed candidate.
-- Defense in depth: even a direct Auth administrator deletion cannot discard
-- identity while a stored, quarantined or uncertain R2 reservation remains.
-- Same owner/budget lock order as upload and recovery.
create function private.guard_production_auth_asset_deletion()
returns trigger language plpgsql security definer set search_path='' as $guard$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(old.id::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if exists(select 1 from private.site_r2_asset_reservations r where r.owner_user_id=old.id)
 then raise exception 'R2 storage cleanup remains pending' using errcode='55000';end if;
 return old;
end $guard$;
revoke all on function private.guard_production_auth_asset_deletion() from public,anon,authenticated,service_role;
create trigger guard_production_auth_asset_deletion before delete on auth.users
for each row execute function private.guard_production_auth_asset_deletion();
-- Only this bounded owner-scoped manifest is made privileged, not the tables.
-- Keep EXECUTE revoked for every API role at closed-install commit.
alter function public.list_site_r2_account_cleanup(uuid) security definer;
revoke all on function public.list_site_r2_account_cleanup(uuid) from public,anon,authenticated,service_role;
do $verify$
begin
 if exists(select 1 from pg_roles where rolname in ('anon','authenticated','service_role') and
 (has_function_privilege(rolname,'private.guard_production_auth_asset_deletion()','EXECUTE') or has_function_privilege(rolname,'public.list_site_r2_account_cleanup(uuid)','EXECUTE')))
 then raise exception 'production_r2_deletion_guard_open';end if;
end $verify$;
