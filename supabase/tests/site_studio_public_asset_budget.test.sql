-- Site Studio public asset proxy budget contract.
-- Run only on an isolated local Supabase stack after the canonical 5 MiB budget
-- migration and asset-proxy integration are present. Never target Testing001 or Production.
begin;
select no_plan();

select has_table('private', 'site_public_asset_budget_windows', 'private asset budget counter table exists');
select ok(
  (select relrowsecurity from pg_class where oid='private.site_public_asset_budget_windows'::regclass),
  'private asset budget counter table has RLS enabled'
);
select ok(not has_table_privilege('anon','private.site_public_asset_budget_windows','SELECT'), 'anon cannot read budget counters');
select ok(not has_table_privilege('authenticated','private.site_public_asset_budget_windows','SELECT'), 'authenticated cannot read budget counters');
select ok(not has_table_privilege('service_role','private.site_public_asset_budget_windows','SELECT'), 'service role has no direct budget table grant');

select has_function('public','reserve_site_public_asset_request_budget',array['uuid','integer','integer']);
select has_function('public','reserve_site_public_asset_bytes',array['uuid','bigint','bigint','bigint']);
select has_function('public','prune_site_public_asset_budget_windows',array['integer']);

select ok(
  (select count(*)=3
     from pg_proc p
     join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and p.proname in ('reserve_site_public_asset_request_budget','reserve_site_public_asset_bytes','prune_site_public_asset_budget_windows')
      and p.prosecdef
      and coalesce(p.proconfig,array[]::text[]) @> array['search_path=pg_catalog, private']),
  'all three budget RPCs are SECURITY DEFINER with pinned pg_catalog/private search_path'
);
select ok(has_function_privilege('service_role','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','EXECUTE'), 'service role can reserve request budget');
select ok(has_function_privilege('service_role','public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)','EXECUTE'), 'service role can reserve byte budget');
select ok(has_function_privilege('service_role','public.prune_site_public_asset_budget_windows(integer)','EXECUTE'), 'service role can prune expired counters');
select ok(not has_function_privilege('authenticated','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','EXECUTE'), 'authenticated cannot reserve request budget');
select ok(not has_function_privilege('authenticated','public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)','EXECUTE'), 'authenticated cannot reserve byte budget');
select ok(not has_function_privilege('authenticated','public.prune_site_public_asset_budget_windows(integer)','EXECUTE'), 'authenticated cannot prune counters');
select ok(not has_function_privilege('anon','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','EXECUTE'), 'anon cannot reserve request budget');
select ok(not has_function_privilege('anon','public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)','EXECUTE'), 'anon cannot reserve byte budget');
select ok(not has_function_privilege('anon','public.prune_site_public_asset_budget_windows(integer)','EXECUTE'), 'anon cannot prune counters');

-- Exercise the real reservation boundaries as the only permitted caller.
-- The enclosing transaction rolls all counter rows and increments back.
set local role service_role;
do $budget_contract$
declare
  v_project_id uuid := 'd31f09b6-8e3d-4f8e-9f3b-6a8b3c7e11a1';
begin
  if not public.reserve_site_public_asset_request_budget(v_project_id,1,1000) then
    raise exception 'request_budget_first_reservation_should_succeed';
  end if;
  if public.reserve_site_public_asset_request_budget(v_project_id,1,1000) then
    raise exception 'request_budget_project_limit_should_reject_second_reservation';
  end if;

  if not public.reserve_site_public_asset_bytes(v_project_id,5242880,10485760,10485760) then
    raise exception 'five_mib_byte_reservation_should_succeed';
  end if;

  begin
    perform public.reserve_site_public_asset_bytes(v_project_id,5242881,10485760,10485760);
    raise exception 'five_mib_plus_one_byte_should_be_rejected';
  exception when others then
    if sqlerrm <> 'invalid_site_public_asset_byte_parameters' then
      raise;
    end if;
  end;
end
$budget_contract$;
reset role;

select ok(
  (select file_size_limit=3145728 and public=false
     from storage.buckets where id='site-studio-assets-private'),
  'Preview asset bucket remains private and caps uploaded objects at 3 MiB'
);
select ok(
  (select file_size_limit=5242880
     from storage.buckets where id='site-studio-assets'),
  'legacy compatibility bucket upload ceiling is 5 MiB'
);

select * from finish();
rollback;
