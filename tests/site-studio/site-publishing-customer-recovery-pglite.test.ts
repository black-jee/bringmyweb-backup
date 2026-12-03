import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("customer publishing-order recovery is authenticated, owner-scoped, and marks stale provider requests ambiguous", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create schema private;

      create table auth.users(id uuid primary key);
      create function auth.uid()
      returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

      create table private.site_publishing_orders(
        id uuid primary key,
        owner_user_id uuid not null,
        project_id uuid not null,
        client_request_id uuid,
        receipt text not null,
        amount_minor integer not null,
        currency text not null,
        status text not null,
        provider_order_id text,
        provider_request_started_at timestamptz
      );
    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261203140000_site_publishing_customer_order_recovery.sql", import.meta.url),
    );
    await db.exec(migration);

    const ownerA = "11111111-1111-4111-8111-111111111111";
    const ownerB = "22222222-2222-4222-8222-222222222222";
    const projectA = "33333333-3333-4333-8333-333333333333";
    const projectB = "44444444-4444-4444-8444-444444444444";
    const requestA = "55555555-5555-4555-8555-555555555555";
    const orderA = "66666666-6666-4666-8666-666666666666";
    const orderB = "77777777-7777-4777-8777-777777777777";
    await db.query(
      `insert into private.site_publishing_orders
        (id, owner_user_id, project_id, client_request_id, receipt, amount_minor, currency, status, provider_request_started_at)
       values
        ($1::uuid,$2::uuid,$3::uuid,$4::uuid,'receipt_a',30000,'INR','requesting',now()-interval '3 minutes'),
        ($5::uuid,$6::uuid,$7::uuid,null,'receipt_b',70000,'INR','created',null)`,
      [orderA, ownerA, projectA, requestA, orderB, ownerB, projectB],
    );

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerA]);
    const own = await db.query(
      "select * from public.get_my_site_publishing_order_reconciliation_context($1::uuid, null, null)",
      [orderA],
    );
    assert.equal(own.rows.length, 1);
    assert.equal(own.rows[0].order_id, orderA);
    assert.equal(own.rows[0].order_status, "provider_unknown", "stale provider creation must be treated as ambiguous, never retried blindly");

    const byRequest = await db.query(
      "select * from public.get_my_site_publishing_order_reconciliation_context(null, $1::uuid, $2::uuid)",
      [projectA, requestA],
    );
    assert.equal(byRequest.rows.length, 1);
    assert.equal(byRequest.rows[0].order_id, orderA);

    const foreignOrder = await db.query(
      "select * from public.get_my_site_publishing_order_reconciliation_context($1::uuid, null, null)",
      [orderB],
    );
    assert.equal(foreignOrder.rows.length, 0, "another customer's order UUID must not reveal order metadata");

    const foreignProject = await db.query(
      "select * from public.get_my_site_publishing_order_reconciliation_context(null, $1::uuid, $2::uuid)",
      [projectB, "88888888-8888-4888-8888-888888888888"],
    );
    assert.equal(foreignProject.rows.length, 0);

    await assert.rejects(
      () => db.query(
        "select * from public.get_my_site_publishing_order_reconciliation_context($1::uuid, $2::uuid, $3::uuid)",
        [orderA, projectA, requestA],
      ),
      /publishing_order_reference_ambiguous/,
    );

    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    await assert.rejects(
      () => db.query("select * from public.get_my_site_publishing_order_reconciliation_context($1::uuid, null, null)", [orderA]),
      /authentication_required/,
    );

    const privileges = await db.query(`
      select
        has_function_privilege('anon', 'public.get_my_site_publishing_order_reconciliation_context(uuid,uuid,uuid)', 'EXECUTE') as anon_can_execute,
        has_function_privilege('authenticated', 'public.get_my_site_publishing_order_reconciliation_context(uuid,uuid,uuid)', 'EXECUTE') as authenticated_can_execute
    `);
    assert.equal(privileges.rows[0].anon_can_execute, false);
    assert.equal(privileges.rows[0].authenticated_can_execute, true);
  } finally {
    await db.close();
  }
});
