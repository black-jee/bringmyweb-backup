-- REVIEW ONLY. Requires isolated PG17 tests before installation.
-- A pending permanent fence and a successful receipt must be mutually exclusive.
begin;
create or replace function private.guard_site_r2_fenced_receipt()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if old.state='reserved' and new.state='stored' and exists(
  select 1 from private.site_r2_permanent_fences f
  where f.project_id=old.project_id and f.asset_id=old.asset_id
 ) then
  raise exception 'R2 reservation already fenced' using errcode='55000';
 end if;
 return new;
end;
$$;
revoke all on function private.guard_site_r2_fenced_receipt() from public,anon,authenticated;
grant execute on function private.guard_site_r2_fenced_receipt() to service_role;
create trigger guard_site_r2_fenced_receipt
before update of state on private.site_r2_asset_reservations
for each row execute function private.guard_site_r2_fenced_receipt();

create or replace function public.claim_site_r2_abandoned_reservation(p_project_id uuid,p_asset_id text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare v_owner uuid; v_claim uuid;
begin
 if p_project_id is null or p_asset_id is null or p_asset_id !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' then return null; end if;
 select owner_user_id into v_owner from private.site_r2_asset_reservations where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return null; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 if not private.site_r2_account_available(v_owner) then return null; end if;
 -- Lock reservation itself in addition to existing advisory lock protocol.
 perform 1 from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id and owner_user_id=v_owner
 and state='reserved' and cleanup_claim is null and created_at<=statement_timestamp()-interval '24 hours'
 for update;
 if not found then return null; end if;
 select claim into v_claim from private.site_r2_permanent_fences where project_id=p_project_id and asset_id=p_asset_id and not confirmed;
 if found then return v_claim; end if;
 if (select count(*) from private.site_r2_permanent_fences)>=10000 then return null; end if;
 insert into private.site_r2_permanent_fences(project_id,asset_id) values(p_project_id,p_asset_id)
 returning claim into v_claim;
 return v_claim;
end;
$$;
revoke all on function public.claim_site_r2_abandoned_reservation(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_site_r2_abandoned_reservation(uuid,text) to service_role;
-- No finalizer or scheduler in this patch. Never invoke the claim until the
-- provider fencing flow and active-account finalizer have passed regression.
commit;
