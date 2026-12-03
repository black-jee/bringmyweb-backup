import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("Production order-history retention migration preserves orders and evidence after account/project deletion", async () => {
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
      create table private.site_publishing_orders(
        id uuid primary key,
        owner_user_id uuid not null references auth.users(id) on delete restrict,
        project_id uuid not null references public.site_projects(id) on delete restrict,
        provider_order_id text,
        provider_payment_id text,
        amount_minor integer not null,
        status text not null
      );
      alter table private.site_publishing_orders enable row level security;
      revoke all on table private.site_publishing_orders from public, anon, authenticated, service_role;

      create table private.site_publishing_payment_evidence(
        provider_event_id text primary key,
        order_id uuid not null references private.site_publishing_orders(id) on delete restrict,
        provider_payment_id text not null,
        amount_minor integer not null
      );
      alter table private.site_publishing_payment_evidence enable row level security;
      revoke all on table private.site_publishing_payment_evidence from public, anon, authenticated, service_role;
    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261127050232_site_publishing_order_history_retention.sql", import.meta.url),
    );
    await db.exec(migration);

    const owner = "11111111-1111-4111-8111-111111111111";
    const project = "22222222-2222-4222-8222-222222222222";
    const order = "33333333-3333-4333-8333-333333333333";
    await db.query("insert into auth.users(id) values ($1::uuid)", [owner]);
    await db.query("insert into public.site_projects(id, owner_user_id) values ($1::uuid, $2::uuid)", [project, owner]);
    await db.query(
      "insert into private.site_publishing_orders(id, owner_user_id, project_id, provider_order_id, provider_payment_id, amount_minor, status) values ($1::uuid, $2::uuid, $3::uuid, 'order_retained', 'pay_retained', 70000, 'paid')",
      [order, owner, project],
    );
    await db.query(
      "insert into private.site_publishing_payment_evidence(provider_event_id, order_id, provider_payment_id, amount_minor) values ('evt_retained', $1::uuid, 'pay_retained', 70000)",
      [order],
    );

    const remainingFks = await db.query(`
      select count(*)::int as count
        from pg_constraint c
        join pg_class t on t.oid = c.conrelid
        join pg_namespace n on n.oid = t.relnamespace
       where n.nspname = 'private'
         and t.relname = 'site_publishing_orders'
         and c.contype = 'f'
         and (
           pg_get_constraintdef(c.oid) like '%REFERENCES auth.users%'
           or pg_get_constraintdef(c.oid) like '%REFERENCES public.site_projects%'
         )
    `);
    assert.equal(remainingFks.rows[0].count, 0);

    await db.query("delete from auth.users where id = $1::uuid", [owner]);
    assert.equal((await db.query("select count(*)::int count from public.site_projects where id = $1::uuid", [project])).rows[0].count, 0);

    const retained = (await db.query(
      "select owner_user_id::text, project_id::text, provider_order_id, provider_payment_id, amount_minor, status from private.site_publishing_orders where id = $1::uuid",
      [order],
    )).rows[0];
    assert.deepEqual(retained, {
      owner_user_id: owner,
      project_id: project,
      provider_order_id: "order_retained",
      provider_payment_id: "pay_retained",
      amount_minor: 70000,
      status: "paid",
    });

    const retainedEvidence = (await db.query(
      "select e.provider_event_id, e.provider_payment_id, e.amount_minor, e.order_id::text from private.site_publishing_payment_evidence e where e.provider_event_id = 'evt_retained'",
    )).rows[0];
    assert.deepEqual(retainedEvidence, {
      provider_event_id: "evt_retained",
      provider_payment_id: "pay_retained",
      amount_minor: 70000,
      order_id: order,
    });

    const access = await db.query(`
      select
        has_table_privilege('anon', 'private.site_publishing_orders', 'select') as anon_select,
        has_table_privilege('authenticated', 'private.site_publishing_orders', 'select') as authenticated_select,
        has_table_privilege('service_role', 'private.site_publishing_orders', 'select') as service_select
    `);
    assert.equal(access.rows[0].anon_select, false);
    assert.equal(access.rows[0].authenticated_select, false);
    assert.equal(access.rows[0].service_select, false);
  } finally {
    await db.close();
  }
});
