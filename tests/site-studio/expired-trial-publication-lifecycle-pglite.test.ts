import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("the production expiry worker pauses a trial and preserves its exact publication/version for recovery", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key);
      create table private.account_deletion_jobs(user_id uuid primary key);
      create table public.site_projects(
        id uuid primary key,
        owner_user_id uuid not null,
        status text not null,
        updated_at timestamptz not null default now()
      );
      create table public.site_versions(
        id uuid primary key,
        project_id uuid not null,
        owner_user_id uuid not null,
        version_number integer not null,
        document jsonb not null
      );
      create table public.site_publications(
        project_id uuid primary key,
        version_id uuid not null,
        owner_user_id uuid not null,
        is_published boolean not null default false,
        published_at timestamptz not null,
        updated_at timestamptz not null default now()
      );
      create table public.site_billing_accounts(
        project_id uuid primary key,
        owner_user_id uuid not null,
        billing_status text not null,
        first_published_at timestamptz,
        trial_ends_at timestamptz,
        billing_plan_id text,
        razorpay_subscription_id text,
        last_payment_at timestamptz,
        billing_period_end timestamptz,
        grace_ends_at timestamptz,
        updated_at timestamptz not null default now()
      );
    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql", import.meta.url),
    );
    const match = migration.match(
      /create or replace function public\.expire_site_publication_entitlements\([\s\S]*?\$function\$\s*;/i,
    );
    assert.ok(match, "must load the actual expiry worker definition from its migration");
    await db.query("insert into auth.users(id) values ($1::uuid)", ["11111111-1111-4111-8111-111111111111"]);
    await db.exec(match[0]);

    const projectId = "22222222-2222-4222-8222-222222222222";
    const ownerId = "11111111-1111-4111-8111-111111111111";
    const versionId = "33333333-3333-4333-8333-333333333333";
    const publishedAt = "2026-11-28T10:00:00.000Z";
    const trialStartedAt = "2026-11-28T10:00:00.000Z";
    const trialEndsAt = "2026-11-29T10:00:00.000Z";
    const expiryNow = "2026-11-29T10:00:01.000Z";

    await db.query(
      "insert into public.site_projects(id,owner_user_id,status) values ($1::uuid,$2::uuid,'published')",
      [projectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,document) values ($1::uuid,$2::uuid,$3::uuid,7,$4::jsonb)",
      [versionId, projectId, ownerId, JSON.stringify({ title: "original trial publication" })],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,true,$4::timestamptz)",
      [projectId, versionId, ownerId, publishedAt],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'trialing',$3::timestamptz,$4::timestamptz)",
      [projectId, ownerId, trialStartedAt, trialEndsAt],
    );

    const expired = await db.query(
      "select public.expire_site_publication_entitlements($1::timestamptz,10) as paused",
      [expiryNow],
    );
    assert.equal(expired.rows[0].paused, 1);

    const snapshot = (await db.query(
      `select b.billing_status,p.status as project_status,
              pub.is_published,pub.project_id,pub.version_id,pub.published_at,
              v.version_number,v.document,
              (select count(*) from public.site_versions all_versions
                where all_versions.project_id=p.id
                  and all_versions.owner_user_id=p.owner_user_id) as version_count
         from public.site_billing_accounts b
         join public.site_projects p on p.id=b.project_id
         join public.site_publications pub on pub.project_id=p.id
         join public.site_versions v on v.id=pub.version_id
        where b.project_id=$1::uuid`,
      [projectId],
    )).rows[0];

    assert.equal(snapshot.billing_status, "paused");
    assert.equal(snapshot.project_status, "draft");
    assert.equal(snapshot.is_published, false);
    assert.equal(snapshot.project_id, projectId);
    assert.equal(snapshot.version_id, versionId);
    assert.equal(new Date(snapshot.published_at).toISOString(), publishedAt);
    assert.equal(snapshot.version_number, 7);
    assert.equal(Number(snapshot.version_count), 1, "expiry must not create a replacement version");
    assert.deepEqual(snapshot.document, { title: "original trial publication" });

    const repeated = await db.query(
      "select public.expire_site_publication_entitlements($1::timestamptz,10) as paused",
      ["2026-11-29T10:05:00.000Z"],
    );
    assert.equal(repeated.rows[0].paused, 0, "expiry retry does not create another transition");

    const afterRetry = (await db.query(
      `select pub.project_id,pub.version_id,pub.published_at,v.version_number,
              (select count(*) from public.site_versions all_versions
                where all_versions.project_id=pub.project_id
                  and all_versions.owner_user_id=pub.owner_user_id) as version_count
         from public.site_publications pub
         join public.site_versions v on v.id=pub.version_id
        where pub.project_id=$1::uuid`,
      [projectId],
    )).rows[0];
    assert.equal(afterRetry.version_id, versionId);
    assert.equal(new Date(afterRetry.published_at).toISOString(), publishedAt);
    assert.equal(afterRetry.version_number, 7);
    assert.equal(Number(afterRetry.version_count), 1, "expiry retry must not create another version");
  } finally {
    await db.close();
  }
});
