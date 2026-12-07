-- REVIEW ONLY: apply after discovery and atomic claim proposals, in isolated PG17.
begin;
create or replace function public.finalize_site_r2_abandoned_reservation(p_project_id uuid,p_asset_id text,p_claim uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_owner uuid;
begin
 if current_setting('role',true) is distinct from 'service_role' then raise exception 'service role required' using errcode='42501'; end if;
 if p_project_id is null or p_claim is null or p_asset_id is null or p_asset_id !~ '^ast_r2_[A-Za-z0-9_-]{8,58}$' then return false; end if;
 select owner_user_id into v_owner from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id;
 if v_owner is null then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-r2-budget-v1',0));
 -- If deletion began meanwhile, leave the durable claim for account cleanup.
 if not private.site_r2_account_available(v_owner) then return false; end if;
 perform 1 from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id and owner_user_id=v_owner
 and state='reserved' and cleanup_claim is null and created_at<=statement_timestamp()-interval '24 hours'
 for update;
 if not found then return false; end if;
 -- Trusted worker must verify the permanent provider marker before calling.
 update private.site_r2_permanent_fences set confirmed=true
 where project_id=p_project_id and asset_id=p_asset_id and claim=p_claim and not confirmed;
 if not found then return false; end if;
 insert into private.site_r2_retired_keys(project_id,asset_id)
 values(p_project_id,p_asset_id) on conflict do nothing;
 delete from private.site_r2_asset_reservations
 where project_id=p_project_id and asset_id=p_asset_id and owner_user_id=v_owner and state='reserved' and cleanup_claim is null;
 if not found then raise exception 'R2 abandoned reservation disappeared'; end if;
 return true;
end;
$$;
revoke all on function public.finalize_site_r2_abandoned_reservation(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.finalize_site_r2_abandoned_reservation(uuid,text,uuid) to service_role;
commit;
