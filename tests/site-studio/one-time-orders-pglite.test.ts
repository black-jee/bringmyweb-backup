import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const userId = "11111111-1111-4111-8111-111111111111";
const projectId = "22222222-2222-4222-8222-222222222222";
const trialProjectId = "77777777-7777-4777-8777-777777777777";
const legacyProjectId = "88888888-8888-4888-8888-888888888888";
const subscriptionProjectId = "99999999-9999-4999-8999-999999999999";
const paidOnlyProjectId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const freshProjectId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const unknownProjectId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const retryProjectId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const requestA = "33333333-3333-4333-8333-333333333333";
const requestB = "44444444-4444-4444-8444-444444444444";
const requestC = "55555555-5555-4555-8555-555555555555";

Deno.test("actual one-time Orders migration executes and preserves order/payment idempotency", async () => {
  const db = new PGlite() as any;

  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      -- The history RPC is installed alongside the separate upgrade-ledger
      -- proposal; this lightweight fixture validates its union projection.
      create table private.site_test_payment_upgrade_orders(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null,
        owner_user_id uuid not null,
        target_plan_id text not null,
        amount_due_minor bigint not null,
        target_duration_days integer not null,
        status text not null,
        receipt text not null,
        provider_order_id text,
        provider_payment_id text,
        created_at timestamptz not null default now(),
        paid_at timestamptz
      );

      create table private.site_test_payment_orders(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null,
        owner_user_id uuid not null,
        plan_id text not null,
        amount_minor integer not null,
        currency text not null,
        duration_days integer not null,
        status text not null,
        verification_status text not null,
        receipt text not null,
        provider_order_id text,
        provider_payment_id text,
        created_at timestamptz not null default now(),
        provider_order_created_at timestamptz,
        paid_at timestamptz
      );

      create table auth.users (id uuid primary key, banned_until timestamptz, raw_app_meta_data jsonb not null default '{}'::jsonb);
      create table private.account_deletion_jobs (user_id uuid primary key);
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

    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261204094238_site_studio_one_time_publishing_orders.sql", import.meta.url),
    );
    await db.exec(migration);

    const paymentEvidenceMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql", import.meta.url),
    );
    await db.exec(paymentEvidenceMigration);

    const checkoutContractMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261204094303_site_publishing_order_checkout_contract.sql", import.meta.url),
    );
    await db.exec(checkoutContractMigration);

    const paymentHistoryProposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_publishing_payment_history_rpc_proposal.sql", import.meta.url),
    );
    await db.exec(paymentHistoryProposal);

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
      "insert into public.site_projects(id, owner_user_id, name, slug, status) values ($1::uuid, $2::uuid, 'Fresh fixture', 'fresh-fixture', 'draft')",
      [freshProjectId, userId],
    );
    await db.query(
      "insert into public.site_projects(id, owner_user_id, name, slug, status) values ($1::uuid, $2::uuid, 'Unknown provider fixture', 'unknown-provider-fixture', 'draft')",
      [unknownProjectId, userId],
    );
    await db.query(
      "insert into public.site_projects(id, owner_user_id, name, slug, status) values ($1::uuid, $2::uuid, 'Retry fixture', 'retry-fixture', 'draft')",
      [retryProjectId, userId],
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
    const cancelledPaidOnly = (await db.query(
      "select billing_status, first_published_at, trial_ends_at from public.site_billing_accounts where project_id = $1::uuid",
      [paidOnlyProjectId],
    )).rows[0];
    assert.equal(cancelledPaidOnly.billing_status, "cancelled");
    assert.equal(cancelledPaidOnly.first_published_at, null);
    assert.equal(cancelledPaidOnly.trial_ends_at, null);
    await assert.rejects(
      () => db.query(
        "update public.site_billing_accounts set billing_status = 'trialing' where project_id = $1::uuid",
        [paidOnlyProjectId],
      ),
      /site_billing_trial_window_check/,
      "a trialing account must still carry its original trial timestamps",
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

    const recordAndFulfill = async (
      orderId: string,
      providerOrderId: string,
      paymentId: string,
      amountMinor: number,
      eventId: string,
    ) => {
      const recorded = await db.query(
        `select * from public.record_site_publishing_payment_evidence(
          $1::text, $2::text, $3::text, $4::integer, 'INR',
          pg_catalog.clock_timestamp(), repeat('a', 64), 'checkout_api'
        )`,
        [eventId, providerOrderId, paymentId, amountMinor],
      );
      assert.equal(recorded.rows[0].recorded, true);
      assert.equal(recorded.rows[0].order_id, orderId);
      return await db.query(
        "select * from public.fulfill_site_publishing_payment_evidence($1::text)",
        [eventId],
      );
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
      /publishing_order_plan_change_blocked/,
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

    // A definite provider rejection happens after the request is claimed.
    // It must close the requesting row so a later customer retry can create a
    // fresh local intent rather than getting stuck in provider_unknown forever.
    const rejected = await createOrder("publish_1_month", requestB, trialProjectId);
    const rejectedClaim = await db.query(
      "select public.claim_site_publishing_provider_request($1::uuid) as claimed",
      [rejected.order_id],
    );
    assert.equal(rejectedClaim.rows[0].claimed, true);
    const failed = await db.query(
      "select public.fail_site_publishing_order($1::uuid) as failed",
      [rejected.order_id],
    );
    assert.equal(failed.rows[0].failed, true, "a claimed request rejected definitively by Razorpay must become failed");
    const rejectedStatus = await db.query(
      "select status from private.site_publishing_orders where id = $1::uuid",
      [rejected.order_id],
    );
    assert.equal(rejectedStatus.rows[0].status, "failed");
    const ambiguous = await createOrder("publish_1_month", "66666666-6666-4666-8666-666666666666", freshProjectId);
    const ambiguousClaim = await db.query(
      "select public.claim_site_publishing_provider_request($1::uuid) as claimed",
      [ambiguous.order_id],
    );
    assert.equal(ambiguousClaim.rows[0].claimed, true);
    const markedUnknown = await db.query(
      "select public.mark_site_publishing_order_provider_unknown($1::uuid) as marked",
      [ambiguous.order_id],
    );
    assert.equal(markedUnknown.rows[0].marked, true);
    const mustNotFailUnknown = await db.query(
      "select public.fail_site_publishing_order($1::uuid) as failed",
      [ambiguous.order_id],
    );
    assert.equal(mustNotFailUnknown.rows[0].failed, false, "ambiguous provider outcomes must never be failed or retried blindly");

    const cleanRetry = await createOrder("publish_1_month", requestC, retryProjectId);
    assert.notEqual(cleanRetry.order_id, rejected.order_id);
    assert.equal(cleanRetry.order_status, "pending");

    const attached = await db.query(
      "select public.attach_site_publishing_provider_order($1::uuid, 'order_fixture_1') as attached",
      [first.order_id],
    );
    assert.equal(attached.rows[0].attached, true);

    const cannotFailAttachedOrder = await db.query(
      "select public.fail_site_publishing_order($1::uuid) as failed",
      [first.order_id],
    );
    assert.equal(cannotFailAttachedOrder.rows[0].failed, false, "an attached payable provider order must never be failed by the pre-order rejection RPC");
    const attachedStatus = await db.query(
      "select status, provider_order_id from private.site_publishing_orders where id = $1::uuid",
      [first.order_id],
    );
    assert.equal(attachedStatus.rows[0].status, "created");
    assert.equal(attachedStatus.rows[0].provider_order_id, "order_fixture_1");

    const paid = await recordAndFulfill(
      first.order_id,
      "order_fixture_1",
      "pay_fixture_1",
      70000,
      "evt_fixture_1",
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

    // A new order is blocked while the paid period is active. Model a genuine
    // expiry before asserting that a renewal can be opened.
    await db.query(
      "update public.site_billing_accounts set billing_period_end = pg_catalog.clock_timestamp() - interval '1 second' where project_id = $1::uuid",
      [projectId],
    );
    const renewalBase = new Date((await db.query(
      "select pg_catalog.clock_timestamp() as now",
    )).rows[0].now).getTime();

    const second = await createOrder("publish_1_month", requestB);
    assert.equal(second.amount_minor, 30000);
    assert.equal(second.duration_days, 30);
    await db.query("select public.claim_site_publishing_provider_request($1::uuid)", [second.order_id]);
    await db.query(
      "select public.attach_site_publishing_provider_order($1::uuid, 'order_fixture_2')",
      [second.order_id],
    );

    const secondPaid = await recordAndFulfill(
      second.order_id,
      "order_fixture_2",
      "pay_fixture_2",
      30000,
      "evt_fixture_2",
    );
    assert.equal(secondPaid.rows[0].applied, true);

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
    assert.ok(extendedEnd >= renewalBase + thirtyDays - 5_000);
    assert.ok(extendedEnd <= renewalBase + thirtyDays + 5_000);

    const third = await createOrder("publish_6_months", requestC, unknownProjectId);
    assert.equal(third.amount_minor, 120000);
    assert.equal(third.duration_days, 180);
    const thirdClaim = await db.query(
      "select public.claim_site_publishing_provider_request($1::uuid) as claimed",
      [third.order_id],
    );
    assert.equal(thirdClaim.rows[0].claimed, true);
    const markedThirdUnknown = await db.query(
      "select public.mark_site_publishing_order_provider_unknown($1::uuid) as marked",
      [third.order_id],
    );
    assert.equal(markedThirdUnknown.rows[0].marked, true);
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

    // The customer history RPC is read-only, scoped to the signed-in owner,
    // and returns masked provider references rather than raw payment IDs.
    const otherOwnerId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    const otherProjectId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    await db.query("insert into auth.users(id) values ($1::uuid)", [otherOwnerId]);
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Other owner site','other-owner-site','draft')",
      [otherProjectId, otherOwnerId],
    );
    await db.query(
      `insert into private.site_publishing_orders(
        project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,receipt
      ) values ($1::uuid,$2::uuid,'publish_1_month',30000,'INR',30,'dimw_other_owner_receipt')`,
      [otherProjectId, otherOwnerId],
    );
    await db.query(
      `insert into private.site_test_payment_upgrade_orders(
        project_id,owner_user_id,target_plan_id,amount_due_minor,target_duration_days,
        status,receipt,provider_order_id,provider_payment_id,paid_at
      ) values ($1,$2,'publish_6_months',88889,180,'paid',
        'upgrade_history_receipt','order_upgrade_history','pay_upgrade_history',now())`,
      [projectId,userId],
    );
    await db.query(
      `insert into private.site_test_payment_upgrade_orders(
        project_id,owner_user_id,target_plan_id,amount_due_minor,target_duration_days,
        status,receipt,provider_order_id
      ) values ($1,$2,'publish_6_months',88889,180,'provider_unknown',
        'upgrade_unknown_receipt','order_upgrade_unknown')`,
      [projectId,userId],
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [userId]);
    await db.query(
      `insert into private.site_test_payment_orders
        (project_id,owner_user_id,plan_id,amount_minor,currency,duration_days,status,verification_status,receipt,provider_order_id,provider_payment_id,paid_at)
        values ($1,$2,'publish_3_months',70000,'INR',90,'paid','verified','test_history_receipt','order_test_history','pay_test_history',now()),
        ($1,$2,'publish_1_month',30000,'INR',30,'paid','verified','test_duplicate_receipt','order_fixture_2','pay_fixture_2',now()),
        ($3,$4,'publish_1_month',30000,'INR',30,'paid','verified','test_other_receipt','order_other_test','pay_other_test',now())`,
      [projectId,userId,otherProjectId,otherOwnerId],
    );
    const ownerHistory = await db.query(
      "select * from public.get_my_site_publishing_payment_history(null,50)",
    );
    assert.ok(ownerHistory.rows.length >= 5);
    assert.ok(ownerHistory.rows.every((row: Record<string, any>) => row.project_id !== otherProjectId));
    const paidHistory = ownerHistory.rows.find((row: Record<string, any>) => row.provider_payment_reference_masked === "pay_fi…re_2");
    assert.equal(ownerHistory.rows.filter((row: Record<string, any>) => row.provider_payment_reference_masked === "pay_fi…re_2").length, 1);
    assert.equal(ownerHistory.rows.filter((row: Record<string, any>) => row.provider_payment_reference_masked === "pay_te…tory" && row.customer_payment_status === "paid").length, 1);
    assert.ok(paidHistory, "a paid order should be visible with a masked payment reference");
    assert.equal(paidHistory.customer_payment_status, "paid");
    assert.notEqual(paidHistory.provider_payment_reference_masked, "pay_fixture_2");
    const upgradeHistory = ownerHistory.rows.find((row: Record<string, any>) => row.order_kind === "upgrade" && row.customer_payment_status === "paid");
    assert.ok(upgradeHistory, "a completed upgrade should appear in customer payment history");
    assert.equal(upgradeHistory.plan_id, "publish_6_months");
    assert.equal(upgradeHistory.amount_minor, 88889, "show the prorated amount actually charged, not the target plan sticker price");
    assert.equal(upgradeHistory.customer_payment_status, "paid");
    const uncertainUpgrade = ownerHistory.rows.find((row: Record<string, any>) => row.order_kind === "upgrade" && row.customer_payment_status === "checking_payment");
    assert.ok(uncertainUpgrade, "an uncertain provider order should remain visible");
    assert.equal(uncertainUpgrade.customer_payment_status, "checking_payment");
    assert.notEqual(uncertainUpgrade.order_id, upgradeHistory.order_id);
    const projectHistory = await db.query(
      "select * from public.get_my_site_publishing_payment_history($1::uuid,10)",
      [projectId],
    );
    assert.ok(projectHistory.rows.length >= 2);
    assert.ok(projectHistory.rows.every((row: Record<string, any>) => row.project_id === projectId));
    await assert.rejects(
      () => db.query(
        "select * from public.get_my_site_publishing_payment_history($1::uuid,10)",
        [otherProjectId],
      ),
      /site_operation_not_authorized/,
    );

  } finally {
    await db.close();
  }
});
