import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const userId = "11111111-1111-4111-8111-111111111111";
const projectId = "22222222-2222-4222-8222-222222222222";
const trialProjectId = "77777777-7777-4777-8777-777777777777";
const legacyProjectId = "88888888-8888-4888-8888-888888888888";
const subscriptionProjectId = "99999999-9999-4999-8999-999999999999";
const paidOnlyProjectId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const requestA = "33333333-3333-4333-8333-333333333333";
const requestB = "44444444-4444-4444-8444-444444444444";
const requestC = "55555555-5555-4555-8555-555555555555";

Deno.test("one-time Orders SQL executes and preserves order/payment/webhook idempotency", async () => {
  const db = new PGlite() as any;

  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;

      create table auth.users (id uuid primary key);
      create function auth.uid()
      returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

      create function private.is_active_account_for_write()
      returns boolean language sql stable
      as $$ select true $$;

      create table public.site_projects (
        id uuid primary key,
        owner_user_id uuid not null references auth.users(id),
        name text not null,
        slug text not null,
        status text not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );

      create table public.site_billing_accounts (
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        billing_status text not null,
        first_published_at timestamptz,
        trial_ends_at timestamptz,
        amount_minor integer not null constraint site_billing_accounts_amount_minor_check check (amount_minor > 0),
        currency text not null default 'INR',
        pricing_version text not null default 'dimw-monthly-300-v1',
        tax_treatment text not null default 'unconfirmed',
        razorpay_subscription_id text,
        razorpay_plan_id text,
        razorpay_subscription_status text,
        billing_period_start timestamptz,
        billing_period_end timestamptz,
        grace_ends_at timestamptz,
        cancel_at_period_end boolean not null default false,
        cancellation_requested_at timestamptz,
        cancelled_at timestamptz,
        last_payment_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        last_webhook_event_at timestamptz,
        last_webhook_event_id text,
        last_webhook_event_priority smallint not null default 0,
        completed_at timestamptz,
        constraint site_billing_trial_window_check check (true)
      );

      create table private.razorpay_webhook_events (
        provider_event_id text primary key,
        event_type text not null,
        razorpay_subscription_id text,
        razorpay_payment_id text,
        event_created_at timestamptz not null,
        payload_sha256 text not null,
        signature_verified_at timestamptz not null default now(),
        processing_status text not null,
        processed_at timestamptz,
        created_at timestamptz not null default now(),
        billing_period_start timestamptz,
        billing_period_end timestamptz,
        provider_subscription_status text,
        processing_note text,
        constraint razorpay_webhook_event_type_check check (event_type in (
          'subscription.authenticated', 'subscription.activated', 'subscription.charged',
          'subscription.pending', 'subscription.halted', 'subscription.cancelled',
          'subscription.paused', 'subscription.resumed', 'subscription.updated',
          'subscription.completed', 'payment.failed', 'payment.captured'
        )),
        constraint razorpay_webhook_processing_status_check check (
          processing_status in ('received', 'processed', 'ignored', 'failed')
        ),
        constraint razorpay_webhook_processed_at_check check (
          (processing_status in ('processed', 'ignored') and processed_at is not null)
          or (processing_status not in ('processed', 'ignored') and processed_at is null)
        ),
        constraint razorpay_webhook_processing_note_check check (
          processing_note is null or char_length(processing_note) <= 80
        ),
        constraint razorpay_webhook_payload_hash_check check (payload_sha256 ~ '^[0-9a-f]{64}$'),
        constraint razorpay_webhook_event_id_check check (
          char_length(provider_event_id) between 1 and 128 and provider_event_id ~ '^[[:print:]]+$'
        )
      );
    `);

    const proposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_one_time_orders_proposal.sql", import.meta.url),
    );
    await db.exec(proposal);

    await db.query("insert into auth.users(id) values ($1::uuid)", [userId]);
    await db.query(
      "insert into public.site_projects(id, owner_user_id, name, slug, status) values ($1::uuid, $2::uuid, 'Fixture', 'fixture', 'draft')",
      [projectId, userId],
    );
    await db.query(
      "insert into public.site_projects(id, owner_user_id, name, slug, status) values ($1::uuid, $2::uuid, 'Trial fixture', 'trial-fixture', 'published'), ($3::uuid, $2::uuid, 'Legacy fixture', 'legacy-fixture', 'published'), ($4::uuid, $2::uuid, 'Subscription fixture', 'subscription-fixture', 'published'), ($5::uuid, $2::uuid, 'Paid-only fixture', 'paid-only-fixture', 'published')",
      [trialProjectId, userId, legacyProjectId, subscriptionProjectId, paidOnlyProjectId],
    );
    await db.query(
      `insert into public.site_billing_accounts (
        project_id, owner_user_id, billing_status, amount_minor, currency,
        first_published_at, trial_ends_at, billing_period_end
      ) values (
        $1::uuid, $4::uuid, 'trialing', 30000, 'INR',
        now() - interval '12 hours', now() + interval '12 hours', null
      ), (
        $2::uuid, $4::uuid, 'legacy_review', 30000, 'INR', null, null, null
      ), (
        $3::uuid, $4::uuid, 'trialing', 30000, 'INR',
        now() - interval '12 hours', now() + interval '12 hours', null
      ), (
        $5::uuid, $4::uuid, 'active', 30000, 'INR', null, null, now() + interval '30 days'
      )`,
      [trialProjectId, legacyProjectId, subscriptionProjectId, userId, paidOnlyProjectId],
    );
    await db.query(
      "update public.site_billing_accounts set razorpay_subscription_id = 'sub_legacy_fixture' where project_id = $1::uuid",
      [subscriptionProjectId],
    );
    // Paid-only accounts have no trial timestamps; pause and cancellation
    // must preserve that valid history without violating the trial constraint.
    await db.query(
      "update public.site_billing_accounts set billing_status = 'paused' where project_id = $1::uuid",
      [paidOnlyProjectId],
    );
    await db.query(
      "update public.site_billing_accounts set billing_status = 'cancelled' where project_id = $1::uuid",
      [paidOnlyProjectId],
    );
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId]);

    const createOrder = async (plan: string, requestId: string, targetProjectId = projectId) => {
      const result = await db.query(
        "select * from public.create_site_publishing_order($1::uuid, $2::text, $3::uuid)",
        [targetProjectId, plan, requestId],
      );
      return result.rows[0] as {
        order_id: string;
        receipt: string;
        amount_minor: number;
        currency: string;
        duration_days: number;
        order_status: string;
        provider_order_id: string | null;
      };
    };

    const first = await createOrder("publish_3_months", requestA);
    assert.equal(first.amount_minor, 70000);
    assert.equal(first.currency, "INR");
    assert.equal(first.duration_days, 90);
    assert.equal(first.order_status, "pending");

    const retry = await createOrder("publish_3_months", requestA);
    assert.equal(retry.order_id, first.order_id, "same client intent must reuse the same order");
    await assert.rejects(
      () => createOrder("publish_1_month", requestA),
      /publishing_request_id_plan_conflict/,
    );

    const claimed = await db.query(
      "select public.claim_site_publishing_provider_request($1::uuid) as claimed",
      [first.order_id],
    );
    assert.equal(claimed.rows[0].claimed, true);
    const secondClaim = await db.query(
      "select public.claim_site_publishing_provider_request($1::uuid) as claimed",
      [first.order_id],
    );
    assert.equal(secondClaim.rows[0].claimed, false);

    const attached = await db.query(
      "select public.attach_site_publishing_provider_order($1::uuid, 'order_fixture_1') as attached",
      [first.order_id],
    );
    assert.equal(attached.rows[0].attached, true);

    const paid = await db.query(
      "select * from public.complete_site_publishing_order('order_fixture_1', 'pay_fixture_1', 70000, 'INR')",
    );
    assert.equal(paid.rows[0].applied, true);
    const initialEnd = new Date(paid.rows[0].billing_period_end).getTime();
    const firstPaymentEvidence = await db.query(
      "select billing_status, razorpay_subscription_id, razorpay_order_id, razorpay_payment_id, billing_period_start, billing_period_end, last_payment_at from public.site_billing_accounts where project_id = $1::uuid",
      [projectId],
    );
    assert.equal(firstPaymentEvidence.rows[0].billing_status, "active");
    assert.equal(firstPaymentEvidence.rows[0].razorpay_subscription_id, null);
    assert.equal(firstPaymentEvidence.rows[0].razorpay_order_id, "order_fixture_1");
    assert.equal(firstPaymentEvidence.rows[0].razorpay_payment_id, "pay_fixture_1");
    assert.ok(firstPaymentEvidence.rows[0].billing_period_start);
    assert.ok(firstPaymentEvidence.rows[0].billing_period_end);
    assert.ok(firstPaymentEvidence.rows[0].last_payment_at);
    assert.ok(
      new Date(firstPaymentEvidence.rows[0].billing_period_end).getTime() >
      new Date(firstPaymentEvidence.rows[0].billing_period_start).getTime(),
    );

    const duplicatePaid = await db.query(
      "select * from public.complete_site_publishing_order('order_fixture_1', 'pay_fixture_1', 70000, 'INR')",
    );
    assert.equal(duplicatePaid.rows[0].applied, false);
    assert.equal(new Date(duplicatePaid.rows[0].billing_period_end).getTime(), initialEnd);

    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_publishing_order('order_fixture_1', 'pay_fixture_collision', 70000, 'INR')",
      ),
      /publishing_order_payment_collision/,
    );

    const second = await createOrder("publish_1_month", requestB);
    assert.equal(second.amount_minor, 30000);
    assert.equal(second.duration_days, 30);
    await db.query("select public.claim_site_publishing_provider_request($1::uuid)", [second.order_id]);
    await db.query(
      "select public.attach_site_publishing_provider_order($1::uuid, 'order_fixture_2')",
      [second.order_id],
    );

    const eventArgs = [
      "evt_fixture_paid_1",
      "order_fixture_2",
      "pay_fixture_2",
      30000,
      "INR",
      new Date().toISOString(),
      "a".repeat(64),
    ];
    const webhook = await db.query(
      "select * from public.complete_site_publishing_order_from_webhook($1, $2, $3, $4, $5, $6::timestamptz, $7)",
      eventArgs,
    );
    assert.equal(webhook.rows[0].applied, true);
    assert.equal(webhook.rows[0].duplicate_event, false);

    const webhookDuplicate = await db.query(
      "select * from public.complete_site_publishing_order_from_webhook($1, $2, $3, $4, $5, $6::timestamptz, $7)",
      eventArgs,
    );
    assert.equal(webhookDuplicate.rows[0].applied, false);
    assert.equal(webhookDuplicate.rows[0].duplicate_event, true);

    // A provider may redeliver the same captured payment under a different
    // event ID. The event is new, but payment finalization must stay idempotent.
    const paymentRedelivery = await db.query(
      "select * from public.complete_site_publishing_order_from_webhook($1, $2, $3, $4, $5, $6::timestamptz, $7)",
      ["evt_fixture_paid_1_redelivery", ...eventArgs.slice(1)],
    );
    assert.equal(paymentRedelivery.rows[0].applied, false);
    assert.equal(paymentRedelivery.rows[0].duplicate_event, false);

    // A historical paid order may be redelivered after a newer purchase has
    // replaced the billing row's current provider references. It must remain
    // a no-op when the current billing evidence matches the latest paid order.
    const historicalRedeliveryArgs = [
      "evt_fixture_paid_1_historical",
      "order_fixture_1",
      "pay_fixture_1",
      70000,
      "INR",
      new Date().toISOString(),
      "c".repeat(64),
    ];
    const historicalRedelivery = await db.query(
      "select * from public.complete_site_publishing_order_from_webhook($1, $2, $3, $4, $5, $6::timestamptz, $7)",
      historicalRedeliveryArgs,
    );
    assert.equal(historicalRedelivery.rows[0].applied, false);
    assert.equal(historicalRedelivery.rows[0].duplicate_event, false);

    const currentEvidence = await db.query(
      "select last_payment_at from public.site_billing_accounts where project_id = $1::uuid",
      [projectId],
    );
    await db.query(
      "update public.site_billing_accounts set last_payment_at = null where project_id = $1::uuid",
      [projectId],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_publishing_order_from_webhook($1, $2, $3, $4, $5, $6::timestamptz, $7)",
        ["evt_fixture_paid_1_inconsistent", ...historicalRedeliveryArgs.slice(1)],
      ),
      /publishing_order_entitlement_reconciliation_required/,
    );
    await db.query(
      "update public.site_billing_accounts set last_payment_at = $2::timestamptz where project_id = $1::uuid",
      [projectId, currentEvidence.rows[0].last_payment_at],
    );

    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_publishing_order_from_webhook($1, $2, $3, $4, $5, $6::timestamptz, $7)",
        [...eventArgs.slice(0, 6), "b".repeat(64)],
      ),
      /razorpay_webhook_event_id_collision/,
    );

    const account = await db.query(
      "select amount_minor, billing_plan_id, razorpay_order_id, razorpay_payment_id, billing_period_end from public.site_billing_accounts where project_id = $1::uuid",
      [projectId],
    );
    assert.equal(account.rows.length, 1);
    assert.equal(account.rows[0].amount_minor, 30000);
    assert.equal(account.rows[0].billing_plan_id, "publish_1_month");
    assert.equal(account.rows[0].razorpay_order_id, "order_fixture_2");
    assert.equal(account.rows[0].razorpay_payment_id, "pay_fixture_2");
    const extendedEnd = new Date(account.rows[0].billing_period_end).getTime();
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    assert.ok(extendedEnd >= initialEnd + thirtyDays - 5_000);
    assert.ok(extendedEnd <= initialEnd + thirtyDays + 5_000);


    const ledger = await db.query(
      "select processing_status, processed_at is not null as processed from private.razorpay_webhook_events where provider_event_id = 'evt_fixture_paid_1'",
    );
    assert.equal(ledger.rows[0].processing_status, "processed");
    assert.equal(ledger.rows[0].processed, true);

    const third = await createOrder("publish_6_months", requestC);
    assert.equal(third.amount_minor, 120000);
    assert.equal(third.duration_days, 180);
    const thirdClaim = await db.query(
      "select public.claim_site_publishing_provider_request($1::uuid) as claimed",
      [third.order_id],
    );
    assert.equal(thirdClaim.rows[0].claimed, true);
    const markedUnknown = await db.query(
      "select public.mark_site_publishing_order_provider_unknown($1::uuid) as marked",
      [third.order_id],
    );
    assert.equal(markedUnknown.rows[0].marked, true);
    const cannotFailUnknown = await db.query(
      "select public.fail_site_publishing_order($1::uuid) as failed",
      [third.order_id],
    );
    assert.equal(cannotFailUnknown.rows[0].failed, false);
    await db.query(
      "select public.attach_site_publishing_provider_order($1::uuid, 'order_fixture_3')",
      [third.order_id],
    );
    const sameProviderOrderRetry = await db.query(
      "select public.attach_site_publishing_provider_order($1::uuid, 'order_fixture_3') as attached",
      [third.order_id],
    );
    assert.equal(sameProviderOrderRetry.rows[0].attached, true);
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_publishing_order('order_fixture_3', 'pay_fixture_2', 120000, 'INR')",
      ),
      /duplicate key|unique constraint/,
    );
    await assert.rejects(
      () => createOrder("unsupported_plan", "66666666-6666-4666-8666-666666666666"),
      /unsupported_publishing_plan/,
    );

    await assert.rejects(
      () => createOrder("publish_1_month", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", legacyProjectId),
      /legacy_billing_review_required/,
    );
    await assert.rejects(
      () => createOrder("publish_1_month", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", subscriptionProjectId),
      /legacy_billing_review_required/,
    );

    const originalTrial = (await db.query(
      "select first_published_at, trial_ends_at from public.site_billing_accounts where project_id = $1::uuid",
      [trialProjectId],
    )).rows[0] as Record<string, any>;
    const trialOrder = await createOrder(
      "publish_3_months",
      "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      trialProjectId,
    );
    assert.equal(trialOrder.amount_minor, 70000);
    assert.equal(trialOrder.duration_days, 90);
    await db.query(
      "select public.claim_site_publishing_provider_request($1::uuid)",
      [trialOrder.order_id],
    );
    await db.query(
      "select public.attach_site_publishing_provider_order($1::uuid, 'order_trial_fixture')",
      [trialOrder.order_id],
    );
    const trialPayment = (await db.query(
      "select * from public.complete_site_publishing_order('order_trial_fixture', 'pay_trial_fixture', 70000, 'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(trialPayment.applied, true);

    const upgradedTrial = (await db.query(
      "select billing_status, first_published_at, trial_ends_at, billing_period_start, billing_period_end from public.site_billing_accounts where project_id = $1::uuid",
      [trialProjectId],
    )).rows[0] as Record<string, any>;
    assert.equal(upgradedTrial.billing_status, "active");
    assert.equal(
      new Date(upgradedTrial.first_published_at).getTime(),
      new Date(originalTrial.first_published_at).getTime(),
      "paid upgrade must preserve original first-publication timestamp",
    );
    assert.equal(
      new Date(upgradedTrial.trial_ends_at).getTime(),
      new Date(originalTrial.trial_ends_at).getTime(),
      "paid upgrade must preserve original 24-hour trial expiry",
    );
    assert.ok(new Date(upgradedTrial.billing_period_start).getTime() >= new Date(upgradedTrial.trial_ends_at).getTime());
    assert.ok(new Date(upgradedTrial.billing_period_end).getTime() >= new Date(upgradedTrial.trial_ends_at).getTime() + 90 * 24 * 60 * 60 * 1000 - 5_000);

  } finally {
    await db.close();
  }
});
