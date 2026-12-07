-- Review-only candidate. Do not install on a hosted project until backup, hosted
-- Storage API acceptance, and release approval. Not an automatic migration.
begin;
-- REVIEW ONLY: adoption variant for nonempty private bucket. Requires verified backup,
-- maintenance approval and externally verified upload quiescence, including outstanding
-- signed URLs, multipart/resumable transfers and privileged writers. SQL locks alone do
-- not establish quiescence. Do not run on any hosted project before those prerequisites.
set local lock_timeout='5s';
lock table storage.buckets,storage.objects,public.site_projects in share row exclusive mode;
-- Keep the existing private bucket and SELECT policy. Never mutate managed object rows.
do $guard$
begin
  if not exists (select 1 from storage.buckets where id='site-studio-assets-private'
    and public=false and file_size_limit=3145728
    and allowed_mime_types @> array['image/jpeg','image/png','image/webp','image/avif']::text[]
    and cardinality(allowed_mime_types)=4)
    or to_regprocedure('storage.allow_only_operation(text)') is null
    or not exists (select 1 from pg_catalog.pg_policies where schemaname='storage'
      and tablename='objects' and policyname='site studio private asset owner upload' and cmd='INSERT')
  then raise exception 'native_asset_quota_baseline_mismatch'; end if;
  if exists (
    select 1 from storage.objects o
    left join public.site_projects p on p.id::text=split_part(o.name,'/',1)
    where o.bucket_id='site-studio-assets-private'
      and (o.name is null or o.name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/ast_[A-Za-z0-9_-]{8,80}$'
        or p.id is null or p.owner_user_id is null or o.owner_id is distinct from p.owner_user_id::text
        or not (case when coalesce(o.metadata->>'size','') ~ '^[0-9]+$'
          then (o.metadata->>'size')::numeric between 1 and 3145728 else false end)
        or not coalesce(o.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp','image/avif'),false))
  ) then raise exception 'native_asset_adoption_invalid_existing_object'; end if;
  if (select count(*) from storage.objects where bucket_id='site-studio-assets-private')>150
    or exists(select 1 from storage.objects where bucket_id='site-studio-assets-private' group by owner_id having count(*)>12)
  then raise exception 'native_asset_adoption_capacity_exceeded'; end if;
end;
$guard$;

-- Count every distinct issued upload path, even failed or detached images.
-- Never reclaim reservations automatically: a transfer may still be in flight.
-- 150 x 3 MiB = 450 MiB, 12 slots per owner = 36 MiB maximum per owner.
create table private.native_site_asset_quota (
  singleton boolean primary key default true check (singleton),
  reserved_count integer not null default 0 check (reserved_count between 0 and 150)
);
insert into private.native_site_asset_quota(singleton) values(true);
create table private.native_site_asset_reservations (
  object_path text primary key,
  owner_user_id uuid not null,
  created_at timestamptz not null default now(),
  check (object_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/ast_[A-Za-z0-9_-]{8,80}$')
);
-- Seed private application reservations only, never modify storage metadata.
insert into private.native_site_asset_reservations(object_path,owner_user_id)
select o.name,p.owner_user_id from storage.objects o
join public.site_projects p on p.id::text=split_part(o.name,'/',1)
where o.bucket_id='site-studio-assets-private';
update private.native_site_asset_quota
set reserved_count=(select count(*) from private.native_site_asset_reservations)
where singleton;
create index native_site_asset_reservations_owner_idx on private.native_site_asset_reservations(owner_user_id);
alter table private.native_site_asset_quota enable row level security;
alter table private.native_site_asset_quota force row level security;
alter table private.native_site_asset_reservations enable row level security;
alter table private.native_site_asset_reservations force row level security;
revoke all on private.native_site_asset_quota,private.native_site_asset_reservations from public,anon,authenticated,service_role;

create function public.reserve_native_site_asset_upload(p_project_id uuid,p_asset_id text)
returns text
language plpgsql volatile security definer set search_path=''
as $fn$
declare
  v_user uuid := auth.uid();
  v_path text;
  v_used integer;
  v_existing uuid;
begin
  if v_user is null or p_project_id is null or p_asset_id is null
    or p_asset_id !~ '^ast_[A-Za-z0-9_-]{8,80}$'
    or not private.is_active_account_for_write()
    or not exists(select 1 from public.site_projects where id=p_project_id and owner_user_id=v_user)
  then raise exception 'native_asset_upload_not_authorized' using errcode='42501'; end if;
  v_path := p_project_id::text || '/' || p_asset_id;
  -- A single updated row serializes every allocation. At REPEATABLE READ,
  -- a concurrent update results in serialization failure instead of overbooking.
  select reserved_count into strict v_used from private.native_site_asset_quota where singleton for update;
  select owner_user_id into v_existing from private.native_site_asset_reservations where object_path=v_path;
  if found then
    if v_existing is distinct from v_user then raise exception 'native_asset_upload_not_authorized' using errcode='42501'; end if;
    return v_path;
  end if;
  if v_used >= 150 then raise exception 'native_asset_platform_capacity_reached' using errcode='P0001'; end if;
  if (select count(*) from private.native_site_asset_reservations where owner_user_id=v_user) >= 12
  then raise exception 'native_asset_account_capacity_reached' using errcode='P0001'; end if;
  insert into private.native_site_asset_reservations(object_path,owner_user_id) values(v_path,v_user);
  update private.native_site_asset_quota set reserved_count=reserved_count+1 where singleton;
  return v_path;
end;
$fn$;
revoke all on function public.reserve_native_site_asset_upload(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.reserve_native_site_asset_upload(uuid,text) to authenticated;

-- Boolean lookup exposes no other user's reservation data.
create function private.native_site_asset_upload_reserved(p_path text)
returns boolean language sql stable security definer set search_path=''
as $fn$
 select auth.uid() is not null and exists(
   select 1 from private.native_site_asset_reservations
   where object_path=p_path and owner_user_id=auth.uid()
 );
$fn$;
revoke all on function private.native_site_asset_upload_reserved(text) from public,anon,authenticated,service_role;
grant execute on function private.native_site_asset_upload_reserved(text) to authenticated;

-- Restrictive AND gate, preserving all existing owner/path/active-account checks.
-- Allow only normal POST uploads, not signed-upload minting, copy or multipart.
create policy "site studio native quota upload restriction" on storage.objects
as restrictive for insert to authenticated
with check (
 bucket_id <> 'site-studio-assets-private' or
 (storage.allow_only_operation('object.upload') and private.native_site_asset_upload_reserved(name))
);
do $adopt_verify$
begin
 if (select reserved_count from private.native_site_asset_quota where singleton)
    is distinct from (select count(*)::integer from storage.objects where bucket_id='site-studio-assets-private')
 or exists (
  select 1 from storage.objects o
  left join private.native_site_asset_reservations r on r.object_path=o.name
  where o.bucket_id='site-studio-assets-private' and (r.object_path is null or r.owner_user_id::text is distinct from o.owner_id)
 ) then raise exception 'native_asset_adoption_postcondition_failed'; end if;
end;
$adopt_verify$;
commit;
