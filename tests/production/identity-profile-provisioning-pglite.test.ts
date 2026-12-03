import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("Production identity baseline provisions least-privilege member profiles from Auth inserts", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      -- Supabase-managed auth schema is available to API roles; model that
      -- platform grant in the isolated PostgreSQL contract harness.
      grant usage on schema auth to anon, authenticated, service_role;
      create schema storage;
      create table storage.buckets (
        id text primary key,
        name text not null,
        public boolean not null,
        file_size_limit bigint,
        allowed_mime_types text[]
      );
      create table storage.objects (
        id uuid primary key default gen_random_uuid(),
        bucket_id text not null,
        name text not null,
        owner_id text
      );
      alter table storage.objects enable row level security;
      alter table storage.objects force row level security;
      grant usage on schema storage to anon, authenticated;
      grant select, insert, update, delete on storage.objects to anon, authenticated;
      create table auth.users (
        id uuid primary key,
        email text,
        banned_until timestamptz,
        raw_app_meta_data jsonb not null default '{}'::jsonb,
        raw_user_meta_data jsonb not null default '{}'::jsonb
      );
      create function auth.uid()
      returns uuid
      language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    `);

    const baseline = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/001_identity.sql", import.meta.url),
    );
    await db.exec(baseline);

    const accountState = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/002_account_state.sql", import.meta.url),
    );
    await db.exec(accountState);

    const siteCore = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/003_site_studio_core.sql", import.meta.url),
    );
    await db.exec(siteCore);

    const activePackages = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/004_active_package_releases.sql", import.meta.url),
    );
    await db.exec(activePackages);

    const ownerAccess = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/005_owner_access_and_publication_rpcs.sql", import.meta.url),
    );
    await db.exec(ownerAccess);

    const immutableVersions = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/006_immutable_versions_and_unpublish.sql", import.meta.url),
    );
    await db.exec(immutableVersions);

    const privateStorage = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/007_private_site_asset_storage.sql", import.meta.url),
    );
    await db.exec(privateStorage);

    const assetBudgets = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/008_public_asset_proxy_budgets.sql", import.meta.url),
    );
    await db.exec(assetBudgets);

    const billingRecords = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/009_billing_entitlement_records.sql", import.meta.url),
    );
    await db.exec(billingRecords);

    const assetReleaseSettings = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/010_private_asset_release_settings.sql", import.meta.url),
    );
    await db.exec(assetReleaseSettings);

    const publicAssetEntitlement = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/011_public_site_asset_entitlement.sql", import.meta.url),
    );
    await db.exec(publicAssetEntitlement);

    const entitlementAcl = await db.query(`
      select
        has_function_privilege('anon','public.site_project_has_public_entitlement(uuid)','execute') as anon_execute,
        has_function_privilege('authenticated','public.site_project_has_public_entitlement(uuid)','execute') as member_execute,
        has_function_privilege('service_role','public.site_project_has_public_entitlement(uuid)','execute') as service_execute
    `);
    assert.deepEqual(entitlementAcl.rows[0], {
      anon_execute: false,
      member_execute: false,
      service_execute: true,
    });

    const releaseDefaults = await db.query(`
      select public_enforcement_enabled, private_asset_delivery_enabled, preview_publishing_enabled
      from private.site_asset_release_settings where singleton = true
    `);
    assert.deepEqual(releaseDefaults.rows[0], {
      public_enforcement_enabled: false,
      private_asset_delivery_enabled: false,
      preview_publishing_enabled: false,
    });
    assert.deepEqual(
      (await db.query("select public.site_public_asset_delivery_is_enabled() as enabled")).rows[0],
      { enabled: false },
    );
    assert.deepEqual(
      (await db.query("select private.site_preview_publishing_release_ready() as ready")).rows[0],
      { ready: false },
    );
    const assetReleaseAcl = await db.query(`
      select
        has_table_privilege('anon','private.site_asset_release_settings','select') as anon_read,
        has_table_privilege('authenticated','private.site_asset_release_settings','select') as member_read,
        has_table_privilege('service_role','private.site_asset_release_settings','select') as service_read,
        has_function_privilege('anon','public.site_public_asset_delivery_is_enabled()','execute') as anon_execute,
        has_function_privilege('authenticated','public.site_public_asset_delivery_is_enabled()','execute') as member_execute,
        has_function_privilege('service_role','public.site_public_asset_delivery_is_enabled()','execute') as service_execute
    `);
    assert.deepEqual(assetReleaseAcl.rows[0], {
      anon_read: false,
      member_read: false,
      service_read: false,
      anon_execute: false,
      member_execute: false,
      service_execute: true,
    });
    await db.query(`
      update private.site_asset_release_settings
         set private_asset_delivery_enabled = true,
             preview_publishing_enabled = true
       where singleton = true
    `);
    assert.deepEqual(
      (await db.query("select public.site_public_asset_delivery_is_enabled() as enabled")).rows[0],
      { enabled: true },
    );
    assert.deepEqual(
      (await db.query("select private.site_preview_publishing_release_ready() as ready")).rows[0],
      { ready: true },
    );
    await db.exec("set role service_role");
    assert.deepEqual(
      (await db.query("select public.site_public_asset_delivery_is_enabled() as enabled")).rows[0],
      { enabled: true },
    );
    await db.exec("reset role");
    await db.exec("set role anon");
    await assert.rejects(
      db.query("select public.site_public_asset_delivery_is_enabled()"),
      /permission denied/i,
    );
    await db.exec("reset role");
    await db.query(`
      update storage.buckets set public = true
       where id = 'site-studio-assets-private'
    `);
    assert.deepEqual(
      (await db.query("select public.site_public_asset_delivery_is_enabled() as enabled")).rows[0],
      { enabled: false },
    );
    await db.query(`
      update storage.buckets
         set public = false, file_size_limit = 3145728,
             allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif']::text[]
       where id = 'site-studio-assets-private'
    `);
    assert.deepEqual(
      (await db.query("select public.site_public_asset_delivery_is_enabled() as enabled")).rows[0],
      { enabled: true },
    );

    const firstUser = "11111111-1111-4111-8111-111111111111";
    const secondUser = "22222222-2222-4222-8222-222222222222";
    const longNameUser = "33333333-3333-4333-8333-333333333333";
    const suspendedUser = "44444444-4444-4444-8444-444444444444";
    const bannedUser = "55555555-5555-4555-8555-555555555555";

    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values ($1::uuid,$2,$3::jsonb)",
      [firstUser, "alice@example.com", JSON.stringify({
        display_name: "Alice",
        platform_role: "owner",
        role: "owner",
        is_admin: true
      })],
    );
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values ($1::uuid,$2,$3::jsonb)",
      [secondUser, "bob@example.com", JSON.stringify({ full_name: "Bob Builder" })],
    );
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values ($1::uuid,$2,$3::jsonb)",
      [longNameUser, "long@example.com", JSON.stringify({ display_name: "X".repeat(120) })],
    );
    await db.query(
      "insert into auth.users(id,email,raw_app_meta_data) values ($1::uuid,$2,$3::jsonb)",
      [suspendedUser, "suspended@example.com", JSON.stringify({ account_suspended: true })],
    );
    await db.query(
      "insert into auth.users(id,email,banned_until) values ($1::uuid,$2,now() + interval '1 day')",
      [bannedUser, "banned@example.com"],
    );

    const profiles = await db.query(
      "select id::text,display_name,platform_role from public.profiles order by id",
    );
    assert.deepEqual(profiles.rows, [
      { id: firstUser, display_name: "Alice", platform_role: "member" },
      { id: secondUser, display_name: "Bob Builder", platform_role: "member" },
      { id: longNameUser, display_name: "X".repeat(80), platform_role: "member" },
      { id: suspendedUser, display_name: "suspended", platform_role: "member" },
      { id: bannedUser, display_name: "banned", platform_role: "member" },
    ]);

    const grants = await db.query(`
      select
        has_table_privilege('anon','public.profiles','select') as anon_select,
        has_table_privilege('authenticated','public.profiles','select') as member_select,
        has_table_privilege('authenticated','public.profiles','insert') as member_insert,
        has_table_privilege('authenticated','public.profiles','update') as member_update,
        has_function_privilege('anon','private.provision_site_studio_profile()','execute') as anon_execute,
        has_function_privilege('authenticated','private.provision_site_studio_profile()','execute') as member_execute
    `);
    assert.deepEqual(grants.rows[0], {
      anon_select: false,
      member_select: true,
      member_insert: false,
      member_update: false,
      anon_execute: false,
      member_execute: false,
    });

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [firstUser]);
    const ownProfile = await db.query("select id::text,display_name from public.profiles order by id");
    assert.deepEqual(ownProfile.rows, [{ id: firstUser, display_name: "Alice" }]);
    const activeBeforeDeletion = await db.query(`
      select private.is_active_account() as active,
             private.is_active_account_for_write() as writable
    `);
    assert.deepEqual(activeBeforeDeletion.rows[0], { active: true, writable: true });
    await db.exec("reset role");

    await db.query(
      "insert into private.account_deletion_jobs(user_id,object_paths,site_asset_paths) values ($1::uuid,$2::text[],$3::text[])",
      [firstUser, ["payment-evidence/a.pdf"], ["private/site/image.png"]],
    );

    await db.exec("set role authenticated");
    const active = await db.query(`
      select private.is_active_account() as active,
             private.is_active_account_for_write() as writable
    `);
    assert.deepEqual(active.rows[0], { active: false, writable: false });
    await db.exec("reset role");

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [suspendedUser]);
    const suspended = await db.query("select private.is_active_account() as active");
    assert.deepEqual(suspended.rows[0], { active: false });
    await db.exec("reset role");

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [bannedUser]);
    const banned = await db.query("select private.is_active_account() as active");
    assert.deepEqual(banned.rows[0], { active: false });
    await db.exec("reset role");

    const packageRows = await db.query(
      "select package_id,package_version,schema_version,is_active from public.site_package_releases order by package_id",
    );
    assert.deepEqual(packageRows.rows, [
      { package_id: "tpl_dimw_universal_business_v1", package_version: "1.0.0", schema_version: 1, is_active: true },
      { package_id: "tpl_leadflow_digital_agency_v1", package_version: "1.0.0", schema_version: 1, is_active: true },
    ]);

    // Owner RPCs run as an authenticated caller, but table DML remains unavailable.
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [longNameUser]);
    const created = await db.query(
      "select * from public.create_site_draft($1,$2,$3,$4,$5::jsonb)",
      ["RPC Site", "tpl_dimw_universal_business_v1", "1.0.0", 1, JSON.stringify({ hero: "Welcome" })],
    );
    assert.equal(created.rows.length, 1);
    assert.equal(created.rows[0].revision, 1);

    await db.exec("reset role");
    const bucket = await db.query(
      "select id,public,file_size_limit,allowed_mime_types from storage.buckets where id='site-studio-assets-private'",
    );
    assert.deepEqual(bucket.rows[0], {
      id: "site-studio-assets-private",
      public: false,
      file_size_limit: 3145728,
      allowed_mime_types: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    });
    await db.exec("set role authenticated");
    const ownAssetPath = created.rows[0].project_id + "/ast_12345678";
    await db.query(
      "insert into storage.objects(bucket_id,name,owner_id) values ('site-studio-assets-private',$1,$2)",
      [ownAssetPath, longNameUser],
    );
    const ownAssetRead = await db.query(
      "select name from storage.objects where bucket_id='site-studio-assets-private'",
    );
    assert.deepEqual(ownAssetRead.rows, [{ name: ownAssetPath }]);
    await assert.rejects(
      db.query(
        "insert into storage.objects(bucket_id,name,owner_id) values ('site-studio-assets-private',$1,$2)",
        [created.rows[0].project_id + "/ast_crossowner1", secondUser],
      ),
      /row-level security/i,
    );
    await db.query("update storage.objects set name='tampered' where name=$1", [ownAssetPath]);
    await db.query("delete from storage.objects where name=$1", [ownAssetPath]);
    const afterDeniedMutations = await db.query(
      "select name from storage.objects where bucket_id='site-studio-assets-private'",
    );
    assert.deepEqual(afterDeniedMutations.rows, [{ name: ownAssetPath }]);
    const budgetAcl = await db.query(`
      select
        has_table_privilege('anon','private.site_public_asset_budget_windows','select') as anon_read,
        has_table_privilege('authenticated','private.site_public_asset_budget_windows','select') as member_read,
        has_table_privilege('service_role','private.site_public_asset_budget_windows','select') as service_read,
        has_function_privilege('anon','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','execute') as anon_execute,
        has_function_privilege('authenticated','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','execute') as member_execute,
        has_function_privilege('service_role','public.reserve_site_public_asset_request_budget(uuid,integer,integer)','execute') as service_execute
    `);
    assert.deepEqual(budgetAcl.rows[0], {
      anon_read: false,
      member_read: false,
      service_read: false,
      anon_execute: false,
      member_execute: false,
      service_execute: true,
    });

    await db.exec("set role service_role");
    const budgetProjectA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const budgetProjectB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const budgetProjectC = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const firstRequest = await db.query(
      "select public.reserve_site_public_asset_request_budget($1::uuid,1,2) as reserved",
      [budgetProjectA],
    );
    assert.equal(firstRequest.rows[0].reserved, true);
    const projectLimited = await db.query(
      "select public.reserve_site_public_asset_request_budget($1::uuid,1,2) as reserved",
      [budgetProjectA],
    );
    assert.equal(projectLimited.rows[0].reserved, false);
    const secondProjectRequest = await db.query(
      "select public.reserve_site_public_asset_request_budget($1::uuid,1,2) as reserved",
      [budgetProjectB],
    );
    assert.equal(secondProjectRequest.rows[0].reserved, true);
    const globalLimited = await db.query(
      "select public.reserve_site_public_asset_request_budget($1::uuid,1,2) as reserved",
      [budgetProjectC],
    );
    assert.equal(globalLimited.rows[0].reserved, false);

    const firstBytes = await db.query(
      "select public.reserve_site_public_asset_bytes($1::uuid,60,100,100) as reserved",
      [budgetProjectA],
    );
    assert.equal(firstBytes.rows[0].reserved, true);
    const byteLimited = await db.query(
      "select public.reserve_site_public_asset_bytes($1::uuid,50,100,100) as reserved",
      [budgetProjectA],
    );
    assert.equal(byteLimited.rows[0].reserved, false);
    await assert.rejects(
      db.query("select public.reserve_site_public_asset_bytes($1::uuid,5242881,10000000,10000000)", [budgetProjectA]),
      /invalid_site_public_asset_byte_parameters/i,
    );
    await db.exec("reset role");

    await db.exec("set role authenticated");
    await assert.rejects(
      db.query("select * from private.site_public_asset_budget_windows"),
      /permission denied/i,
    );
    await assert.rejects(
      db.query("select public.reserve_site_public_asset_request_budget($1::uuid,1,1)", [budgetProjectA]),
      /permission denied/i,
    );
    await db.exec("reset role");

    const billingAcl = await db.query(`
      select
        has_table_privilege('anon','public.site_billing_accounts','select') as anon_read,
        has_table_privilege('authenticated','public.site_billing_accounts','select') as member_read,
        has_table_privilege('authenticated','public.site_billing_accounts','insert') as member_insert,
        has_table_privilege('authenticated','public.site_billing_accounts','update') as member_update,
        has_table_privilege('authenticated','public.site_billing_accounts','delete') as member_delete
    `);
    assert.deepEqual(billingAcl.rows[0], {
      anon_read: false,
      member_read: true,
      member_insert: false,
      member_update: false,
      member_delete: false,
    });

    const billingProject = created.rows[0].project_id;
    await db.query(
      `insert into public.site_billing_accounts
        (project_id,owner_user_id,billing_status,first_published_at,trial_ends_at)
       values ($1,$2,'trialing',now(),now()+interval '24 hours')`,
      [billingProject,longNameUser],
    );
    await db.exec("set role authenticated");
    await db.exec(`select set_config('request.jwt.claim.sub','${longNameUser}',false)`);
    const ownerBilling = await db.query(
      "select project_id,billing_status from public.site_billing_accounts where project_id=$1",
      [billingProject],
    );
    assert.equal(ownerBilling.rows.length,1);
    await db.exec(`select set_config('request.jwt.claim.sub','${secondUser}',false)`);
    const otherBilling = await db.query(
      "select project_id from public.site_billing_accounts where project_id=$1",
      [billingProject],
    );
    assert.deepEqual(otherBilling.rows,[]);
    await assert.rejects(
      db.query("update public.site_billing_accounts set billing_status='paused' where project_id=$1",[billingProject]),
      /permission denied/i,
    );
    await db.exec("reset role");
    await db.exec(`select set_config('request.jwt.claim.sub','${longNameUser}',false)`);

    await assert.rejects(
      db.query(`insert into public.site_billing_accounts
        (project_id,owner_user_id,billing_status,first_published_at,trial_ends_at)
       values ($1,$2,'trialing',now(),now()+interval '23 hours')`,
       [created.rows[0].project_id,secondUser]),
      /violates foreign key|violates check constraint/i,
    );
    await assert.rejects(
      db.query(`insert into public.site_billing_accounts
        (project_id,owner_user_id,billing_status,amount_minor,billing_period_start,billing_period_end)
       values ($1,$2,'active',70000,now(),now()+interval '90 days')`,
       [created.rows[0].project_id,secondUser]),
      /violates foreign key|duplicate key|violates check constraint/i,
    );

    const loadedDraft = await db.query(
      "select * from public.load_site_draft($1::uuid)",
      [created.rows[0].site_draft_id],
    );
    assert.equal(loadedDraft.rows.length, 1);
    assert.equal(loadedDraft.rows[0].revision, 1);
    const nextRevision = await db.query(
      "select public.save_site_draft($1::uuid,1,$2,$3,$4,$5::jsonb) as revision",
      [created.rows[0].site_draft_id, "tpl_dimw_universal_business_v1", "1.0.0", 1, JSON.stringify({ hero: "Updated" })],
    );
    assert.equal(nextRevision.rows[0].revision, 2);
    await assert.rejects(
      db.query(
        "select public.save_site_draft($1::uuid,1,$2,$3,$4,$5::jsonb)",
        [created.rows[0].site_draft_id, "tpl_dimw_universal_business_v1", "1.0.0", 1, JSON.stringify({ hero: "Stale write" })],
      ),
      /revision conflict/i,
    );
    const published = await db.query(
      "select * from public.publish_site_version($1::uuid,2)",
      [created.rows[0].site_draft_id],
    );
    assert.equal(published.rows[0].version_number, 1);
    const publishedVersionId = published.rows[0].version_id;

    // Public asset delivery uses the public-site entitlement predicate. First
    // verify structural publication while billing enforcement is still disabled.
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: true },
    );
    await db.query(`
      update private.site_asset_release_settings
         set public_enforcement_enabled = true
       where singleton = true
    `);
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: true },
    );

    // A trial must be exactly 24 hours and still unexpired.
    await db.query(`
      update public.site_billing_accounts
         set first_published_at = now() - interval '48 hours',
             trial_ends_at = now() - interval '24 hours'
       where project_id = $1::uuid
    `, [created.rows[0].project_id]);
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: false },
    );

    // Restore a valid trial, then exercise paid and grace evidence requirements.
    await db.query(`
      update public.site_billing_accounts
         set first_published_at = now(),
             trial_ends_at = now() + interval '24 hours'
       where project_id = $1::uuid
    `, [created.rows[0].project_id]);
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: true },
    );
    await db.query(`
      update public.site_billing_accounts
         set billing_status = 'active',
             last_payment_at = now(),
             billing_period_start = now(),
             billing_period_end = now() + interval '30 days',
             razorpay_order_id = 'order_entitlement_test',
             razorpay_payment_id = 'pay_entitlement_test'
       where project_id = $1::uuid
    `, [created.rows[0].project_id]);
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: true },
    );
    await db.query(`
      update public.site_billing_accounts
         set razorpay_payment_id = null
       where project_id = $1::uuid
    `, [created.rows[0].project_id]);
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: false },
    );
    await db.query(`
      update public.site_billing_accounts
         set billing_status = 'grace',
             razorpay_payment_id = 'pay_entitlement_test',
             grace_ends_at = now() + interval '3 days'
       where project_id = $1::uuid
    `, [created.rows[0].project_id]);
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: true },
    );
    await db.query(`
      update public.site_billing_accounts
         set billing_status = 'paused'
       where project_id = $1::uuid
    `, [created.rows[0].project_id]);
    assert.deepEqual(
      (await db.query(
        "select public.site_project_has_public_entitlement($1::uuid) as entitled",
        [created.rows[0].project_id],
      )).rows[0],
      { entitled: false },
    );
    await db.query(`
      update public.site_billing_accounts
         set billing_status = 'trialing',
             first_published_at = now(),
             trial_ends_at = now() + interval '24 hours',
             last_payment_at = null,
             billing_period_start = null,
             billing_period_end = null,
             grace_ends_at = null,
             razorpay_order_id = null,
             razorpay_payment_id = null
       where project_id = $1::uuid
    `, [created.rows[0].project_id]);
    await db.exec("reset role");
    // Exercise the trigger itself as the database owner; authenticated callers
    // are stopped earlier by the absence of direct UPDATE/DELETE grants.
    await assert.rejects(
      db.query("update public.site_versions set document='{}'::jsonb where id=$1::uuid", [publishedVersionId]),
      /versions are immutable/i,
    );
    await assert.rejects(
      db.query("delete from public.site_versions where id=$1::uuid", [publishedVersionId]),
      /cannot be deleted directly/i,
    );

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [longNameUser]);
    const republished = await db.query(
      "select * from public.publish_site_version($1::uuid,2)",
      [created.rows[0].site_draft_id],
    );
    assert.equal(republished.rows[0].version_number, 2);
    assert.notEqual(republished.rows[0].version_id, publishedVersionId);
    const historyCount = await db.query(
      "select count(*)::int as count from public.site_versions where project_id=$1::uuid",
      [created.rows[0].project_id],
    );
    assert.equal(historyCount.rows[0].count, 2);

    const unpublished = await db.query(
      "select public.unpublish_site($1::uuid) as changed",
      [created.rows[0].project_id],
    );
    assert.equal(unpublished.rows[0].changed, true);

    await assert.rejects(
      db.query("insert into public.site_projects(owner_user_id,name,slug) values ($1::uuid,'Direct','direct-1234abcd')", [longNameUser]),
      /permission denied/i,
    );
    await db.exec("reset role");

    await db.exec("set role anon");
    const publicSite = await db.query(
      "select project_id::text,project_name,document,published_at from public.get_published_site($1)",
      [published.rows[0].slug],
    );
    assert.deepEqual(publicSite.rows, []);
    const anonStorageRead = await db.query(
      "select name from storage.objects where bucket_id='site-studio-assets-private'",
    );
    assert.deepEqual(anonStorageRead.rows, []);
    await assert.rejects(
      db.query(
        "insert into storage.objects(bucket_id,name,owner_id) values ('site-studio-assets-private','00000000-0000-4000-8000-000000000000/ast_anonymous1',null)",
      ),
      /row-level security/i,
    );

    await assert.rejects(
      db.query("select * from public.site_projects"),
      /permission denied/i,
    );
    await db.exec("reset role");

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [secondUser]);
    const otherOwnerRows = await db.query(
      "select id::text from public.site_projects where slug='rpc-site-1234abcd'",
    );
    assert.deepEqual(otherOwnerRows.rows, []);
    await assert.rejects(
      db.query(
        "insert into storage.objects(bucket_id,name,owner_id) values ('site-studio-assets-private',$1,$2)",
        [created.rows[0].project_id + "/ast_crossownr2", secondUser],
      ),
      /row-level security/i,
    );
    await db.exec("reset role");

    const packageId = "tpl_dimw_universal_business_v1";
    const projectId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const draftId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const versionId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const otherProjectId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const otherVersionId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug) values ($1::uuid,$2::uuid,'Alice site','alice-site-1234abcd')",
      [projectId, secondUser],
    );
    await db.query(
      "insert into public.site_drafts(id,project_id,owner_user_id,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,$4,'1.0.0',1,'{}'::jsonb)",
      [draftId, projectId, secondUser, packageId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,1,$4,'1.0.0',1,'{}'::jsonb)",
      [versionId, projectId, secondUser, packageId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id) values ($1::uuid,$2::uuid,$3::uuid)",
      [projectId, versionId, secondUser],
    );
    await db.query(
      "insert into public.site_enquiries(project_id,version_id,owner_user_id,sender_name,sender_email,message) values ($1::uuid,$2::uuid,$3::uuid,'Visitor','visitor@example.com','Hello')",
      [projectId, versionId, secondUser],
    );
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug) values ($1::uuid,$2::uuid,'Second site','second-site-1234abcd')",
      [otherProjectId, secondUser],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,1,$4,'1.0.0',1,'{}'::jsonb)",
      [otherVersionId, otherProjectId, secondUser, packageId],
    );

    await assert.rejects(
      db.query(
        "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3,'1.0.0',1,'{}'::jsonb)",
        [otherProjectId, firstUser, packageId],
      ),
      /foreign key/i,
    );
    await assert.rejects(
      db.query(
        "insert into public.site_publications(project_id,version_id,owner_user_id) values ($1::uuid,$2::uuid,$3::uuid)",
        [otherProjectId, otherVersionId, firstUser],
      ),
      /foreign key/i,
    );

    const coreSecurity = await db.query(`
      select
        has_table_privilege('anon','public.site_projects','select') as anon_read,
        has_table_privilege('authenticated','public.site_projects','select') as member_read,
        has_table_privilege('service_role','public.site_projects','select') as service_read,
        (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.site_projects'::regclass) as projects_rls,
        (select relrowsecurity and relforcerowsecurity from pg_class where oid='public.site_enquiries'::regclass) as enquiries_rls
    `);
    assert.deepEqual(coreSecurity.rows[0], {
      anon_read: false,
      member_read: true,
      service_read: false,
      projects_rls: true,
      enquiries_rls: true,
    });

    // Simulate the final Auth deletion only after the durable manifest exists.
    // Cascading project/version deletion must pass the immutable trigger while the
    // Storage object itself remains for the service-role cleanup/recovery phase.
    await db.query(
      "insert into private.account_deletion_jobs(user_id,object_paths,site_asset_paths) values ($1::uuid,'{}'::text[],$2::text[])",
      [longNameUser, [ownAssetPath]],
    );
    await db.query("delete from auth.users where id = $1::uuid", [longNameUser]);
    const cascadedVersions = await db.query(
      "select count(*)::int as count from public.site_versions where owner_user_id=$1::uuid",
      [longNameUser],
    );
    assert.equal(cascadedVersions.rows[0].count, 0);
    const retainedAsset = await db.query(
      "select name from storage.objects where name=$1",
      [ownAssetPath],
    );
    assert.deepEqual(retainedAsset.rows, [{ name: ownAssetPath }]);
    const deletionManifest = await db.query(
      "select site_asset_paths from private.account_deletion_jobs where user_id=$1::uuid",
      [longNameUser],
    );
    assert.deepEqual(deletionManifest.rows[0].site_asset_paths, [ownAssetPath]);
    await db.query("delete from auth.users where id = $1::uuid", [firstUser]);
    const durable = await db.query(
      "select user_id::text,object_paths,site_asset_paths from private.account_deletion_jobs where user_id=$1::uuid",
      [firstUser],
    );
    assert.deepEqual(durable.rows[0], {
      user_id: firstUser,
      object_paths: ["payment-evidence/a.pdf"],
      site_asset_paths: ["private/site/image.png"],
    });

    const accountGrants = await db.query(`
      select
        has_table_privilege('anon','private.account_deletion_jobs','select') as anon_read_job,
        has_table_privilege('authenticated','private.account_deletion_jobs','select') as member_read_job,
        has_table_privilege('service_role','private.account_deletion_jobs','select') as service_read_job,
        has_function_privilege('authenticated','private.is_active_account()','execute') as member_check_active,
        has_function_privilege('authenticated','private.is_active_account_for_write()','execute') as member_check_write,
        has_function_privilege('anon','private.is_active_account()','execute') as anon_check_active,
        has_function_privilege('service_role','private.is_active_account()','execute') as service_check_active
    `);
    assert.deepEqual(accountGrants.rows[0], {
      anon_read_job: false,
      member_read_job: false,
      service_read_job: false,
      member_check_active: true,
      member_check_write: true,
      anon_check_active: false,
      service_check_active: false,
    });

    const jobRls = await db.query(
      "select relrowsecurity,relforcerowsecurity from pg_class where oid='private.account_deletion_jobs'::regclass",
    );
    assert.deepEqual(jobRls.rows[0], { relrowsecurity: true, relforcerowsecurity: true });

    const rls = await db.query(
      "select relrowsecurity,relforcerowsecurity from pg_class where oid='public.profiles'::regclass",
    );
    assert.deepEqual(rls.rows[0], { relrowsecurity: true, relforcerowsecurity: true });
  } finally {
    await db.close();
  }
});
