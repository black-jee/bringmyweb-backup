import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const siteA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const siteB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const siteExpired = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

Deno.test("trial reminder proposal uses server time and deduplicates each active milestone", async () => {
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
        name text not null
      );
      create table public.site_billing_accounts (
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        billing_status text not null,
        trial_ends_at timestamptz
      );
      insert into auth.users(id) values ('${ownerA}'), ('${ownerB}');
      insert into public.site_projects(id, owner_user_id, name) values
        ('${siteA}', '${ownerA}', 'Reminder test site'),
        ('${siteB}', '${ownerB}', 'Other owner site'),
        ('${siteExpired}', '${ownerA}', 'Expired trial site');
      insert into public.site_billing_accounts(project_id, owner_user_id, billing_status, trial_ends_at) values
        ('${siteA}', '${ownerA}', 'trialing', statement_timestamp() + interval '12 hours'),
        ('${siteB}', '${ownerB}', 'trialing', statement_timestamp() + interval '2 hours'),
        ('${siteExpired}', '${ownerA}', 'trialing', statement_timestamp() - interval '1 second');
    `);

    const proposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_trial_reminders_proposal.sql", import.meta.url),
    );
    await db.exec(proposal);

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerA]);
    const at12h = await db.query("select * from public.get_my_site_trial_reminders()");
    assert.equal(at12h.rows.length, 1, "only the signed-in owner's active trial is visible");
    assert.equal(at12h.rows[0].project_id, siteA);
    assert.equal(at12h.rows[0].threshold_minutes, 720, "12-hour threshold is selected at the boundary");
    assert.ok(at12h.rows[0].remaining_seconds > 0 && at12h.rows[0].remaining_seconds <= 12 * 60 * 60);
    assert.ok(at12h.rows[0].server_now, "database server time is returned with the reminder");
    const firstId = at12h.rows[0].reminder_id;

    const repeated = await db.query("select * from public.get_my_site_trial_reminders()");
    assert.equal(repeated.rows.length, 1, "repeated dashboard loads do not duplicate reminders");
    assert.equal(repeated.rows[0].reminder_id, firstId, "same milestone reuses its original delivery row");

    await db.query(
      "update public.site_billing_accounts set trial_ends_at = statement_timestamp() + interval '3 hours' where project_id = $1::uuid",
      [siteA],
    );
    const at3h = await db.query("select * from public.get_my_site_trial_reminders()");
    assert.equal(at3h.rows.length, 1);
    assert.equal(at3h.rows[0].threshold_minutes, 180, "3-hour milestone replaces the stale 12-hour message");
    assert.ok(at3h.rows[0].remaining_seconds > 0 && at3h.rows[0].remaining_seconds <= 3 * 60 * 60);

    await db.query(
      "update public.site_billing_accounts set trial_ends_at = statement_timestamp() + interval '1 hour' where project_id = $1::uuid",
      [siteA],
    );
    const at1h = await db.query("select * from public.get_my_site_trial_reminders()");
    assert.equal(at1h.rows.length, 1);
    assert.equal(at1h.rows[0].threshold_minutes, 60, "1-hour milestone is selected at the boundary");
    assert.ok(at1h.rows[0].remaining_seconds > 0 && at1h.rows[0].remaining_seconds <= 60 * 60);

    const dismissed = await db.query(
      "select public.dismiss_my_site_trial_reminder($1::bigint) as dismissed",
      [at1h.rows[0].reminder_id],
    );
    assert.equal(dismissed.rows[0].dismissed, true);
    const afterDismiss = await db.query("select * from public.get_my_site_trial_reminders()");
    assert.equal(afterDismiss.rows.length, 0, "dismissed reminder does not reappear");

    const reminderCount = await db.query(
      "select count(*)::int as count from private.site_trial_reminder_deliveries where project_id = $1::uuid",
      [siteA],
    );
    assert.equal(reminderCount.rows[0].count, 3, "one ledger row exists for each of the three milestones");

    await db.query(
      "update public.site_billing_accounts set trial_ends_at = statement_timestamp() - interval '1 second' where project_id = $1::uuid",
      [siteA],
    );
    const expired = await db.query("select * from public.get_my_site_trial_reminders()");
    assert.equal(expired.rows.length, 0, "expired trials never show a future reminder");

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerB]);
    const otherOwner = await db.query("select * from public.get_my_site_trial_reminders()");
    assert.equal(otherOwner.rows.length, 1, "other owner sees only their own active trial");
    assert.equal(otherOwner.rows[0].project_id, siteB);

    const privileges = await db.query(`
      select
        has_table_privilege('anon', 'private.site_trial_reminder_deliveries', 'SELECT') as anon_read,
        has_table_privilege('authenticated', 'private.site_trial_reminder_deliveries', 'SELECT') as user_read,
        has_function_privilege('anon', 'public.get_my_site_trial_reminders()', 'EXECUTE') as anon_get,
        has_function_privilege('authenticated', 'public.get_my_site_trial_reminders()', 'EXECUTE') as user_get,
        has_function_privilege('authenticated', 'public.dismiss_my_site_trial_reminder(bigint)', 'EXECUTE') as user_dismiss
    `);
    assert.equal(privileges.rows[0].anon_read, false);
    assert.equal(privileges.rows[0].user_read, false);
    assert.equal(privileges.rows[0].anon_get, false);
    assert.equal(privileges.rows[0].user_get, true);
    assert.equal(privileges.rows[0].user_dismiss, true);
  } finally {
    await db.close();
  }
});
