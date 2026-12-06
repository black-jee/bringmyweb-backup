-- REVIEW ONLY. Do not install or activate before hosted R2 concurrency,
-- cost, data retention and permanent-marker lifecycle review.
begin;
-- No owner identifier is retained in this new registry. Existing project/asset
-- identifiers and a random claim survive as immutable non-reuse markers.
create table private.site_r2_permanent_fences (
 project_id uuid not null,
 asset_id text not null check(asset_id ~ '^ast_r2_[A-Za-z0-9_-]{8,58}$'),
 claim uuid not null unique default gen_random_uuid(),
 confirmed boolean not null default false,
 primary key(project_id,asset_id)
);
alter table private.site_r2_permanent_fences enable row level security;
revoke all on private.site_r2_permanent_fences from public,anon,authenticated,service_role;

-- Claim and receipt share owner/budget locks. Keep the reservation in reserved
-- state so existing claim/resume/finalize paths cannot treat it as a normal
-- removable object. Block late receipt transitions after claiming.
create function private.guard_site_r2_fenced_receipt()
returns trigger language plpgsql security definer set search_path=''
as $guard$
begin
 if exists(select 1 from private.site_r2_permanent_fences f
   where f.project_id=old.project_id and f.asset_id=old.asset_id) then
   raise exception 'R2 permanent fence already claimed' using errcode='55000';
 end if;
 return new;
end;
$guard$;
revoke all on function private.guard_site_r2_fenced_receipt() from public,anon,authenticated,service_role;
create trigger guard_site_r2_fenced_receipt before update on private.site_r2_asset_reservations
for each row execute function private.guard_site_r2_fenced_receipt();

create function public.claim_site_r2_uncertain_put_fence(p_project_id uuid,p_asset_id text)
returns uuid language plpgsql security definer set search_path=''
as $claim$
declare v_owner uuid; v_claim uuid;
begin
 select owner_user_id into v_owner from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if not private.site_r2_deletion_pending(v_owner) or not exists(
 select 1 from private.site_r2_asset_reservations where project_id=p_project_id
 and asset_id=p_asset_id and owner_user_id=v_owner and state='reserved' and cleanup_claim is null
 and asset_id ~ '^ast_r2_[A-Za-z0-9_-]{8,58}$') then return null; end if;
 select claim into v_claim from private.site_r2_permanent_fences
 where project_id=p_project_id and asset_id=p_asset_id and not confirmed;
 if found then return v_claim; end if;
 -- Cap permanent markers including pending claims. No automatic eviction.
 if (select count(*) from private.site_r2_permanent_fences)>=10000 then return null; end if;
 insert into private.site_r2_permanent_fences(project_id,asset_id)
 values(p_project_id,p_asset_id) returning claim into v_claim;
 return v_claim;
end;
$claim$;
revoke all on function public.claim_site_r2_uncertain_put_fence(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_site_r2_uncertain_put_fence(uuid,text) to service_role;

-- Trusted Worker must have acknowledged the zero-byte replacement and
-- independently verified its exact marker metadata through uncached HEAD.
-- This is NOT the ordinary object-absence finalizer.
create function public.finalize_site_r2_uncertain_put_fence(p_project_id uuid,p_asset_id text,p_claim uuid)
returns boolean language plpgsql security definer set search_path=''
as $finalize$
declare v_owner uuid;
begin
 if p_claim is null then return false; end if;
 select owner_user_id into v_owner from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if not private.site_r2_deletion_pending(v_owner) or not exists(
 select 1 from private.site_r2_asset_reservations where project_id=p_project_id
 and asset_id=p_asset_id and owner_user_id=v_owner and state='reserved' and cleanup_claim is null)
 then return false; end if;
 update private.site_r2_permanent_fences set confirmed=true where project_id=p_project_id
 and asset_id=p_asset_id and claim=p_claim and not confirmed;
 if not found then return false; end if;
 insert into private.site_r2_retired_keys(project_id,asset_id)
 values(p_project_id,p_asset_id) on conflict do nothing;
 delete from private.site_r2_asset_reservations where project_id=p_project_id and asset_id=p_asset_id
 and owner_user_id=v_owner and state='reserved';
 if not found then raise exception 'fence reservation disappeared'; end if;
 return true;
end;
$finalize$;
revoke all on function public.finalize_site_r2_uncertain_put_fence(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.finalize_site_r2_uncertain_put_fence(uuid,text,uuid) to service_role;
commit;
