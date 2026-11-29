-- End-to-end SQL recovery test for the two Site Studio Storage buckets.
-- All rows are synthetic and the test transaction is rolled back.
begin;
select no_plan();

do $setup$
begin
  insert into auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'authenticated', 'authenticated',
    'storage-recovery-fixture@example.invalid', '', now(),
    '{}'::jsonb, '{}'::jsonb, now(), now()
  );

  insert into public.site_projects(id, owner_user_id, name, slug, status)
  values (
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2',
    'a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1',
    'Storage recovery fixture', 'storage-recovery-fixture', 'draft'
  );

  insert into storage.objects(bucket_id, name)
  values
    ('site-studio-assets', 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp'),
    ('site-studio-assets-private', 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp');
end;
$setup$;

select set_config('request.jwt.claim.role','service_role',true);
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select is(
  public.prepare_account_deletion('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  '{}'::text[],
  'deletion preparation persists the private payment-evidence manifest'
);

select is(
  public.prepare_site_asset_deletion('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  array[
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp',
    'private:b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp'
  ]::text[],
  'preparation returns owner-scoped objects from both Site Studio buckets'
);

select is(
  (select site_asset_paths from private.account_deletion_jobs
   where user_id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  array[
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp',
    'private:b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp'
  ]::text[],
  'both Storage manifests are durably stored before Auth deletion'
);

-- Simulate the trusted Edge Function confirming Storage removal before Auth deletion.
delete from storage.objects
where bucket_id in ('site-studio-assets','site-studio-assets-private')
  and name like 'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/%';

delete from auth.users where id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1';

select ok(not exists(
  select 1 from public.site_projects
  where id='b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2'
), 'Auth deletion cascades the ordinary Site Studio project row');

select is(
  public.resume_account_deletion_storage('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1')->'site_asset_paths',
  to_jsonb(array[
    'b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/public.webp',
    'private:b8e7c9c3-5a0c-4e83-b5e0-4e8c2d0f72b2/private.webp'
  ]::text[]),
  'retry after Auth removal resumes the persisted Storage manifest without project rows'
);

select is(
  public.complete_account_deletion_storage('a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'),
  true,
  'completion barrier clears only after Auth identity absence is confirmed'
);

select ok(not exists(
  select 1 from private.account_deletion_jobs
  where user_id='a7f6b8b2-4f9b-4d72-a4df-3d7b1c9e61a1'
), 'successful completion removes the durable deletion job');

select * from finish();
rollback;
