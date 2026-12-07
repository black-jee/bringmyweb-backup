\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema private;
create schema storage;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function storage.allow_only_operation(expected text) returns boolean language sql stable as $$select coalesce(current_setting('storage.operation',true)=expected,false)$$;
create function private.is_active_account_for_write() returns boolean language sql stable as $$select coalesce(current_setting('fixture.active',true),'')='yes'$$;
grant usage on schema auth,private,storage to authenticated,anon;
create table public.site_projects(id uuid primary key,owner_user_id uuid not null);
grant select on public.site_projects to authenticated;
insert into public.site_projects values
('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
('22222222-2222-4222-8222-222222222222','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
create table storage.buckets(id text primary key,public boolean,file_size_limit bigint,allowed_mime_types text[]);
insert into storage.buckets values ('site-studio-assets-private',false,3145728,array['image/jpeg','image/png','image/webp','image/avif']);
create table storage.objects(bucket_id text,name text,owner_id text,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant select,insert,update,delete on storage.objects to authenticated,anon;
create policy "site studio private asset owner upload" on storage.objects for insert to authenticated with check (
 bucket_id='site-studio-assets-private' and owner_id=auth.uid()::text and private.is_active_account_for_write()
 and exists(select 1 from public.site_projects where id::text=split_part(objects.name,'/',1) and owner_user_id=auth.uid())
);
create policy "site studio private asset owner read" on storage.objects for select to authenticated using(owner_id=auth.uid()::text);
\ir ../../supabase/proposals/native-site-asset-upload-quota.sql
set role authenticated;
set request.jwt.claim.sub='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set fixture.active='yes';
set storage.operation='object.upload';
do $$
declare p text;
begin
  begin
    insert into storage.objects values('site-studio-assets-private','11111111-1111-4111-8111-111111111111/ast_noreserve','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    raise exception 'unexpected upload';
  exception when insufficient_privilege then null; end;
  begin
    perform public.reserve_native_site_asset_upload('22222222-2222-4222-8222-222222222222','ast_crossowner');
    raise exception 'unexpected cross-owner reservation';
  exception when insufficient_privilege then null; end;
  perform set_config('fixture.active','no',false);
  begin
    perform public.reserve_native_site_asset_upload('11111111-1111-4111-8111-111111111111','ast_inactive');
    raise exception 'unexpected inactive reservation';
  exception when insufficient_privilege then null; end;
  perform set_config('fixture.active','yes',false);
  p:=public.reserve_native_site_asset_upload('11111111-1111-4111-8111-111111111111','ast_image0001');
  if p <> '11111111-1111-4111-8111-111111111111/ast_image0001' then raise exception 'wrong path'; end if;
  if public.reserve_native_site_asset_upload('11111111-1111-4111-8111-111111111111','ast_image0001')<>p then raise exception 'retry mismatch'; end if;
  perform set_config('storage.operation','object.upload_sign',false);
  begin
    insert into storage.objects values('site-studio-assets-private',p,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    raise exception 'unexpected signed upload authorization';
  exception when insufficient_privilege then null; end;
  perform set_config('storage.operation','object.upload',false);
  insert into storage.objects values('site-studio-assets-private',p,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  if not exists(select 1 from storage.objects where name=p) then raise exception 'missing own read'; end if;
  update storage.objects set name='unexpected' where name=p;
  if found then raise exception 'unexpected update'; end if;
  delete from storage.objects where name=p;
  if found then raise exception 'unexpected delete'; end if;
  for i in 2..12 loop
    perform public.reserve_native_site_asset_upload('11111111-1111-4111-8111-111111111111','ast_image'||lpad(i::text,4,'0'));
  end loop;
  begin
    perform public.reserve_native_site_asset_upload('11111111-1111-4111-8111-111111111111','ast_image0013');
    raise exception 'unexpected 13th reservation';
  exception when raise_exception then
    if sqlerrm <> 'native_asset_account_capacity_reached' then raise; end if;
  end;
  begin
    update private.native_site_asset_quota set reserved_count=0;
    raise exception 'unexpected direct quota write';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$begin
  if (select reserved_count from private.native_site_asset_quota)<>12 or
     (select count(*) from private.native_site_asset_reservations)<>12 then raise exception 'quota drift'; end if;
  if has_function_privilege('anon','public.reserve_native_site_asset_upload(uuid,text)','execute')
    or has_function_privilege('service_role','public.reserve_native_site_asset_upload(uuid,text)','execute')
  then raise exception 'unexpected privilege'; end if;
end$$;
-- Seed synthetic historic reservations in the disposable database only, with
-- distinct owners and paths, to put the singleton one below the global limit.
insert into private.native_site_asset_reservations(object_path,owner_user_id)
select '33333333-3333-4333-8333-333333333333/ast_fixture'||lpad(i::text,4,'0'),
       ('cccccccc-cccc-4ccc-8ccc-'||lpad(i::text,12,'0'))::uuid
from generate_series(1,137)i;
update private.native_site_asset_quota set reserved_count=149;
-- Leave 149 reservations for two parallel connections in the next step.
select 'PASS native quota isolated authorization, owner quota and retry';
