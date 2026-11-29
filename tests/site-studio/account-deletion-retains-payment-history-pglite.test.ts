import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("account deletion preserves Site Studio payment history and detaches Test Mode fixture", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;

      create table auth.users(id uuid primary key);
      create table public.site_projects(
        id uuid primary key,
        owner_user_id uuid not null references auth.users(id) on delete cascade
      );

      create table public.site_versions(
        id uuid primary key,
        project_id uuid not null references public.site_projects(id) on delete cascade,
        owner_user_id uuid not null references auth.users(id) on delete cascade
      );
      create table private.site_account_trial_claims(
        owner_user_id uuid primary key references auth.users(id) on delete restrict,
        claimed_project_id uuid not null references public.site_projects(id) on delete restrict,
        claimed_at timestamptz not null,
        trial_ends_at timestamptz not null
      );
      create table private.site_billing_agreements(
        id uuid primary key,
        project_id uuid not null references public.site_projects(id) on delete restrict,
        owner_user_id uuid not null,
        agreement_version text not null,
        agreement_sha256 text not null,
        amount_minor integer not null
      );
      create table private.site_publishing_orders(
        id uuid primary key,
        owner_user_id uuid not null references auth.users(id) on delete restrict,
        project_id uuid not null references public.site_projects(id) on delete restrict,
        status text not null
      );
      create table private.site_test_payment_orders(
        id uuid primary key,
        owner_user_id uuid not null references auth.users(id) on delete restrict,
        project_id uuid not null references public.site_projects(id) on delete restrict,
        provider_order_id text,
        provider_payment_id text,
        amount_minor integer,
        currency text,
        paid_at timestamptz,
        verification_status text,
        finalized_version_id uuid references public.site_versions(id) on delete restrict,
        finalized_published_at timestamptz,
        status text not null
      );
      create table private.site_test_payment_webhook_events(
        provider_event_id text primary key,
        order_id uuid not null references private.site_test_payment_orders(id) on delete restrict
      );
      create table private.site_test_payment_lane_settings(
        singleton boolean primary key check(singleton is true),
        enabled boolean not null,
        fixture_owner_user_id uuid references auth.users(id) on delete restrict,
        fixture_project_id uuid references public.site_projects(id) on delete restrict,
        check (
          (fixture_owner_user_id is null and fixture_project_id is null)
          or (fixture_owner_user_id is not null and fixture_project_id is not null)
        )
      );
      create table public.platform_finance_entries(
        id uuid primary key,
        recorded_by uuid not null references auth.users(id) on delete restrict,
        amount_paise integer not null
      );
    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261130050000_preserve_site_payment_history_on_account_deletion.sql", import.meta.url),
    );
    await db.exec(migration);

    const owner = "11111111-1111-4111-8111-111111111111";
    const project = "22222222-2222-4222-8222-222222222222";
    const agreement = "44444444-4444-4444-8444-444444444444";
    const publishingOrder = "55555555-5555-4555-8555-555555555555";
    const testOrder = "66666666-6666-4666-8666-666666666666";
    const version = "88888888-8888-4888-8888-888888888888";
    const financeEntry = "77777777-7777-4777-8777-777777777777";

    await db.query("insert into auth.users(id) values ($1::uuid)", [owner]);
    await db.query("insert into public.site_projects(id,owner_user_id) values ($1::uuid,$2::uuid)", [project, owner]);
    await db.query(
      "insert into private.site_account_trial_claims(owner_user_id,claimed_project_id,claimed_at,trial_ends_at) values ($1::uuid,$2::uuid,'2026-11-30T00:00:00Z','2026-12-01T00:00:00Z')",
      [owner, project],
    );
    await db.query(
      "insert into private.site_billing_agreements(id,project_id,owner_user_id,agreement_version,agreement_sha256,amount_minor) values ($1::uuid,$2::uuid,$3::uuid,'v1',$4,30000)",
      [agreement, project, owner, "a".repeat(64)],
    );
    await db.query(
      "insert into private.site_publishing_orders(id,owner_user_id,project_id,status) values ($1::uuid,$2::uuid,$3::uuid,'created')",
      [publishingOrder, owner, project],
    );
    await db.query("insert into public.site_versions(id,project_id,owner_user_id) values ($1::uuid,$2::uuid,$3::uuid)", [version, project, owner]);
    await db.query(
      "insert into private.site_test_payment_orders(id,owner_user_id,project_id,provider_order_id,provider_payment_id,amount_minor,currency,paid_at,verification_status,finalized_version_id,finalized_published_at,status) values ($1::uuid,$2::uuid,$3::uuid,'order_test123','pay_test123',30000,'INR','2026-11-30T00:00:00Z','verified',$4::uuid,'2026-11-30T00:00:00Z','paid')",
      [testOrder, owner, project, version],
    );
    await db.query(
      "insert into private.site_test_payment_webhook_events(provider_event_id,order_id) values ('evt-retained',$1::uuid)",
      [testOrder],
    );
    await db.query(
      "insert into private.site_test_payment_lane_settings(singleton,enabled,fixture_owner_user_id,fixture_project_id) values (true,true,$1::uuid,$2::uuid)",
      [owner, project],
    );
    await db.query(
      "insert into public.platform_finance_entries(id,recorded_by,amount_paise) values ($1::uuid,$2::uuid,10000)",
      [financeEntry, owner],
    );

    // Auth deletion cascades the live project. Historical rows must survive,
    // while the fixture pair is cleared before its project FK is checked.
    await db.query("delete from auth.users where id=$1::uuid", [owner]);

    assert.equal((await db.query("select count(*)::int count from auth.users where id=$1::uuid", [owner])).rows[0].count, 0);
    assert.equal((await db.query("select count(*)::int count from public.site_projects where id=$1::uuid", [project])).rows[0].count, 0);

    const trial = (await db.query("select owner_user_id::text,claimed_project_id::text from private.site_account_trial_claims")).rows[0];
    assert.equal(trial.owner_user_id, owner);
    assert.equal(trial.claimed_project_id, project);

    const retainedAgreement = (await db.query(
      "select project_id::text,owner_user_id::text,agreement_version,agreement_sha256,amount_minor from private.site_billing_agreements where id=$1::uuid",
      [agreement],
    )).rows[0];
    assert.deepEqual(retainedAgreement, {
      project_id: project,
      owner_user_id: owner,
      agreement_version: "v1",
      agreement_sha256: "a".repeat(64),
      amount_minor: 30000,
    });

    assert.equal((await db.query("select count(*)::int count from private.site_publishing_orders where id=$1::uuid", [publishingOrder])).rows[0].count, 1);
    const retainedOrder = (await db.query("select owner_user_id::text,project_id::text,provider_order_id,provider_payment_id,amount_minor,currency,paid_at::text,verification_status,finalized_version_id::text,finalized_published_at::text,status from private.site_test_payment_orders where id=$1::uuid", [testOrder])).rows[0];
    assert.equal(retainedOrder.owner_user_id, owner);
    assert.equal(retainedOrder.project_id, project);
    assert.equal(retainedOrder.provider_order_id, "order_test123");
    assert.equal(retainedOrder.provider_payment_id, "pay_test123");
    assert.equal(retainedOrder.amount_minor, 30000);
    assert.equal(retainedOrder.currency, "INR");
    assert.equal(retainedOrder.verification_status, "verified");
    assert.equal(retainedOrder.finalized_version_id, version, "finalized version UUID remains historical evidence");
    assert.equal(retainedOrder.status, "paid");
    assert.equal((await db.query("select count(*)::int count from public.site_versions where id=$1::uuid", [version])).rows[0].count, 0);
    assert.equal(
      (await db.query(
        "select e.provider_event_id,o.id::text order_id from private.site_test_payment_webhook_events e join private.site_test_payment_orders o on o.id=e.order_id where e.provider_event_id='evt-retained'",
      )).rows[0].order_id,
      testOrder,
      "webhook evidence must retain its order relationship",
    );

    const fixture = (await db.query(
      "select enabled,fixture_owner_user_id,fixture_project_id from private.site_test_payment_lane_settings where singleton=true",
    )).rows[0];
    assert.equal(fixture.enabled, true, "deleting a fixture project must not silently change the global Test Mode switch");
    assert.equal(fixture.fixture_owner_user_id, null);
    assert.equal(fixture.fixture_project_id, null);

    const finance = (await db.query(
      "select recorded_by::text,amount_paise from public.platform_finance_entries where id=$1::uuid",
      [financeEntry],
    )).rows[0];
    assert.equal(finance.recorded_by, owner);
    assert.equal(finance.amount_paise, 10000);

    await assert.rejects(
      () => db.query(
        "insert into public.platform_finance_entries(id,recorded_by,amount_paise) values ($1::uuid,$2::uuid,20000)",
        ["99999999-9999-4999-8999-999999999999", owner],
      ),
      /finance_recorder_not_found/,
      "new finance attribution must still reference an existing Auth identity",
    );
  } finally {
    await db.close();
  }
});
