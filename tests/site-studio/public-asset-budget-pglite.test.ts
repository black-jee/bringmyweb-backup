import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const projectA = "11111111-1111-4111-8111-111111111111";
const projectB = "22222222-2222-4222-8222-222222222222";
const projectC = "33333333-3333-4333-8333-333333333333";

Deno.test("public asset budget proposal executes and enforces shared request and byte ceilings", async () => {
  const db = new PGlite() as any;

  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema private;
    `);

    const proposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql", import.meta.url),
    );
    await db.exec(proposal);

    const definitions = await db.query(`
      select
        pg_get_functiondef('public.reserve_site_public_asset_request_budget(uuid,integer,integer)'::regprocedure) as request_definition,
        pg_get_functiondef('public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)'::regprocedure) as byte_definition
    `);
    assert.ok(
      definitions.rows[0].request_definition.includes("site_public_asset_budget_window_elapsed_retry"),
      "request reservation must reject a stale window after lock waits",
    );
    assert.ok(
      definitions.rows[0].byte_definition.includes("site_public_asset_budget_window_elapsed_retry"),
      "byte reservation must reject a stale window after lock waits",
    );

    const reserveRequests = async (projectId: string, projectLimit: number, globalLimit: number) => {
      const result = await db.query(
        "select public.reserve_site_public_asset_request_budget($1::uuid, $2::integer, $3::integer) as reserved",
        [projectId, projectLimit, globalLimit],
      );
      return result.rows[0].reserved as boolean;
    };

    assert.equal(await reserveRequests(projectA, 2, 3), true);
    assert.equal(await reserveRequests(projectA, 2, 3), true);
    assert.equal(await reserveRequests(projectA, 2, 3), false, "project ceiling must reject the next request");
    const projectDeniedCounts = await db.query(
      "select scope_kind, request_count from private.site_public_asset_budget_windows where window_started_at = date_bin(interval '60 seconds', clock_timestamp(), timestamptz 'epoch') and (scope_key = $1 or scope_key = '*') order by scope_kind",
      [projectA],
    );
    assert.deepEqual(projectDeniedCounts.rows.map((row: any) => Number(row.request_count)), [2, 2],
      "a project-denied request must not increment either counter");
    assert.equal(await reserveRequests(projectB, 2, 3), true, "another project has its own project ceiling");
    assert.equal(await reserveRequests(projectB, 2, 3), false, "global ceiling must apply across projects");
    const globalDeniedCounts = await db.query(
      "select scope_kind, request_count from private.site_public_asset_budget_windows where window_started_at = date_bin(interval '60 seconds', clock_timestamp(), timestamptz 'epoch') and (scope_key = $1 or scope_key = '*') order by scope_kind",
      [projectB],
    );
    assert.deepEqual(globalDeniedCounts.rows.map((row: any) => Number(row.request_count)), [3, 1],
      "a global-denied request must not partially increment either counter");

    const reserveBytes = async (projectId: string, bytes: number, projectLimit: number, globalLimit: number) => {
      const result = await db.query(
        "select public.reserve_site_public_asset_bytes($1::uuid, $2::bigint, $3::bigint, $4::bigint) as reserved",
        [projectId, bytes, projectLimit, globalLimit],
      );
      return result.rows[0].reserved as boolean;
    };

    assert.equal(await reserveBytes(projectA, 100, 150, 250), true);
    assert.equal(await reserveBytes(projectA, 51, 150, 250), false, "project byte ceiling must reject over-reservation");
    const projectDeniedBytes = await db.query(
      "select scope_kind, bytes_reserved from private.site_public_asset_budget_windows where window_started_at = date_bin(interval '60 seconds', clock_timestamp(), timestamptz 'epoch') and (scope_key = $1 or scope_key = '*') order by scope_kind",
      [projectA],
    );
    assert.deepEqual(projectDeniedBytes.rows.map((row: any) => Number(row.bytes_reserved)), [100, 100],
      "a project byte denial must not increment either byte counter");
    assert.equal(await reserveBytes(projectB, 100, 150, 250), true);
    assert.equal(await reserveBytes(projectB, 51, 150, 250), false, "global byte ceiling must reject over-reservation");
    const globalDeniedBytes = await db.query(
      "select scope_kind, bytes_reserved from private.site_public_asset_budget_windows where window_started_at = date_bin(interval '60 seconds', clock_timestamp(), timestamptz 'epoch') and (scope_key = $1 or scope_key = '*') order by scope_kind",
      [projectB],
    );
    assert.deepEqual(globalDeniedBytes.rows.map((row: any) => Number(row.bytes_reserved)), [200, 100],
      "a global byte denial must not partially increment either byte counter");

    assert.equal(
      await reserveBytes(projectC, 5 * 1024 * 1024, 6 * 1024 * 1024, 6 * 1024 * 1024),
      true,
      "the exact configured 5 MiB bucket maximum must be reservable",
    );
    await assert.rejects(
      () => reserveBytes(projectA, 5 * 1024 * 1024 + 1, 10_000_000, 10_000_000),
      /invalid_site_public_asset_byte_parameters/,
    );
    await assert.rejects(
      () => reserveRequests(projectA, 0, 10),
      /invalid_site_public_asset_budget_parameters/,
    );

    const grants = await db.query(`
      select
        has_function_privilege('anon', 'public.reserve_site_public_asset_request_budget(uuid,integer,integer)', 'EXECUTE') as anon_request,
        has_function_privilege('authenticated', 'public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)', 'EXECUTE') as authenticated_bytes,
        has_function_privilege('service_role', 'public.reserve_site_public_asset_request_budget(uuid,integer,integer)', 'EXECUTE') as service_request,
        has_function_privilege('service_role', 'public.reserve_site_public_asset_bytes(uuid,bigint,bigint,bigint)', 'EXECUTE') as service_bytes,
        has_function_privilege('service_role', 'public.prune_site_public_asset_budget_windows(integer)', 'EXECUTE') as service_prune
    `);
    assert.deepEqual(grants.rows[0], {
      anon_request: false,
      authenticated_bytes: false,
      service_request: true,
      service_bytes: true,
      service_prune: true,
    });

    const hardening = await db.query(`
      select
        p.proname,
        p.prosecdef as security_definer,
        p.proconfig as function_settings,
        has_table_privilege('anon', 'private.site_public_asset_budget_windows', 'SELECT') as anon_select,
        has_table_privilege('anon', 'private.site_public_asset_budget_windows', 'INSERT') as anon_insert,
        has_table_privilege('anon', 'private.site_public_asset_budget_windows', 'UPDATE') as anon_update,
        has_table_privilege('anon', 'private.site_public_asset_budget_windows', 'DELETE') as anon_delete,
        has_table_privilege('authenticated', 'private.site_public_asset_budget_windows', 'SELECT') as authenticated_select,
        has_table_privilege('authenticated', 'private.site_public_asset_budget_windows', 'INSERT') as authenticated_insert,
        has_table_privilege('authenticated', 'private.site_public_asset_budget_windows', 'UPDATE') as authenticated_update,
        has_table_privilege('authenticated', 'private.site_public_asset_budget_windows', 'DELETE') as authenticated_delete,
        has_table_privilege('service_role', 'private.site_public_asset_budget_windows', 'SELECT') as service_role_select,
        has_table_privilege('service_role', 'private.site_public_asset_budget_windows', 'INSERT') as service_role_insert,
        has_table_privilege('service_role', 'private.site_public_asset_budget_windows', 'UPDATE') as service_role_update,
        has_table_privilege('service_role', 'private.site_public_asset_budget_windows', 'DELETE') as service_role_delete,
        c.relrowsecurity as row_level_security
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      cross join pg_class c
      join pg_namespace tn on tn.oid = c.relnamespace
      where n.nspname = 'public'
        and p.proname in (
          'reserve_site_public_asset_request_budget',
          'reserve_site_public_asset_bytes',
          'prune_site_public_asset_budget_windows'
        )
        and tn.nspname = 'private'
        and c.relname = 'site_public_asset_budget_windows'
      order by p.proname
    `);
    assert.equal(hardening.rows.length, 3, "all three budget RPCs must exist");
    for (const row of hardening.rows) {
      assert.equal(row.security_definer, true, `${row.proname} must run as its controlled owner`);
      assert.ok(
        row.function_settings?.includes("search_path=pg_catalog, private"),
        `${row.proname} must pin its search_path`,
      );
      assert.equal(row.anon_select, false, "anon must not read private counters");
      assert.equal(row.anon_insert, false, "anon must not insert private counters");
      assert.equal(row.anon_update, false, "anon must not update private counters");
      assert.equal(row.anon_delete, false, "anon must not delete private counters");
      assert.equal(row.authenticated_select, false, "authenticated users must not read private counters");
      assert.equal(row.authenticated_insert, false, "authenticated users must not insert private counters");
      assert.equal(row.authenticated_update, false, "authenticated users must not update private counters");
      assert.equal(row.authenticated_delete, false, "authenticated users must not delete private counters");
      assert.equal(row.service_role_select, false, "service_role must use RPCs, not direct table access");
      assert.equal(row.service_role_insert, false, "service_role must not insert counters directly");
      assert.equal(row.service_role_update, false, "service_role must not update counters directly");
      assert.equal(row.service_role_delete, false, "service_role must not delete counters directly");
      assert.equal(row.row_level_security, true, "private counter table must keep RLS enabled");
    }

    await db.exec(`
      insert into private.site_public_asset_budget_windows
        (window_started_at, scope_kind, scope_key, request_count, bytes_reserved)
      values
        (clock_timestamp() - interval '49 hours', 'global', '*', 1, 10),
        (clock_timestamp() - interval '47 hours', 'global', '*', 1, 10)
    `);
    const pruned = await db.query(
      "select public.prune_site_public_asset_budget_windows(10) as deleted",
    );
    assert.equal(pruned.rows[0].deleted, 1, "cleanup must remove only rows older than 48 hours");
    const retained = await db.query(
      "select count(*)::integer as count from private.site_public_asset_budget_windows where window_started_at < clock_timestamp() - interval '48 hours'",
    );
    assert.equal(retained.rows[0].count, 0);
  } finally {
    await db.close();
  }
});
