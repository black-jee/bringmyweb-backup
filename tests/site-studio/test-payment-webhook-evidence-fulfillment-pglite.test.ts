import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("verified webhook evidence commits while account deletion is pending, then fulfills separately", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key, banned_until timestamptz, raw_app_meta_data jsonb default '{}'::jsonb);
      create table private.account_deletion_jobs(user_id uuid primary key);
      create table private.site_test_payment_orders(
        id uuid primary key,
        project_id uuid not null,
        owner_user_id uuid not null,
        provider_order_id text not null unique,
        amount_minor integer not null,
        currency text not null,
        status text not null,
        provider_payment_id text,
        duplicate_event_count integer not null default 0,
        webhook_status text not null default 'not_received',
        webhook_received_at timestamptz,
        webhook_processed_at timestamptz,
        updated_at timestamptz not null default now()
      );
      create table private.site_test_payment_webhook_events(
        provider_event_id text primary key,
        order_id uuid not null references private.site_test_payment_orders(id) on delete restrict,
        provider_payment_id text not null,
        payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
        event_created_at timestamptz not null,
        delivery_count integer not null default 1 check (delivery_count > 0),
        processing_status text not null default 'received'
          check (processing_status in ('received','processed','failed')),
        duplicate_of_event_id text,
        received_at timestamptz not null default now(),
        processed_at timestamptz
      );

      create function public.complete_site_test_payment_order(
        p_provider_order_id text,
        p_provider_payment_id text,
        p_amount_minor integer,
        p_currency text
      ) returns table(applied boolean, order_id uuid, project_id uuid, slug text, published_at timestamptz)
      language plpgsql
      as $$
      declare v_order private.site_test_payment_orders%rowtype;
      begin
        if exists(select 1 from private.account_deletion_jobs j
                   join private.site_test_payment_orders o on o.owner_user_id=j.user_id
                  where o.provider_order_id=p_provider_order_id) then
          raise exception 'account_unavailable' using errcode='42501';
        end if;
        select * into v_order from private.site_test_payment_orders
         where provider_order_id=p_provider_order_id;
        return query select true,v_order.id,v_order.project_id,'demo-site'::text,now();
      end;
      $$;
    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql", import.meta.url),
    );
    await db.exec(migration);

    const owner = "11111111-1111-4111-8111-111111111111";
    const project = "22222222-2222-4222-8222-222222222222";
    const order = "33333333-3333-4333-8333-333333333333";
    await db.query("insert into auth.users(id) values ($1::uuid)", [owner]);
    await db.query(
      "insert into private.site_test_payment_orders(id,project_id,owner_user_id,provider_order_id,amount_minor,currency,status) values ($1::uuid,$2::uuid,$3::uuid,'order_test123',30000,'INR','created')",
      [order, project, owner],
    );
    await db.query("insert into private.account_deletion_jobs(user_id) values ($1::uuid)", [owner]);

    const args = [
      "evt_test_123",
      "order_test123",
      "pay_test123",
      30000,
      "INR",
      "2026-11-29T10:00:00Z",
      "a".repeat(64),
    ];
    const evidence = await db.query(
      `select * from public.record_site_test_payment_webhook_evidence(
        $1,$2,$3,$4,$5,$6::timestamptz,$7
      )`,
      args,
    );
    assert.equal(evidence.rows[0].recorded, true);
    assert.equal(evidence.rows[0].duplicate_event, false);

    await assert.rejects(
      () => db.query("select * from public.fulfill_site_test_payment_webhook_evidence($1)", [args[0]]),
      /account_unavailable/,
    );
    assert.equal(
      (await db.query("select processing_status from private.site_test_payment_webhook_events where provider_event_id=$1", [args[0]])).rows[0].processing_status,
      "received",
      "evidence must remain received after fulfillment is withheld",
    );

    await db.query("delete from private.account_deletion_jobs where user_id=$1::uuid", [owner]);
    const fulfilled = await db.query(
      "select * from public.fulfill_site_test_payment_webhook_evidence($1)",
      [args[0]],
    );
    assert.equal(fulfilled.rows[0].slug, "demo-site");
    assert.equal(
      (await db.query("select processing_status from private.site_test_payment_webhook_events where provider_event_id=$1", [args[0]])).rows[0].processing_status,
      "processed",
    );

    const duplicate = await db.query(
      `select * from public.record_site_test_payment_webhook_evidence(
        $1,$2,$3,$4,$5,$6::timestamptz,$7
      )`,
      args,
    );
    assert.equal(duplicate.rows[0].duplicate_event, true);
    assert.equal(
      (await db.query("select delivery_count from private.site_test_payment_webhook_events where provider_event_id=$1", [args[0]])).rows[0].delivery_count,
      2,
    );

    // Checkout API evidence and webhook evidence may independently describe
    // the same captured payment for the same order. The payment lock prevents
    // cross-order reuse without rejecting this valid multi-source evidence.
    const checkoutEvidence = await db.query(
      `select * from public.record_site_test_payment_webhook_evidence(
        $1,$2,$3,$4,$5,$6::timestamptz,$7,$8
      )`,
      ["checkout_pay_test123", args[1], args[2], args[3], args[4], args[5], "b".repeat(64), "checkout_api"],
    );
    assert.equal(checkoutEvidence.rows[0].recorded, true);
    assert.equal(
      (await db.query("select verification_source from private.site_test_payment_webhook_events where provider_event_id=$1", ["checkout_pay_test123"])).rows[0].verification_source,
      "checkout_api",
    );

    await assert.rejects(
      () => db.query(
        `select * from public.record_site_test_payment_webhook_evidence(
          $1,$2,$3,$4,$5,$6::timestamptz,$7
        )`,
        [args[0], args[1], "pay_other", args[3], args[4], args[5], args[6]],
      ),
      /test_payment_webhook_event_id_collision/,
    );
  } finally {
    await db.close();
  }
});
