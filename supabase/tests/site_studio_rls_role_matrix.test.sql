-- Execute actual RLS predicates as two different authenticated JWT subjects.
-- Fixtures are local-only and the whole test is rolled back.
begin;
select no_plan();

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('c9f8d0d4-6b1d-4f94-8c6f-5f9d3e1a83c4','authenticated','authenticated','rls-owner-a@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now()),
  ('d0a9e1e5-7c2e-4a05-9d70-6a0e4f2b94d5','authenticated','authenticated','rls-owner-b@example.invalid','',now(),'{}'::jsonb,'{}'::jsonb,now(),now());

insert into public.site_projects(id,owner_user_id,name,slug,status) values
  ('e1b0f2f6-8d3f-4b16-ae81-7b1f503ca5e6','c9f8d0d4-6b1d-4f94-8c6f-5f9d3e1a83c4','RLS owner A','rls-owner-a-fixture','draft'),
  ('f2c1a307-9e40-4c27-bf92-8c20514db6f7','d0a9e1e5-7c2e-4a05-9d70-6a0e4f2b94d5','RLS owner B','rls-owner-b-fixture','draft');

insert into storage.objects(bucket_id,name) values
  ('site-studio-assets-private','e1b0f2f6-8d3f-4b16-ae81-7b1f503ca5e6/a-private.webp'),
  ('site-studio-assets-private','f2c1a307-9e40-4c27-bf92-8c20514db6f7/b-private.webp');

set local role authenticated;
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claim.sub = 'c9f8d0d4-6b1d-4f94-8c6f-5f9d3e1a83c4';
set local request.jwt.claims = '{"sub":"c9f8d0d4-6b1d-4f94-8c6f-5f9d3e1a83c4","role":"authenticated"}';

do $owner_a$
declare
  visible_projects integer;
  visible_private_objects integer;
begin
  select count(*) into visible_projects
    from public.site_projects
   where id in (
     'e1b0f2f6-8d3f-4b16-ae81-7b1f503ca5e6',
     'f2c1a307-9e40-4c27-bf92-8c20514db6f7'
   );
  if visible_projects <> 1 then
    raise exception 'owner A RLS expected one own project, found %', visible_projects;
  end if;

  select count(*) into visible_private_objects
    from storage.objects
   where bucket_id='site-studio-assets-private'
     and name in (
       'e1b0f2f6-8d3f-4b16-ae81-7b1f503ca5e6/a-private.webp',
       'f2c1a307-9e40-4c27-bf92-8c20514db6f7/b-private.webp'
     );
  if visible_private_objects <> 1 then
    raise exception 'owner A Storage RLS expected one own private object, found %', visible_private_objects;
  end if;
end;
$owner_a$;

reset role;
select pass('authenticated owner A sees only their own project and private Storage object');

set local role authenticated;
set local request.jwt.claim.role = 'authenticated';
set local request.jwt.claim.sub = 'd0a9e1e5-7c2e-4a05-9d70-6a0e4f2b94d5';
set local request.jwt.claims = '{"sub":"d0a9e1e5-7c2e-4a05-9d70-6a0e4f2b94d5","role":"authenticated"}';

do $owner_b$
declare
  visible_projects integer;
  visible_private_objects integer;
begin
  select count(*) into visible_projects
    from public.site_projects
   where id in (
     'e1b0f2f6-8d3f-4b16-ae81-7b1f503ca5e6',
     'f2c1a307-9e40-4c27-bf92-8c20514db6f7'
   );
  if visible_projects <> 1 then
    raise exception 'owner B RLS expected one own project, found %', visible_projects;
  end if;

  select count(*) into visible_private_objects
    from storage.objects
   where bucket_id='site-studio-assets-private'
     and name in (
       'e1b0f2f6-8d3f-4b16-ae81-7b1f503ca5e6/a-private.webp',
       'f2c1a307-9e40-4c27-bf92-8c20514db6f7/b-private.webp'
     );
  if visible_private_objects <> 1 then
    raise exception 'owner B Storage RLS expected one own private object, found %', visible_private_objects;
  end if;
end;
$owner_b$;

reset role;
select pass('authenticated owner B sees only their own project and private Storage object');

select * from finish();
rollback;
