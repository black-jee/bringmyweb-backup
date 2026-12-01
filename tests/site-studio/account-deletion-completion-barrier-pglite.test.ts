import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

Deno.test("account deletion barrier requires Auth absence and a manifest-bound Storage receipt", async () => {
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

    const barrierMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261130020000_harden_account_deletion_completion_barrier.sql", import.meta.url),
    );
    const receiptMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261130094259_require_storage_cleanup_receipt_for_account_deletion.sql", import.meta.url),
    );
    const uploadLifecycleMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261130094305_durable_payment_evidence_upload_lifecycle.sql", import.meta.url),
    );
    await db.exec(barrierMigration);
    // The earlier retry-safe account-deletion migration grants this RPC only
    // to service_role. The barrier replacement preserves that existing ACL.
    await db.exec(`
      revoke all on function public.complete_account_deletion_storage(uuid)
        from public, anon, authenticated;
      grant execute on function public.complete_account_deletion_storage(uuid)
        to service_role;
    `);
    await db.exec(receiptMigration);
    await db.exec(uploadLifecycleMigration);

    const userId = "11111111-1111-4111-8111-111111111111";
    await db.query("insert into auth.users(id) values ($1::uuid)", [userId]);
    await db.query(
      `insert into private.payment_evidence_upload_jobs(
         owner_user_id, organizer_id, registration_id, object_path, file_size_bytes, status
       ) values ($1::uuid, '22222222-2222-4222-8222-222222222222'::uuid,
         '33333333-3333-4333-8333-333333333333'::uuid, 'evidence/upload-intent.jpg', 1024, 'recorded')`,
      [userId],
    );
    await db.query(
      "insert into private.account_deletion_jobs(user_id, object_paths, site_asset_paths) values ($1::uuid, ARRAY['evidence/a'], ARRAY['private:project/a'])",
      [userId],
    );
    const capturedPaths = (await db.query(
      "select object_paths from private.account_deletion_jobs where user_id=$1::uuid",
      [userId],
    )).rows[0].object_paths;
    assert.deepEqual(capturedPaths.sort(), ["evidence/a", "evidence/upload-intent.jpg"]);

    await db.query("select set_config('request.jwt.claim.role', 'authenticated', false)");
    await assert.rejects(
      () => db.query("select public.complete_account_deletion_storage($1::uuid)", [userId]),
      /service role required/,
    );

    await db.query("select set_config('request.jwt.claim.role', 'service_role', false)");
    await assert.rejects(
      () => db.query("select public.mark_account_deletion_storage_cleanup_complete($1::uuid)", [userId]),
      /Auth identity still exists; Storage cleanup cannot be finalized/,
    );
    await assert.rejects(
      () => db.query("select public.complete_account_deletion_storage($1::uuid)", [userId]),
      /Auth identity still exists; deletion barrier retained/,
    );
    assert.equal(
      (await db.query("select count(*)::int as count from private.account_deletion_jobs where user_id=$1::uuid", [userId])).rows[0].count,
      1,
    );

    await db.query("delete from auth.users where id=$1::uuid", [userId]);
    await assert.rejects(
      () => db.query("select public.complete_account_deletion_storage($1::uuid)", [userId]),
      /Storage cleanup is not confirmed for the current manifests/,
    );

    const marked = await db.query(
      "select public.mark_account_deletion_storage_cleanup_complete($1::uuid) as marked",
      [userId],
    );
    assert.equal(marked.rows[0].marked, true);

    await db.query(
      "update private.account_deletion_jobs set site_asset_paths = ARRAY['private:project/changed'] where user_id=$1::uuid",
      [userId],
    );
    await assert.rejects(
      () => db.query("select public.complete_account_deletion_storage($1::uuid)", [userId]),
      /Storage cleanup is not confirmed for the current manifests/,
    );

    await db.query(
      "update private.account_deletion_jobs set site_asset_paths = ARRAY['private:project/a'] where user_id=$1::uuid",
      [userId],
    );
    const completed = await db.query(
      "select public.complete_account_deletion_storage($1::uuid) as completed",
      [userId],
    );
    assert.equal(completed.rows[0].completed, true);
    const repeatedReceipt = await db.query(
      "select public.mark_account_deletion_storage_cleanup_complete($1::uuid) as marked",
      [userId],
    );
    assert.equal(repeatedReceipt.rows[0].marked, true, "repeated cleanup receipt is idempotent after concurrent completion");
    const repeatedCompletion = await db.query(
      "select public.complete_account_deletion_storage($1::uuid) as completed",
      [userId],
    );
    assert.equal(repeatedCompletion.rows[0].completed, true, "repeated completion is an idempotent no-op");
    assert.equal(
      (await db.query("select count(*)::int as count from private.account_deletion_jobs where user_id=$1::uuid", [userId])).rows[0].count,
      0,
    );
    assert.equal(
      (await db.query("select count(*)::int as count from private.payment_evidence_upload_jobs where owner_user_id=$1::uuid", [userId])).rows[0].count,
      0,
      "account deletion clears pending payment-evidence upload lifecycle rows only after the Storage receipt is verified",
    );
  } finally {
    await db.close();
  }
});
