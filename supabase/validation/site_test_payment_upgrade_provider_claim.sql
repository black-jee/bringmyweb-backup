-- Testing001-only candidate. Never install on Production. Review and test first.
-- Status provider_unknown is a durable claim: no automatic reset on timeout.
begin;
create function public.claim_site_test_payment_upgrade_provider_request(
  p_upgrade_order_id uuid
) returns boolean
language plpgsql security definer set search_path = ''
as $function$
declare
  v_owner uuid;
  v_project uuid;
begin
  if (auth.jwt()->>'role') is distinct from 'service_role' then
    raise exception 'service role required' using errcode = '42501';
  end if;
  select o.owner_user_id,o.project_id into v_owner,v_project
    from private.site_test_payment_upgrade_orders o
   where o.id=p_upgrade_order_id;
  if not found or v_owner is null or v_project is null then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_owner::text,0));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('site-test-payment:'||v_project::text,0));
  if not exists (
    select 1 from auth.users u where u.id=v_owner
      and (u.banned_until is null or u.banned_until<=pg_catalog.clock_timestamp())
      and coalesce(u.raw_app_meta_data->>'account_suspended','false')<>'true'
  ) or exists(select 1 from private.account_deletion_jobs d where d.user_id=v_owner)
    or not exists(select 1 from public.site_projects p where p.id=v_project and p.owner_user_id=v_owner)
    or not coalesce(private.site_preview_publishing_release_ready(),false)
    or not coalesce(private.site_studio_schema_installation_ready(),false)
  then return false; end if;
  perform 1 from private.site_test_payment_lane_settings s where s.singleton and s.enabled for share;
  if not found then return false; end if;
  update private.site_test_payment_upgrade_orders o
     set status='provider_unknown',updated_at=pg_catalog.clock_timestamp()
   where o.id=p_upgrade_order_id and o.owner_user_id=v_owner and o.project_id=v_project
     and o.status='reserved' and o.provider_order_id is null
     and o.quote_expires_at>pg_catalog.clock_timestamp();
  return found;
end;
$function$;
revoke all on function public.claim_site_test_payment_upgrade_provider_request(uuid) from public,anon,authenticated,service_role;
grant execute on function public.claim_site_test_payment_upgrade_provider_request(uuid) to service_role;
commit;
