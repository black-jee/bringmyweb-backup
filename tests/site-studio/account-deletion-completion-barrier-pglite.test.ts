import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("account deletion completion keeps the barrier until Auth identity is absent", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key);
      create table private.account_deletion_jobs(
        user_id uuid primary key,
        object_paths text[] not null default '{}',
        site_asset_paths text[] not null default '{}'
      );
      create function auth.role() returns text
        language sql stable
        as $$ select current_setting('request.jwt.claim.role', true) $$;
    `);

    const migration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261130020000_harden_account_deletion_completion_barrier.sql", import.meta.url),
    );
    await db.exec(migration);

    const userId = "11111111-1111-4111-8111-111111111111";
    await db.query("insert into auth.users(id) values ($1::uuid)", [userId]);
    await db.query("insert into private.account_deletion_jobs(user_id) values ($1::uuid)", [userId]);

    await db.query("select set_config('request.jwt.claim.role', 'authenticated', false)");
    await assert.rejects(
      () => db.query("select public.complete_account_deletion_storage($1::uuid)", [userId]),
      /service role required/,
    );
    assert.equal(
      (await db.query("select count(*)::int as count from private.account_deletion_jobs where user_id=$1::uuid", [userId])).rows[0].count,
      1,
      "unauthorized caller must not clear the deletion barrier",
    );

    await db.query("select set_config('request.jwt.claim.role', 'service_role', false)");
    await assert.rejects(
      () => db.query("select public.complete_account_deletion_storage($1::uuid)", [userId]),
      /Auth identity still exists; deletion barrier retained/,
    );
    assert.equal(
      (await db.query("select count(*)::int as count from private.account_deletion_jobs where user_id=$1::uuid", [userId])).rows[0].count,
      1,
      "existing Auth identity must keep the deletion barrier",
    );

    await db.query("delete from auth.users where id=$1::uuid", [userId]);
    const result = await db.query(
      "select public.complete_account_deletion_storage($1::uuid) as completed",
      [userId],
    );
    assert.equal(result.rows[0].completed, true);
    assert.equal(
      (await db.query("select count(*)::int as count from private.account_deletion_jobs where user_id=$1::uuid", [userId])).rows[0].count,
      0,
      "job can be cleared after Auth absence is confirmed",
    );
  } finally {
    await db.close();
  }
});
