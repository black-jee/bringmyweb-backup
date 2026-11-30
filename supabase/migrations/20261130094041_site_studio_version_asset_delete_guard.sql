-- Keep version-referenced Site Studio objects from being deleted through
-- the browser Storage API. Account deletion uses service_role and remains able
-- to remove the persisted, owner-scoped cleanup manifest.
begin;

drop policy if exists "site studio owners delete assets for their own sites" on storage.objects;
drop policy if exists "site studio owners delete private assets for their own sites" on storage.objects;

do $verify$
begin
  if exists (
    select 1
      from pg_catalog.pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and policyname in (
         'site studio owners delete assets for their own sites',
         'site studio owners delete private assets for their own sites'
       )
  ) then
    raise exception 'site_studio_browser_asset_delete_policy_still_exists';
  end if;
end;
$verify$;

commit;
