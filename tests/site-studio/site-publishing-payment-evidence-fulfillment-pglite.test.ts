import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("publishing payment evidence commits independently from deletion-blocked fulfillment", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;

      create table auth.users(
        id uuid primary key,
        banned_until timestamptz,
        raw_app_meta_data jsonb not null default '{}'::jsonb
      );
      create table private.account_deletion_jobs(user_id uuid primary key);
      create table private.site_publishing_orders(
        id uuid primary key,
        project_id uuid not null,
        owner_user_id uuid not null,
        plan_id text not null,
        amount_minor integer not null,
        currency text not null,
        duration_days integer not null,
        receipt text not null,
        provider_order_id text unique,
        provider_payment_id text,
        status text not null,
        paid_at timestamptz
      );
      create table public.site_billing_accounts(
        project_id uuid primary key,
        owner_user_id uuid not null,
        billing_status text not null,
        amount_minor integer not null,
        currency text not null,
        pricing_version text not null,
        billing_plan_id text not null,
        razorpay_order_id text not null,
        razorpay_payment_id text not null,
        razorpay_subscription_id text,
        trial_ends_at timestamptz,
        billing_period_start timestamptz,
        billing_period_end timestamptz,
        grace_ends_at timestamptz,
        cancel_at_period_end boolean not null default false,
        cancellation_requested_at timestamptz,
        cancelled_at timestamptz,
        last_payment_at timestamptz,
        updated_at timestamptz
      );
    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql", import.meta.url),
    );
    await db.exec(migration);

    const owner = "11111111-1111-4111-8111-111111111111";
    const project = "22222222-2222-4222-8222-222222222222";
    const order = "33333333-3333-4333-8333-333333333333";
    const deletedOwner = "44444444-4444-4444-8444-444444444444";
    const deletedProject = "55555555-5555-4555-8555-555555555555";
    const deletedOrder = "66666666-6666-4666-8666-666666666666";

    await db.query("insert into auth.users(id) values ($1::uuid),($2::uuid)", [owner, deletedOwner]);
    await db.query(
      "insert into private.site_publishing_orders(id,project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,receipt,provider_order_id,status) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,'receipt_active','order_active','created'),($4::uuid,$5::uuid,$6::uuid,'publish_1_month',30000,'INR',30,'receipt_deleted','order_deleted','created')",
      [order, project, owner, deletedOrder, deletedProject, deletedOwner],
    );
    await db.query("insert into private.account_deletion_jobs(user_id) values ($1::uuid)", [owner]);

    const eventArgs = [
      "evt_active",
      "order_active",
      "pay_active",
      30000,
      "INR",
      "2026-11-30T00:00:00Z",
      "a".repeat(64),
      "webhook",
    ];
    const recorded = await db.query(
      `select * from public.record_site_publishing_payment_evidence(
        $1,$2,$3,$4,$5,$6::timestamptz,$7,$8
      )`,
      eventArgs,
    );
    assert.equal(recorded.rows[0].recorded, true);
    assert.equal(recorded.rows[0].duplicate_event, false);

    await assert.rejects(
      () => db.query("select * from public.fulfill_site_publishing_payment_evidence($1)", [eventArgs[0]]),
      /account_unavailable/,
    );
    assert.equal(
      (await db.query("select processing_status from private.site_publishing_payment_evidence where provider_event_id=$1", [eventArgs[0]])).rows[0].processing_status,
      "received",
      "evidence remains durable after fulfillment is withheld",
    );
    assert.equal(
      (await db.query("select status from private.site_publishing_orders where id=$1::uuid", [order])).rows[0].status,
      "created",
    );
    assert.equal((await db.query("select count(*)::int count from public.site_billing_accounts")).rows[0].count, 0);

    // If a deletion request is withdrawn before Auth deletion, the same
    // committed evidence can be fulfilled without asking the customer to pay again.
    await db.query("delete from private.account_deletion_jobs where user_id=$1::uuid", [owner]);
    const fulfilled = await db.query(
      "select * from public.fulfill_site_publishing_payment_evidence($1)",
      [eventArgs[0]],
    );
    assert.equal(fulfilled.rows[0].applied, true);
    assert.equal(fulfilled.rows[0].order_id, order);
    assert.equal(
      (await db.query("select processing_status from private.site_publishing_payment_evidence where provider_event_id=$1", [eventArgs[0]])).rows[0].processing_status,
      "processed",
    );
    assert.equal(
      (await db.query("select status,provider_payment_id from private.site_publishing_orders where id=$1::uuid", [order])).rows[0].provider_payment_id,
      "pay_active",
    );

    const duplicate = await db.query(
      `select * from public.record_site_publishing_payment_evidence(
        $1,$2,$3,$4,$5,$6::timestamptz,$7,$8
      )`,
      eventArgs,
    );
    assert.equal(duplicate.rows[0].duplicate_event, true);
    assert.equal(duplicate.rows[0].delivery_count, 2);

    await assert.rejects(
      () => db.query(
        `select * from public.record_site_publishing_payment_evidence(
          $1,$2,$3,$4,$5,$6::timestamptz,$7,$8
        )`,
        ["evt_active", "order_active", "pay_active", 30000, "INR", eventArgs[5], "b".repeat(64), "webhook"],
      ),
      /publishing_payment_event_id_collision/,
    );

    const checkoutEvidence = await db.query(
      `select * from public.record_site_publishing_payment_evidence(
        $1,$2,$3,$4,$5,$6::timestamptz,$7,$8
      )`,
      ["checkout_pay_active", "order_active", "pay_active", 30000, "INR", eventArgs[5], "d".repeat(64), "checkout_api"],
    );
    assert.equal(checkoutEvidence.rows[0].recorded, true, "checkout and webhook may independently confirm the same payment/order");
    const firstEntitlementEnd = new Date((await db.query(
      "select billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
      [project],
    )).rows[0].billing_period_end).toISOString();
    const checkoutFulfillment = await db.query(
      "select * from public.fulfill_site_publishing_payment_evidence($1)",
      ["checkout_pay_active"],
    );
    assert.equal(checkoutFulfillment.rows[0].applied, false, "a second channel must not grant the same paid order twice");
    assert.equal(
      new Date((await db.query(
        "select billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
        [project],
      )).rows[0].billing_period_end).toISOString(),
      firstEntitlementEnd,
      "a second channel must not extend the entitlement a second time",
    );

    await assert.rejects(
      () => db.query(
        `select * from public.record_site_publishing_payment_evidence(
          $1,$2,$3,$4,$5,$6::timestamptz,$7,$8
        )`,
        ["evt_cross_order", "order_deleted", "pay_active", 30000, "INR", eventArgs[5], "e".repeat(64), "reconciliation_api"],
      ),
      /publishing_payment_id_order_collision/,
    );

    // Provider capture evidence remains recordable even after Auth deletion,
    // but the canonical finalizer must never recreate an entitlement.
    await db.query("delete from auth.users where id=$1::uuid", [deletedOwner]);
    const afterDeletion = await db.query(
      `select * from public.record_site_publishing_payment_evidence(
        $1,$2,$3,$4,$5,$6::timestamptz,$7,$8
      )`,
      ["evt_deleted", "order_deleted", "pay_deleted", 30000, "INR", eventArgs[5], "c".repeat(64), "reconciliation_api"],
    );
    assert.equal(afterDeletion.rows[0].recorded, true);
    await assert.rejects(
      () => db.query("select * from public.fulfill_site_publishing_payment_evidence($1)", ["evt_deleted"]),
      /account_unavailable/,
    );
    assert.equal(
      (await db.query("select processing_status from private.site_publishing_payment_evidence where provider_event_id='evt_deleted'")).rows[0].processing_status,
      "received",
    );
  } finally {
    await db.close();
  }
});
