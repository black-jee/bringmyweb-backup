import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("Production identity baseline provisions least-privilege member profiles from Auth inserts", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (
        id uuid primary key,
        email text,
        raw_user_meta_data jsonb not null default '{}'::jsonb
      );
      create function auth.uid()
      returns uuid
      language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    `);

    const baseline = await Deno.readTextFile(
      new URL("../../supabase/production-baseline/001_identity.sql", import.meta.url),
    );
    await db.exec(baseline);

    const firstUser = "11111111-1111-4111-8111-111111111111";
    const secondUser = "22222222-2222-4222-8222-222222222222";
    const longNameUser = "33333333-3333-4333-8333-333333333333";

    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values ($1::uuid,$2,$3::jsonb)",
      [firstUser, "alice@example.com", JSON.stringify({
        display_name: "Alice",
        platform_role: "owner",
        role: "owner",
        is_admin: true
      })],
    );
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values ($1::uuid,$2,$3::jsonb)",
      [secondUser, "bob@example.com", JSON.stringify({ full_name: "Bob Builder" })],
    );
    await db.query(
      "insert into auth.users(id,email,raw_user_meta_data) values ($1::uuid,$2,$3::jsonb)",
      [longNameUser, "long@example.com", JSON.stringify({ display_name: "X".repeat(120) })],
    );

    const profiles = await db.query(
      "select id::text,display_name,platform_role from public.profiles order by id",
    );
    assert.deepEqual(profiles.rows, [
      { id: firstUser, display_name: "Alice", platform_role: "member" },
      { id: secondUser, display_name: "Bob Builder", platform_role: "member" },
      { id: longNameUser, display_name: "X".repeat(80), platform_role: "member" },
    ]);

    const grants = await db.query(`
      select
        has_table_privilege('anon','public.profiles','select') as anon_select,
        has_table_privilege('authenticated','public.profiles','select') as member_select,
        has_table_privilege('authenticated','public.profiles','insert') as member_insert,
        has_table_privilege('authenticated','public.profiles','update') as member_update,
        has_function_privilege('anon','private.provision_site_studio_profile()','execute') as anon_execute,
        has_function_privilege('authenticated','private.provision_site_studio_profile()','execute') as member_execute
    `);
    assert.deepEqual(grants.rows[0], {
      anon_select: false,
      member_select: true,
      member_insert: false,
      member_update: false,
      anon_execute: false,
      member_execute: false,
    });

    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [firstUser]);
    const ownProfile = await db.query("select id::text,display_name from public.profiles order by id");
    assert.deepEqual(ownProfile.rows, [{ id: firstUser, display_name: "Alice" }]);
    await db.exec("reset role");

    const rls = await db.query(
      "select relrowsecurity,relforcerowsecurity from pg_class where oid='public.profiles'::regclass",
    );
    assert.deepEqual(rls.rows[0], { relrowsecurity: true, relforcerowsecurity: true });
  } finally {
    await db.close();
  }
});
