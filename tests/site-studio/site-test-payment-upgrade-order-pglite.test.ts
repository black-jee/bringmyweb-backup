import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const ownerId = "11111111-1111-4111-8111-111111111111";
const projectId = "22222222-2222-4222-8222-222222222222";
const versionId = "33333333-3333-4333-8333-333333333333";
const requestId = "44444444-4444-4444-8444-444444444444";
const secondProjectId = "55555555-5555-4555-8555-555555555555";
const secondVersionId = "66666666-6666-4666-8666-666666666666";
const secondRequestId = "77777777-7777-4777-8777-777777777777";

async function applySql(db: any, source: string, stage: string) {
  try {
    // PGlite's multi-statement executor handles PL/pgSQL dollar-quoted bodies
    // directly; the local splitter can mis-segment nested function source.
    await db.exec(source);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(stage + ": " + source.slice(-900) + " :: " + message, { cause: error });
  }
}

Deno.test("upgrade reservation, provider reconciliation, capture evidence and finalization are idempotent", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function private.is_active_account_for_write() returns boolean
        language sql volatile as $$ select true $$;
      create function private.site_preview_publishing_release_ready() returns boolean
        language sql stable as $preview_ready$ select true $preview_ready$;
      create table private.site_studio_schema_installation_state(
        singleton boolean primary key default true, ready boolean not null,
        verified_at timestamptz
      );
      insert into private.site_studio_schema_installation_state(singleton,ready,verified_at)
        values(true,true,now());
      create function private.site_studio_schema_installation_ready() returns boolean
        language sql stable as $schema_ready$
          select coalesce((select ready and verified_at is not null
            from private.site_studio_schema_installation_state where singleton=true),false)
        $schema_ready$;
      create table private.site_test_payment_lane_settings(singleton boolean primary key, enabled boolean not null);
      create table public.site_projects(id uuid primary key, owner_user_id uuid not null references auth.users(id), status text not null);
      create table public.site_versions(
        id uuid primary key, project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id), package_id text not null,
        package_version text not null, schema_version integer not null
      );
      create table public.site_publications(
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        is_published boolean not null, version_id uuid not null references public.site_versions(id)
      );
      create table public.site_billing_accounts(
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        billing_status text not null, amount_minor integer not null, currency text not null,
        pricing_version text not null, billing_plan_id text not null,
        billing_period_start timestamptz not null, billing_period_end timestamptz not null,
        last_payment_at timestamptz not null, razorpay_order_id text not null,
        razorpay_payment_id text not null, razorpay_subscription_id text,
        razorpay_plan_id text, razorpay_subscription_status text,
        grace_ends_at timestamptz, cancel_at_period_end boolean not null default false,
        cancellation_requested_at timestamptz, cancelled_at timestamptz,
        updated_at timestamptz not null default now()
      );
      create table private.site_publishing_orders(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        plan_id text not null, amount_minor integer not null, currency text not null,
        duration_days integer not null, receipt text not null unique,
        provider_order_id text unique, provider_payment_id text unique,
        status text not null, created_at timestamptz not null default now(),
        provider_order_created_at timestamptz, paid_at timestamptz
      );
      create table private.site_test_payment_orders(
  receipt text not null default 'test_receipt_001',
  created_at timestamptz not null default now(),
  provider_order_created_at timestamptz,
        id uuid primary key,
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        plan_id text not null,
        amount_minor integer not null,
        currency text not null,
        duration_days integer not null,
        provider_order_id text not null,
        provider_payment_id text not null,
        status text not null,
        verification_status text not null,
        paid_at timestamptz,
        checkout_verified_at timestamptz
      );
      create table private.site_test_payment_webhook_events(
        provider_event_id text primary key,
        order_id uuid not null references private.site_test_payment_orders(id),
        provider_payment_id text not null,
        processing_status text not null,
        processed_at timestamptz,
        verification_source text not null
      );
      
      
      insert into auth.users(id) values ('11111111-1111-4111-8111-111111111111');
      insert into private.site_test_payment_lane_settings(singleton,enabled) values (true,true);
      insert into public.site_projects(id,owner_user_id,status) values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','published');
      insert into public.site_versions(id,project_id,owner_user_id,package_id,package_version,schema_version)
        values ('33333333-3333-4333-8333-333333333333','22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','tpl_serene_studio_v1','1.0.0',1);
      insert into public.site_publications(project_id,owner_user_id,is_published,version_id)
        values ('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',true,'33333333-3333-4333-8333-333333333333');
    `);

    const now = Date.now();
    const periodStart = new Date(now - 50 * 86400_000).toISOString();
    const periodEnd = new Date(now + 40 * 86400_000).toISOString();
    await db.query(`
      insert into public.site_billing_accounts(
        project_id,owner_user_id,billing_status,amount_minor,currency,pricing_version,billing_plan_id,
        billing_period_start,billing_period_end,last_payment_at,razorpay_order_id,razorpay_payment_id
      ) values ($1,$2,'active',70000,'INR','dimw-test-one-time-v1','publish_3_months',$3,$4,$3,'order_source_123','pay_source_123')
    `, [projectId, ownerId, periodStart, periodEnd]);
    await db.query(
      `insert into private.site_publishing_orders(
        project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,
        receipt,provider_order_id,provider_payment_id,status,paid_at
      ) values ($1,$2,'publish_3_months',70000,'INR',90,
        'source_receipt_123','order_source_123','pay_source_123','paid',$3)`,
      [projectId, ownerId, periodStart],
    );

    const quoteSql = await Deno.readTextFile(
      new URL("../../supabase/validation/site_test_payment_upgrade_quote_proposal.sql", import.meta.url),
    );
    await applySql(db, quoteSql, "UPGRADE_QUOTE_SQL");
    const orderSql = await Deno.readTextFile(
      new URL("../../supabase/validation/site_test_payment_upgrade_order_proposal.sql", import.meta.url),
    );
    await applySql(db, orderSql, "UPGRADE_ORDER_SQL");

    const helperPrivileges = (await db.query(
      `select
         has_function_privilege('authenticated','private.calculate_site_upgrade_proration(bigint,bigint,bigint,bigint)','EXECUTE') as authenticated_can_execute,
         has_function_privilege('service_role','private.calculate_site_upgrade_proration(bigint,bigint,bigint,bigint)','EXECUTE') as service_can_execute`,
    )).rows[0];
    assert.equal(helperPrivileges.authenticated_can_execute, false);
    assert.equal(helperPrivileges.service_can_execute, false);

    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ownerId]);

    // A billing row with no matching immutable paid-order/payment evidence must
    // never generate an upgrade credit.
    await db.query("delete from private.site_publishing_orders where project_id=$1", [projectId]);
    await assert.rejects(
      () => db.query(
        "select * from public.get_site_test_payment_upgrade_quote($1,'publish_6_months')",
        [projectId],
      ),
      /test_payment_upgrade_source_payment_evidence_missing/,
    );
    await db.query(
      `insert into private.site_publishing_orders(
        project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,
        receipt,provider_order_id,provider_payment_id,status,paid_at
      ) values ($1,$2,'publish_3_months',70000,'INR',90,
        'source_receipt_123','order_source_123','pay_source_123','paid',$3)`,
      [projectId, ownerId, periodStart],
    );

    const quote = (await db.query(
      "select * from public.get_site_test_payment_upgrade_quote($1,'publish_6_months')",
      [projectId],
    )).rows[0];
    assert.equal(Number(quote.unused_credit_minor), 31111);
    assert.equal(Number(quote.amount_due_minor), 88889);

    const reservation = (await db.query(
      "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_6_months',$2)",
      [projectId, requestId],
    )).rows[0];
    assert.equal(Number(reservation.amount_minor), 88889);
    assert.equal(reservation.order_status, "reserved");

    // The installation barrier blocks a new payable order but does not hide
    // an already-reserved idempotent retry.
    await db.query("update private.site_studio_schema_installation_state set ready=false,verified_at=null");
    await assert.rejects(
      () => db.query(
        "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_6_months',$2)",
        [projectId, "99999999-9999-4999-8999-999999999998"],
      ),
      /site_studio_schema_not_ready/,
    );
    const reservedRetry = (await db.query(
      "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_6_months',$2)",
      [projectId, requestId],
    )).rows[0];
    assert.equal(reservedRetry.order_status, "reserved");
    await db.query("update private.site_studio_schema_installation_state set ready=true,verified_at=now()");

    // An idempotency key is bound to one target plan. Reusing it for another
    // plan must not silently return the first plan's provider order.
    await assert.rejects(
      () => db.query(
        "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_3_months',$2)",
        [projectId, requestId],
      ),
      /test_payment_upgrade_idempotency_conflict/,
    );

    await db.query("select public.mark_site_test_payment_upgrade_provider_unknown($1)", [reservation.upgrade_order_id]);
    const attached = await db.query(
      "select public.reconcile_site_test_payment_upgrade_provider_order($1,$2,$3,$4,'INR') as attached",
      [reservation.upgrade_order_id, "order_upgrade_123", reservation.receipt, 88889],
    );
    assert.equal(attached.rows[0].attached, true);

    const eventId = "evt_upgrade_paid_001";
    const eventAt = new Date().toISOString();
    const evidence = await db.query(
      `select * from public.record_site_test_payment_upgrade_evidence(
        $1,$2,$3,$4,88889,'INR',$5,$6,'webhook'
      )`,
      [reservation.upgrade_order_id, eventId, "order_upgrade_123", "pay_upgrade_123", eventAt, "a".repeat(64)],
    );
    assert.equal(evidence.rows[0].recorded, true);

    // Republishing a newer version of the same template while checkout is open
    // must not strand the captured payment or transfer the entitlement.
    const republishedVersionId = "99999999-9999-4999-8999-999999999999";
    await db.query(
      `insert into public.site_versions(id,project_id,owner_user_id,package_id,package_version,schema_version)
       values ($1,$2,$3,'tpl_serene_studio_v1','1.1.0',2)`,
      [republishedVersionId, projectId, ownerId],
    );
    await db.query(
      "update public.site_publications set version_id=$1 where project_id=$2 and owner_user_id=$3",
      [republishedVersionId, projectId, ownerId],
    );

    // Closing the new-order lane after capture must not strand a paid customer.
    await db.query("update private.site_test_payment_lane_settings set enabled=false");

    const fulfilled = await db.query(
      "select * from public.fulfill_site_test_payment_upgrade_evidence($1)",
      [eventId],
    );
    assert.equal(fulfilled.rows[0].applied, true);
    assert.equal(fulfilled.rows[0].target_plan_id, "publish_6_months");

    const sameRequestAfterPayment = (await db.query(
      "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_6_months',$2)",
      [projectId, requestId],
    )).rows[0];
    assert.equal(sameRequestAfterPayment.order_status, "paid");
    assert.equal(sameRequestAfterPayment.provider_order_id, "order_upgrade_123");

    // A lost browser response after successful finalization must be recoverable:
    // the owner-scoped reconciliation context must still report the paid order.
    const paidContext = (await db.query(
      "select * from public.get_site_test_payment_upgrade_reconciliation_context($1)",
      [reservation.upgrade_order_id],
    )).rows[0];
    assert.equal(paidContext.order_status, "paid");
    assert.equal(paidContext.provider_order_id, "order_upgrade_123");

    const billing = (await db.query(
      "select billing_plan_id,amount_minor,billing_period_start,billing_period_end from public.site_billing_accounts where project_id=$1",
      [projectId],
    )).rows[0];
    assert.equal(billing.billing_plan_id, "publish_6_months");
    assert.equal(billing.amount_minor, 120000);
    assert.ok(new Date(billing.billing_period_end).getTime() - new Date(billing.billing_period_start).getTime() >= 180 * 86400_000 - 1000);
    await db.query("update private.site_test_payment_lane_settings set enabled=true");

    // The installation barrier blocks only new orders. Existing paid order
    // retries remain retrievable even if readiness later becomes false.
    await db.query("update private.site_studio_schema_installation_state set ready=false,verified_at=null");
    const paidRetryAfterSchemaGate = (await db.query(
      "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_6_months',$2)",
      [projectId, requestId],
    )).rows[0];
    assert.equal(paidRetryAfterSchemaGate.order_status, "paid");

    // Checkout verification and a later webhook can both prove the same payment.
    // Separate event IDs are retained; the second finalizer is a no-op.
    const duplicateEvidence = await db.query(
      `select * from public.record_site_test_payment_upgrade_evidence(
        $1,'evt_upgrade_paid_checkout',$2,$3,88889,'INR',$4,$5,'checkout_api'
      )`,
      [reservation.upgrade_order_id, "order_upgrade_123", "pay_upgrade_123", eventAt, "b".repeat(64)],
    );
    assert.equal(duplicateEvidence.rows[0].recorded, true);
    const duplicateFulfillment = await db.query(
      "select * from public.fulfill_site_test_payment_upgrade_evidence('evt_upgrade_paid_checkout')",
    );
    assert.equal(duplicateFulfillment.rows[0].applied, false);
    assert.equal((await db.query(
      "select processing_status from private.site_test_payment_upgrade_webhook_events where provider_event_id='evt_upgrade_paid_checkout'",
    )).rows[0].processing_status, "processed");
    assert.equal((await db.query(
      "select status from private.site_test_payment_upgrade_orders where id=$1",
      [reservation.upgrade_order_id],
    )).rows[0].status, "paid");

    // A source-plan/date mutation after quote creation invalidates finalization.
    await db.exec(`
      insert into public.site_projects(id,owner_user_id,status)
        values ('55555555-5555-4555-8555-555555555555','11111111-1111-4111-8111-111111111111','published');
      insert into public.site_versions(id,project_id,owner_user_id,package_id,package_version,schema_version)
        values ('66666666-6666-4666-8666-666666666666','55555555-5555-4555-8555-555555555555','11111111-1111-4111-8111-111111111111','tpl_serene_studio_v1','1.0.0',1);
      insert into public.site_publications(project_id,owner_user_id,is_published,version_id)
        values ('55555555-5555-4555-8555-555555555555','11111111-1111-4111-8111-111111111111',true,'66666666-6666-4666-8666-666666666666');
    `);
    await db.query(`
      insert into public.site_billing_accounts(
        project_id,owner_user_id,billing_status,amount_minor,currency,pricing_version,billing_plan_id,
        billing_period_start,billing_period_end,last_payment_at,razorpay_order_id,razorpay_payment_id
      ) values ($1,$2,'active',70000,'INR','dimw-test-one-time-v1','publish_3_months',$3,$4,$3,'order_source_456','pay_source_456')
    `, [secondProjectId, ownerId, periodStart, periodEnd]);
    // This source entitlement came from a prior 1->3 month upgrade, not a
    // first-purchase row. It must still be eligible for a later 3->6 upgrade.
    await db.query(
      `insert into private.site_test_payment_upgrade_orders(
        project_id,owner_user_id,client_request_id,
        source_plan_id,source_amount_minor,source_period_start,source_period_end,
        source_razorpay_order_id,source_razorpay_payment_id,
        target_plan_id,target_amount_minor,target_duration_days,
        unused_credit_minor,amount_due_minor,quote_as_of,quote_expires_at,
        package_id,package_version,schema_version,published_version_id,
        receipt,provider_order_id,provider_payment_id,status,paid_at
      ) values (
        $1,$2,'88888888-8888-4888-8888-888888888888',
        'publish_1_month',30000,$3::timestamptz - interval '90 days',$3::timestamptz - interval '60 days',
        'order_prior_source','pay_prior_source',
        'publish_3_months',70000,90,10000,60000,
        $3::timestamptz - interval '60 days',$3::timestamptz - interval '60 days' + interval '10 minutes',
        'tpl_serene_studio_v1','1.0.0',1,$4::uuid,
        'prior_upgrade_receipt_456','order_source_456','pay_source_456','paid',$3
      )`,
      [secondProjectId, ownerId, periodStart, secondVersionId],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_6_months',$2)",
        [secondProjectId, secondRequestId],
      ),
      /site_studio_schema_not_ready/,
    );
    await db.query("update private.site_studio_schema_installation_state set ready=true,verified_at=now()");
    const secondReservation = (await db.query(
      "select * from public.reserve_site_test_payment_upgrade_order($1,'publish_6_months',$2)",
      [secondProjectId, secondRequestId],
    )).rows[0];
    await db.query(
      "select public.record_site_test_payment_upgrade_provider_order($1,'order_upgrade_456',$2,'INR')",
      [secondReservation.upgrade_order_id, Number(secondReservation.amount_minor)],
    );
    await db.query(
      "update public.site_billing_accounts set billing_period_end=billing_period_end - interval '1 second' where project_id=$1",
      [secondProjectId],
    );
    await db.query(
      `select * from public.record_site_test_payment_upgrade_evidence(
        $1,'evt_upgrade_stale_source','order_upgrade_456','pay_upgrade_456',$2,'INR',$3,$4,'webhook'
      )`,
      [secondReservation.upgrade_order_id, Number(secondReservation.amount_minor), eventAt, "c".repeat(64)],
    );
    await assert.rejects(
      () => db.query("select * from public.fulfill_site_test_payment_upgrade_evidence('evt_upgrade_stale_source')"),
      /test_payment_upgrade_source_entitlement_changed/,
    );
  } finally {
    await db.close();
  }
});
