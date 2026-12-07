-- PRODUCTION COMPATIBILITY CANDIDATE / REVIEW ONLY. NOT VALIDATED ON PG17.
-- Do not execute against any hosted project or enable any Worker/feature flag.
-- Derived from r2-put-receipt.sql at 5093b37048b115877a7e20b7206e2d31b05ee45a; source blob d7d8154087fbac14fe27fbd4aed65d51a01f83ed.
-- Requires separate closed-install ACL review, shared quota allocation, and integrated release tests.
-- REVIEW ONLY: Production candidate, after compatible quota foundation.
-- Only the trusted Worker, after an acknowledged successful immutable PUT,
-- may record this receipt. Never use a HEAD observation or elapsed time alone.
begin;
create function public.record_site_r2_put_receipt(p_project_id uuid,p_asset_id text)
returns text language plpgsql security invoker set search_path=''
as $receipt$
declare v_owner uuid;
begin
 if p_project_id is null or p_asset_id is null or p_asset_id !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' then return null; end if;
 select owner_user_id into v_owner from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 -- Record terminal successful PUT even if deletion or suspension started.
 -- Availability is separately enforced by the existing metadata/read RPCs.
 update private.site_r2_asset_reservations set state='stored'
 where project_id=p_project_id and asset_id=p_asset_id and owner_user_id=v_owner
 and state='reserved' and cleanup_claim is null;
 if not found then return null; end if;
 if private.site_r2_account_available(v_owner)
 and private.site_r2_project_owned(p_project_id,v_owner)
 then return 'stored'; end if;
 return 'cleanup_pending';
end
$receipt$;
revoke all on function public.record_site_r2_put_receipt(uuid,text) from public,anon,authenticated;
grant execute on function public.record_site_r2_put_receipt(uuid,text) to service_role;
commit;
