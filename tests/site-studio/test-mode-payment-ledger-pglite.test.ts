import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const ownerId = "11111111-1111-4111-8111-111111111111";
const otherOwnerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const projectId = "22222222-2222-4222-8222-222222222222";
const requestId = "33333333-3333-4333-8333-333333333333";

function splitSqlStatements(source: string) {
  const statements: string[] = [];
  let current = "";
  let singleQuoted = false;
  let doubleQuoted = false;
  let lineComment = false;
  let dollarTag: string | null = null;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (lineComment) {
      current += char;
      if (char === "\n") lineComment = false;
      continue;
    }
    if (dollarTag) {
      if (source.startsWith(dollarTag, index)) {
        current += dollarTag;
        index += dollarTag.length - 1;
        dollarTag = null;
      } else current += char;
      continue;
    }
    if (singleQuoted) {
      current += char;
      if (char === "'" && next === "'") {
        current += next;
        index += 1;
      } else if (char === "'") singleQuoted = false;
      continue;
    }
    if (doubleQuoted) {
      current += char;
      if (char === '"' && next === '"') {
        current += next;
        index += 1;
      } else if (char === '"') doubleQuoted = false;
      continue;
    }
    if (char === "-" && next === "-") {
      current += "--";
      index += 1;
      lineComment = true;
      continue;
    }
    if (char === "'") { singleQuoted = true; current += char; continue; }
    if (char === '"') { doubleQuoted = true; current += char; continue; }
    if (char === "$") {
      const tag = source.slice(index).match(/^\$[A-Za-z0-9_]*\$/)?.[0];
      if (tag) { dollarTag = tag; current += tag; index += tag.length - 1; continue; }
    }
    if (char === ";") {
      if (current.trim()) statements.push(current + ";");
      current = "";
    } else current += char;
  }
  if (current.trim()) statements.push(current);
  return statements;
}

Deno.test("verified Test Mode payment atomically grants a Preview entitlement and publishes its owner website", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      -- PGlite test double for the canonical production account-write helper.
      -- The production helper also takes the account-deletion advisory lock.
      create function private.is_active_account_for_write() returns boolean
        language sql volatile
        as $ select coalesce(nullif(current_setting('request.jwt.claim.active', true), '')::boolean, true) $;
      -- PGlite test double for the production Preview release gate.
      create function private.site_preview_publishing_release_ready() returns boolean
        language sql stable as $ select true $;
      create table public.site_projects(
        id uuid primary key, owner_user_id uuid not null references auth.users(id),
        name text not null, slug text not null unique, status text not null,
        updated_at timestamptz not null default now()
      );
      create table public.site_drafts(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        package_id text not null, package_version text not null, schema_version integer not null,
        document jsonb not null default '{}'::jsonb, revision bigint not null default 1,
        updated_at timestamptz not null default now()
      );
      create table public.site_package_releases(
        package_id text not null, package_version text not null,
        schema_version integer not null, is_active boolean not null default true,
        primary key(package_id,package_version,schema_version)
      );
      create table public.site_versions(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        version_number integer not null,
        package_id text not null, package_version text not null,
        schema_version integer not null, document jsonb not null
      );
      create table public.site_publications(
        project_id uuid primary key references public.site_projects(id),
        version_id uuid not null references public.site_versions(id),
        owner_user_id uuid not null references auth.users(id),
        is_published boolean not null default false,
        published_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create table public.site_billing_accounts(
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        billing_status text not null,
        first_published_at timestamptz,
        trial_ends_at timestamptz,
        amount_minor integer not null default 30000,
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
        billing_plan_id text,
        razorpay_order_id text,
        razorpay_payment_id text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      insert into auth.users(id) values
        ('${ownerId}'::uuid),('${otherOwnerId}'::uuid);
      insert into public.site_projects(id,owner_user_id,name,slug,status)
        values ('${projectId}'::uuid,'${ownerId}'::uuid,'Test Site','test-site','draft');
      insert into public.site_package_releases(package_id,package_version,schema_version,is_active)
        values ('tpl_serene_studio_v1','1.0.0',1,true);
      insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document)
        values ('${projectId}'::uuid,'${ownerId}'::uuid,'tpl_serene_studio_v1','1.0.0',1,'{"title":"Test website"}'::jsonb);
    `);
    const proposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_test_payment_ledger_proposal.sql", import.meta.url),
    );
    const statements = splitSqlStatements(proposal);
    for (let index = 0; index < statements.length; index += 1) {
      try {
        await db.exec(statements[index]);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_LEDGER_SQL_STAGE[" + index + "]: " + statements[index].slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const paidOrderRecoveryMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128115000_site_test_payment_paid_order_reconciliation.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(paidOrderRecoveryMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_PAID_ORDER_RECOVERY_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }

    const multiOwnerMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128123000_site_test_payment_lane_multi_owner.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(multiOwnerMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_MULTI_OWNER_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const retryReuseMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128160000_site_test_payment_order_retry_reuse.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(retryReuseMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_RETRY_REUSE_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const verifiedPublicationMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128170000_site_test_payment_verified_publication.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(verifiedPublicationMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_VERIFIED_PUBLICATION_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const verifiedPaidRepairMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128180000_repair_verified_paid_test_order_publication.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(verifiedPaidRepairMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_VERIFIED_PAID_REPAIR_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const activeAccountGuardMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128201500_site_test_payment_active_account_guard.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(activeAccountGuardMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_ACTIVE_ACCOUNT_GUARD_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const canonicalFinalizerMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(canonicalFinalizerMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_CANONICAL_FINALIZER_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ownerId]);

    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, requestId],
      ),
      /test_payment_lane_not_enabled/,
      "ledger is disabled by default",
    );

    await db.query(
      `update private.site_test_payment_lane_settings
          set enabled=true,fixture_project_id=$1::uuid,fixture_owner_user_id=$2::uuid
        where singleton=true`,
      [projectId, ownerId],
    );

    await db.query("select set_config('request.jwt.claim.active','false',false)");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "dddddddd-dddd-4ddd-8ddd-dddddddddddd"],
      ),
      /account_unavailable/,
      "suspended/deletion-pending account cannot create a Test Mode order",
    );
    await db.query("select set_config('request.jwt.claim.active','true',false)");

    const publicationGuard = await db.query(
      "select exists(select 1 from pg_trigger where tgname='site_test_payment_fixture_publication_guard' and not tgisinternal) as blocked",
    );
    assert.equal(publicationGuard.rows[0].blocked, false, "Test Mode is a Preview customer flow and must not retain the old QA-only publication blocker");

    // Every registered package/version is eligible, including an inactive
    // release retained for existing drafts. New creation availability is a
    // separate template-catalog concern.
    const registeredPackages = [
      "tpl_bhavishya_residences_v1",
      "tpl_dimw_universal_business_v1",
      "tpl_imported_website_v1",
      "tpl_leadflow_digital_agency_v1",
      "tpl_lumen_folio_v1",
      "tpl_maison_velour_v1",
      "tpl_vibe_card_v1",
      "tpl_solstice_roastery_v1",
    ];
    for (let index = 0; index < registeredPackages.length; index += 1) {
      const packageId = registeredPackages[index];
      const siteId = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      const isActive = packageId !== "tpl_imported_website_v1";
      await db.query(
        "insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values ($1,'1.0.0',1,$2)",
        [packageId, isActive],
      );
      await db.query(
        "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,$3,$4,'draft')",
        [siteId, ownerId, packageId, "test-" + String(index + 1)],
      );
      await db.query(
        "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version) values ($1::uuid,$2::uuid,$3,'1.0.0',1)",
        [siteId, ownerId, packageId],
      );
      const templateOrder = (await db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [siteId, `44444444-4444-4444-8444-${String(index + 1).padStart(12, "0")}`],
      )).rows[0] as Record<string, any>;
      assert.equal(templateOrder.amount_minor, 30000, `registered template ${packageId} accepts the common Test Mode plan`);
    }

    // A different signed-in owner can order only their own registered draft.
    const otherProjectId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    await db.query(
      "insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values ('tpl_dimw_universal_business_v1','1.0.0',1,true) on conflict do nothing",
    );
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Other Owner Site','other-owner-site','draft')",
      [otherProjectId, otherOwnerId],
    );
    await db.query(
      "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version) values ($1::uuid,$2::uuid,'tpl_dimw_universal_business_v1','1.0.0',1)",
      [otherProjectId, otherOwnerId],
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [otherOwnerId]);
    const otherOwnerOrder = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
      [otherProjectId, "55555555-5555-4555-8555-555555555555"],
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerOrder.order_status, "pending");
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [otherOwnerOrder.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_other_owner') as ok",
      [otherOwnerOrder.order_id],
    )).rows[0].ok, true);
    const otherOwnerPaid = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_other_owner','pay_test_other_owner',30000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerPaid.applied, true);
    assert.equal(otherOwnerPaid.slug, "other-owner-site");
    const otherOwnerPublication = (await db.query(
      "select publication.owner_user_id, project.status from public.site_publications publication join public.site_projects project on project.id=publication.project_id where publication.project_id=$1::uuid",
      [otherProjectId],
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerPublication.owner_user_id, otherOwnerId);
    assert.equal(otherOwnerPublication.status, "published");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "66666666-6666-4666-8666-666666666666"],
      ),
      /test_payment_site_not_available/,
      "an authenticated owner cannot create an order for another owner's draft",
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ownerId]);

    const created = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, requestId],
    )).rows[0] as Record<string, any>;
    assert.equal(created.amount_minor, 70000);
    assert.equal(created.currency, "INR");
    assert.equal(created.duration_days, 90);
    assert.equal(created.order_status, "pending");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_billing_accounts where project_id=$1::uuid",
      [projectId],
    )).rows[0].count, 0, "an unpaid order grants no entitlement");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_publications where project_id=$1::uuid and is_published=true",
      [projectId],
    )).rows[0].count, 0, "an unpaid order does not publish the website");

    const retry = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, requestId],
    )).rows[0] as Record<string, any>;
    assert.equal(retry.order_id, created.order_id, "same intent reuses its ledger row");

    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, false);
    assert.equal((await db.query(
      "select public.mark_site_test_payment_order_provider_unknown($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, true);
    const reconcileContext = (await db.query(
      "select * from public.get_site_test_payment_order_reconciliation_context($1::uuid)",
      [created.order_id],
    )).rows[0] as Record<string, any>;
    assert.equal(reconcileContext.receipt, created.receipt);
    assert.equal(reconcileContext.order_status, "provider_unknown");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_fixture') as ok",
      [created.order_id],
    )).rows[0].ok, true);

    // A fresh click/request ID after Checkout was closed must reuse the same
    // unpaid provider order, not fail or create a second payable order.
    const reopenedCheckout = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, "77777777-7777-4777-8777-777777777777"],
    )).rows[0] as Record<string, any>;
    assert.equal(reopenedCheckout.order_id, created.order_id);
    assert.equal(reopenedCheckout.provider_order_id, "order_test_fixture");
    assert.equal(reopenedCheckout.order_status, "created");

    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "88888888-8888-4888-8888-888888888888"],
      ),
      /test_payment_order_plan_change_blocked/,
      "a different plan cannot silently create a second payable order",
    );

    const verified = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_fixture','pay_test_fixture',70000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(verified.applied, true);

    const callbackReplay = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_fixture','pay_test_fixture',70000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(callbackReplay.applied, false);

    // A paid retry is idempotent only while every entitlement artifact still
    // matches the original payment. Corrupt a critical field and ensure the
    // finalizer refuses to silently repair or extend that paid entitlement.
    await db.query(
      "update public.site_billing_accounts set amount_minor=30000 where project_id=$1::uuid",
      [projectId],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_fixture','pay_test_fixture',70000,'INR')",
      ),
      /test_payment_paid_order_reconciliation_required/,
      "paid retry rejects an active entitlement with mismatched amount",
    );
    await db.query(
      "update public.site_billing_accounts set amount_minor=70000 where project_id=$1::uuid",
      [projectId],
    );

    const webhookArgs = [
      "evt_test_fixture", "order_test_fixture", "pay_test_fixture", 70000,
      "INR", new Date().toISOString(), "a".repeat(64),
    ];
    const webhook = (await db.query(
      "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
      webhookArgs,
    )).rows[0] as Record<string, any>;
    assert.equal(webhook.applied, false, "webhook confirms already-finalized test capture");
    assert.equal(webhook.duplicate_event, false);
    assert.equal(webhook.duplicate_count, 0);

    const duplicateWebhook = (await db.query(
      "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
      webhookArgs,
    )).rows[0] as Record<string, any>;
    assert.equal(duplicateWebhook.duplicate_event, true);
    assert.equal(duplicateWebhook.duplicate_count, 1);

    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
        [...webhookArgs.slice(0,6), "b".repeat(64)],
      ),
      /test_payment_webhook_event_id_collision/,
    );

    const history = (await db.query(
      "select * from public.get_my_site_test_payment_transactions($1::uuid)",
      [projectId],
    )).rows[0] as Record<string, any>;
    assert.equal(history.order_id, "order_test_fixture");
    assert.equal(history.payment_id, "pay_test_fixture");
    assert.equal(history.order_status, "paid");
    assert.equal(history.verification_status, "verified");
    assert.equal(history.webhook_status, "processed");
    assert.equal(history.duplicate_event_count, 1);
    assert.ok(history.checkout_verified_at);
    assert.ok(history.webhook_received_at);
    assert.ok(history.webhook_processed_at);
    assert.ok(history.paid_at);

    const billingRows = await db.query(
      "select billing_status, billing_plan_id, amount_minor, currency, billing_period_end, razorpay_order_id, razorpay_payment_id from public.site_billing_accounts where project_id = $1::uuid",
      [projectId],
    );
    assert.equal(billingRows.rows.length, 1, "verified Test Mode payment creates one paid entitlement");
    assert.equal(billingRows.rows[0].billing_status, "active");
    assert.equal(billingRows.rows[0].billing_plan_id, "publish_3_months");
    assert.equal(billingRows.rows[0].amount_minor, 70000);
    assert.equal(billingRows.rows[0].currency, "INR");
    assert.ok(billingRows.rows[0].billing_period_end);
    assert.equal(billingRows.rows[0].razorpay_order_id, "order_test_fixture");
    assert.equal(billingRows.rows[0].razorpay_payment_id, "pay_test_fixture");
    const publicationRows = await db.query(
      "select p.is_published, p.owner_user_id, p.version_id, v.document, project.status, project.slug from public.site_publications p join public.site_versions v on v.id=p.version_id join public.site_projects project on project.id=p.project_id where p.project_id=$1::uuid",
      [projectId],
    );
    assert.equal(publicationRows.rows.length, 1, "verified Test Mode payment publishes the selected website");
    assert.equal(publicationRows.rows[0].is_published, true);
    assert.equal(publicationRows.rows[0].owner_user_id, ownerId);
    assert.equal(publicationRows.rows[0].status, "published");
    assert.equal(publicationRows.rows[0].slug, "test-site");
    assert.deepEqual(publicationRows.rows[0].document, { title: "Test website" });
    assert.equal(verified.project_id, projectId);
    assert.equal(verified.slug, "test-site");
    assert.ok(verified.published_at);
    assert.equal(callbackReplay.slug, "test-site", "retries return the already-published site");
    assert.equal(webhook.slug, "test-site", "webhook finalization returns the published site");
    assert.equal(duplicateWebhook.slug, "test-site", "duplicate webhook delivery preserves publication");
    // A legacy paid/verified order without an entitlement/publication is repairable
    // only after the caller revalidates the exact recorded payment with Razorpay.
    const repairProjectId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Legacy Paid Site','legacy-paid-site','draft')",
      [repairProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"Legacy paid draft\"}'::jsonb)",
      [repairProjectId, ownerId],
    );
    const repairOrder = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month','dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid)",
      [repairProjectId],
    )).rows[0] as Record<string, any>;
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_legacy_paid') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true);
    await db.query(
      `update private.site_test_payment_orders
          set status='paid', provider_payment_id='pay_test_legacy_paid',
              verification_status='verified', checkout_verified_at=now(), paid_at=now()
        where id=$1::uuid`,
      [repairOrder.order_id],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_legacy_paid','pay_test_wrong',30000,'INR')",
      ),
      /test_payment_payment_id_collision/,
      "legacy paid rows cannot be repaired with a different payment reference",
    );
    const paidRecoveryContext = (await db.query(
      "select * from public.get_site_test_payment_order_reconciliation_context($1::uuid)",
      [repairOrder.order_id],
    )).rows[0] as Record<string, any>;
    assert.equal(paidRecoveryContext.order_status, "paid", "trusted reconciliation can locate a legacy paid row awaiting publication repair");
    assert.equal(paidRecoveryContext.provider_order_id, "order_test_legacy_paid");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_legacy_paid') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true, "reconciliation may confirm the exact provider order on a paid row");
    assert.equal((await db.query(
      "select status,provider_order_id from private.site_test_payment_orders where id=$1::uuid",
      [repairOrder.order_id],
    )).rows[0].status, "paid", "confirming a provider reference must never downgrade paid status");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_conflict') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, false, "paid rows reject a different provider order reference");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid)",
        [repairProjectId],
      ),
      /test_payment_paid_order_reconciliation_required/,
      "a legacy paid row blocks a second payable order until provider reconciliation repairs it",
    );
    const repaired = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_legacy_paid','pay_test_legacy_paid',30000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(repaired.applied, true);
    assert.equal(repaired.slug, "legacy-paid-site");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_billing_accounts where project_id=$1::uuid",
      [repairProjectId],
    )).rows[0].count, 1);
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_publications where project_id=$1::uuid and is_published=true",
      [repairProjectId],
    )).rows[0].count, 1);
    // Execute the actual expiry worker, then recover its retained publication
    // through the canonical finalizer. No replacement version may be created.
    const expiryMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261126104738_site_studio_entitlement_lifecycle.sql", import.meta.url),
    );
    const expiryFunction = expiryMigration.match(
      /create or replace function public\.expire_site_publication_entitlements\([\s\S]*?\$function\$\s*;/i,
    );
    assert.ok(expiryFunction, "load the actual production expiry worker");
    await db.exec(expiryFunction[0]);

    const pausedProjectId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const pausedVersionId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    const pausedRequestId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    const originalPublishedAt = "2026-11-27T08:00:00.000Z";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Expired Trial Site','expired-trial-site','published')",
      [pausedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,7,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"original trial version\"}'::jsonb)",
      [pausedVersionId, pausedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,true,$4::timestamptz)",
      [pausedProjectId, pausedVersionId, ownerId, originalPublishedAt],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'trialing','2026-11-26T08:00:00Z','2026-11-27T08:00:00Z')",
      [pausedProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_expired_trial_restore','order_test_expired_trial_restore','created','pending')`,
      [pausedProjectId, ownerId, pausedRequestId],
    );
    assert.equal((await db.query(
      "select public.expire_site_publication_entitlements('2026-11-27T08:00:01Z'::timestamptz,10) as paused",
    )).rows[0].paused, 1, "the real expiry worker pauses the trial");
    const expiredSnapshot = (await db.query(
      "select b.billing_status,p.status as project_status,pub.is_published,pub.version_id,pub.published_at from public.site_billing_accounts b join public.site_projects p on p.id=b.project_id join public.site_publications pub on pub.project_id=p.id where b.project_id=$1::uuid",
      [pausedProjectId],
    )).rows[0];
    assert.equal(expiredSnapshot.billing_status, "paused");
    assert.equal(expiredSnapshot.project_status, "draft");
    assert.equal(expiredSnapshot.is_published, false);
    assert.equal(expiredSnapshot.version_id, pausedVersionId);
    assert.equal(new Date(expiredSnapshot.published_at).toISOString(), originalPublishedAt);

    const restored = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_expired_trial_restore','pay_test_expired_trial_restore',30000,'INR')",
    )).rows[0];
    assert.equal(restored.applied, true);
    assert.equal(restored.slug, "expired-trial-site");
    const restoredSnapshot = (await db.query(
      `select b.billing_status,b.billing_period_start,b.billing_period_end,b.last_payment_at,
              p.status as project_status,pub.is_published,pub.version_id,pub.published_at,
              v.version_number,
              (select count(*)::int from public.site_versions all_versions
                where all_versions.project_id=p.id) as version_count
         from public.site_billing_accounts b
         join public.site_projects p on p.id=b.project_id
         join public.site_publications pub on pub.project_id=p.id
         join public.site_versions v on v.id=pub.version_id
        where b.project_id=$1::uuid`,
      [pausedProjectId],
    )).rows[0];
    assert.equal(restoredSnapshot.billing_status, "active");
    assert.equal(restoredSnapshot.project_status, "published");
    assert.equal(restoredSnapshot.is_published, true);
    assert.equal(restoredSnapshot.version_id, pausedVersionId, "restore must retain exact version identity");
    assert.equal(new Date(restoredSnapshot.published_at).toISOString(), originalPublishedAt, "restore must retain original publication time");
    assert.equal(restoredSnapshot.version_number, 7);
    assert.equal(restoredSnapshot.version_count, 1, "recovery must not create a new version");
    const paidAnchor = new Date(restoredSnapshot.billing_period_start).toISOString();
    assert.equal(new Date(restoredSnapshot.last_payment_at).toISOString(), paidAnchor);
    const paidEnd = new Date(restoredSnapshot.billing_period_end).toISOString();
    const retryRestore = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_expired_trial_restore','pay_test_expired_trial_restore',30000,'INR')",
    )).rows[0];
    assert.equal(retryRestore.applied, false, "recovery retry is idempotent");
    const retrySnapshot = (await db.query(
      "select billing_period_start,billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
      [pausedProjectId],
    )).rows[0];
    assert.equal(new Date(retrySnapshot.billing_period_start).toISOString(), paidAnchor);
    assert.equal(new Date(retrySnapshot.billing_period_end).toISOString(), paidEnd);

    // A still-published expired trial is converted in place, without changing
    // its original publication timestamp or version pointer.
    const trialProjectId = "abababab-abab-4bab-8bab-abababababab";
    const trialVersionId = "acacacac-acac-4cac-8cac-acacacacacac";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Published Trial Site','published-trial-site','published')",
      [trialProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,4,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"published trial\"}'::jsonb)",
      [trialVersionId, trialProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,true,'2026-11-26T07:00:00Z')",
      [trialProjectId, trialVersionId, ownerId],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'trialing','2026-11-25T07:00:00Z','2026-11-26T07:00:00Z')",
      [trialProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_published_trial_conversion','order_test_published_trial_conversion','created','pending')`,
      [trialProjectId, ownerId, "adadadad-adad-4dad-8dad-adadadadadad"],
    );
    const converted = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_published_trial_conversion','pay_test_published_trial_conversion',30000,'INR')",
    )).rows[0];
    assert.equal(converted.applied, true);
    const convertedSnapshot = (await db.query(
      "select b.billing_status,pub.version_id,pub.published_at,(select count(*)::int from public.site_versions v where v.project_id=pub.project_id) as version_count from public.site_billing_accounts b join public.site_publications pub on pub.project_id=b.project_id where b.project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    assert.equal(convertedSnapshot.billing_status, "active");
    assert.equal(convertedSnapshot.version_id, trialVersionId);
    assert.equal(new Date(convertedSnapshot.published_at).toISOString(), "2026-11-26T07:00:00.000Z");
    assert.equal(convertedSnapshot.version_count, 1);
    const convertedBilling = (await db.query(
      "select billing_period_start,billing_period_end,last_payment_at from public.site_billing_accounts where project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    const convertedPaidAt = new Date(convertedBilling.billing_period_start).toISOString();
    const convertedPeriodEnd = new Date(convertedBilling.billing_period_end).toISOString();
    assert.equal(new Date(convertedBilling.last_payment_at).toISOString(), convertedPaidAt);
    const conversionRetry = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_published_trial_conversion','pay_test_published_trial_conversion',30000,'INR')",
    )).rows[0];
    assert.equal(conversionRetry.applied, false);
    const conversionRetryBilling = (await db.query(
      "select billing_period_start,billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    assert.equal(new Date(conversionRetryBilling.billing_period_start).toISOString(), convertedPaidAt);
    assert.equal(new Date(conversionRetryBilling.billing_period_end).toISOString(), convertedPeriodEnd);

    // A nominally expired trial with any old payment reference is not a
    // trial-only entitlement and must fail closed rather than be overwritten.
    const malformedProjectId = "bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Malformed Trial','malformed-trial','draft')",
      [malformedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,razorpay_order_id) values ($1::uuid,$2::uuid,'paused','2026-11-25T07:00:00Z','2026-11-26T07:00:00Z','order_old_unrelated')",
      [malformedProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_malformed_trial','order_test_malformed_trial','created','pending')`,
      [malformedProjectId, ownerId, "cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd"],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_malformed_trial','pay_test_malformed_trial',30000,'INR')",
      ),
      /test_payment_site_has_unreconciled_billing_history/,
      "a paused trial with a stale payment reference cannot be converted",
    );

    // Trial recovery requires a real first-publication timestamp and an
    // exact 24-hour trial window. Missing or shortened timestamps are not
    // inferred or repaired from the current date.
    const malformedTrialCases = [
      {
        projectId: "e8e8e8e8-e8e8-48e8-88e8-e8e8e8e8e8e8",
        requestId: "e9e9e9e9-e9e9-49e9-89e9-e9e9e9e9e9e9",
        orderId: "order_test_trial_23h",
        receipt: "test_trial_23h",
        firstPublishedAt: "2026-11-25T07:00:00Z",
        trialEndsAt: "2026-11-26T06:00:00Z",
      },
      {
        projectId: "eaeaeaea-eaea-4aea-8aea-eaeaeaeaeaea",
        requestId: "ebebebeb-ebeb-4beb-8beb-ebebebebebeb",
        orderId: "order_test_trial_missing_start",
        receipt: "test_trial_missing_start",
        firstPublishedAt: null,
        trialEndsAt: "2026-11-26T07:00:00Z",
      },
    ];
    for (const trialCase of malformedTrialCases) {
      await db.query(
        "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Malformed Trial Timestamp',$3,'draft')",
        [trialCase.projectId, ownerId, trialCase.receipt],
      );
      await db.query(
        "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'paused',$3::timestamptz,$4::timestamptz)",
        [trialCase.projectId, ownerId, trialCase.firstPublishedAt, trialCase.trialEndsAt],
      );
      await db.query(
        `insert into private.site_test_payment_orders(
          project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
          duration_days,receipt,provider_order_id,status,verification_status
        ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
          $4,$5,'created','pending')`,
        [trialCase.projectId, ownerId, trialCase.requestId, trialCase.receipt, trialCase.orderId],
      );
      await assert.rejects(
        () => db.query(
          "select * from public.complete_site_test_payment_order($1,'pay_test_invalid_trial_timestamp',30000,'INR')",
          [trialCase.orderId],
        ),
        /test_payment_site_has_unreconciled_billing_history/,
        "trial recovery rejects invalid or missing 24-hour trial timestamps",
      );
    }

    // Both release gates must remain fail-closed in the canonical finalizer.
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_readiness_gate','order_test_readiness_gate','created','pending')`,
      [projectId, ownerId, "dedededed-dede-4ded-8ded-dededededede"],
    );
    await db.exec(`create or replace function private.site_preview_publishing_release_ready()
      returns boolean language sql stable as $ select false import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const ownerId = "11111111-1111-4111-8111-111111111111";
const otherOwnerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const projectId = "22222222-2222-4222-8222-222222222222";
const requestId = "33333333-3333-4333-8333-333333333333";

function splitSqlStatements(source: string) {
  const statements: string[] = [];
  let current = "";
  let singleQuoted = false;
  let doubleQuoted = false;
  let lineComment = false;
  let dollarTag: string | null = null;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (lineComment) {
      current += char;
      if (char === "\n") lineComment = false;
      continue;
    }
    if (dollarTag) {
      if (source.startsWith(dollarTag, index)) {
        current += dollarTag;
        index += dollarTag.length - 1;
        dollarTag = null;
      } else current += char;
      continue;
    }
    if (singleQuoted) {
      current += char;
      if (char === "'" && next === "'") {
        current += next;
        index += 1;
      } else if (char === "'") singleQuoted = false;
      continue;
    }
    if (doubleQuoted) {
      current += char;
      if (char === '"' && next === '"') {
        current += next;
        index += 1;
      } else if (char === '"') doubleQuoted = false;
      continue;
    }
    if (char === "-" && next === "-") {
      current += "--";
      index += 1;
      lineComment = true;
      continue;
    }
    if (char === "'") { singleQuoted = true; current += char; continue; }
    if (char === '"') { doubleQuoted = true; current += char; continue; }
    if (char === "$") {
      const tag = source.slice(index).match(/^\$[A-Za-z0-9_]*\$/)?.[0];
      if (tag) { dollarTag = tag; current += tag; index += tag.length - 1; continue; }
    }
    if (char === ";") {
      if (current.trim()) statements.push(current + ";");
      current = "";
    } else current += char;
  }
  if (current.trim()) statements.push(current);
  return statements;
}

Deno.test("verified Test Mode payment atomically grants a Preview entitlement and publishes its owner website", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      -- PGlite test double for the canonical production account-write helper.
      -- The production helper also takes the account-deletion advisory lock.
      create function private.is_active_account_for_write() returns boolean
        language sql volatile
        as $ select coalesce(nullif(current_setting('request.jwt.claim.active', true), '')::boolean, true) $;
      -- PGlite test double for the production Preview release gate.
      create function private.site_preview_publishing_release_ready() returns boolean
        language sql stable as $ select true $;
      create table public.site_projects(
        id uuid primary key, owner_user_id uuid not null references auth.users(id),
        name text not null, slug text not null unique, status text not null,
        updated_at timestamptz not null default now()
      );
      create table public.site_drafts(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        package_id text not null, package_version text not null, schema_version integer not null,
        document jsonb not null default '{}'::jsonb, revision bigint not null default 1,
        updated_at timestamptz not null default now()
      );
      create table public.site_package_releases(
        package_id text not null, package_version text not null,
        schema_version integer not null, is_active boolean not null default true,
        primary key(package_id,package_version,schema_version)
      );
      create table public.site_versions(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        version_number integer not null,
        package_id text not null, package_version text not null,
        schema_version integer not null, document jsonb not null
      );
      create table public.site_publications(
        project_id uuid primary key references public.site_projects(id),
        version_id uuid not null references public.site_versions(id),
        owner_user_id uuid not null references auth.users(id),
        is_published boolean not null default false,
        published_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create table public.site_billing_accounts(
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        billing_status text not null,
        first_published_at timestamptz,
        trial_ends_at timestamptz,
        amount_minor integer not null default 30000,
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
        billing_plan_id text,
        razorpay_order_id text,
        razorpay_payment_id text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      insert into auth.users(id) values
        ('${ownerId}'::uuid),('${otherOwnerId}'::uuid);
      insert into public.site_projects(id,owner_user_id,name,slug,status)
        values ('${projectId}'::uuid,'${ownerId}'::uuid,'Test Site','test-site','draft');
      insert into public.site_package_releases(package_id,package_version,schema_version,is_active)
        values ('tpl_serene_studio_v1','1.0.0',1,true);
      insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document)
        values ('${projectId}'::uuid,'${ownerId}'::uuid,'tpl_serene_studio_v1','1.0.0',1,'{"title":"Test website"}'::jsonb);
    `);
    const proposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_test_payment_ledger_proposal.sql", import.meta.url),
    );
    const statements = splitSqlStatements(proposal);
    for (let index = 0; index < statements.length; index += 1) {
      try {
        await db.exec(statements[index]);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_LEDGER_SQL_STAGE[" + index + "]: " + statements[index].slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const paidOrderRecoveryMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128115000_site_test_payment_paid_order_reconciliation.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(paidOrderRecoveryMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_PAID_ORDER_RECOVERY_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }

    const multiOwnerMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128123000_site_test_payment_lane_multi_owner.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(multiOwnerMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_MULTI_OWNER_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const retryReuseMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128160000_site_test_payment_order_retry_reuse.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(retryReuseMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_RETRY_REUSE_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const verifiedPublicationMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128170000_site_test_payment_verified_publication.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(verifiedPublicationMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_VERIFIED_PUBLICATION_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const verifiedPaidRepairMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128180000_repair_verified_paid_test_order_publication.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(verifiedPaidRepairMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_VERIFIED_PAID_REPAIR_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const activeAccountGuardMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128201500_site_test_payment_active_account_guard.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(activeAccountGuardMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_ACTIVE_ACCOUNT_GUARD_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const canonicalFinalizerMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(canonicalFinalizerMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_CANONICAL_FINALIZER_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ownerId]);

    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, requestId],
      ),
      /test_payment_lane_not_enabled/,
      "ledger is disabled by default",
    );

    await db.query(
      `update private.site_test_payment_lane_settings
          set enabled=true,fixture_project_id=$1::uuid,fixture_owner_user_id=$2::uuid
        where singleton=true`,
      [projectId, ownerId],
    );

    await db.query("select set_config('request.jwt.claim.active','false',false)");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "dddddddd-dddd-4ddd-8ddd-dddddddddddd"],
      ),
      /account_unavailable/,
      "suspended/deletion-pending account cannot create a Test Mode order",
    );
    await db.query("select set_config('request.jwt.claim.active','true',false)");

    const publicationGuard = await db.query(
      "select exists(select 1 from pg_trigger where tgname='site_test_payment_fixture_publication_guard' and not tgisinternal) as blocked",
    );
    assert.equal(publicationGuard.rows[0].blocked, false, "Test Mode is a Preview customer flow and must not retain the old QA-only publication blocker");

    // Every registered package/version is eligible, including an inactive
    // release retained for existing drafts. New creation availability is a
    // separate template-catalog concern.
    const registeredPackages = [
      "tpl_bhavishya_residences_v1",
      "tpl_dimw_universal_business_v1",
      "tpl_imported_website_v1",
      "tpl_leadflow_digital_agency_v1",
      "tpl_lumen_folio_v1",
      "tpl_maison_velour_v1",
      "tpl_vibe_card_v1",
      "tpl_solstice_roastery_v1",
    ];
    for (let index = 0; index < registeredPackages.length; index += 1) {
      const packageId = registeredPackages[index];
      const siteId = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      const isActive = packageId !== "tpl_imported_website_v1";
      await db.query(
        "insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values ($1,'1.0.0',1,$2)",
        [packageId, isActive],
      );
      await db.query(
        "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,$3,$4,'draft')",
        [siteId, ownerId, packageId, "test-" + String(index + 1)],
      );
      await db.query(
        "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version) values ($1::uuid,$2::uuid,$3,'1.0.0',1)",
        [siteId, ownerId, packageId],
      );
      const templateOrder = (await db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [siteId, `44444444-4444-4444-8444-${String(index + 1).padStart(12, "0")}`],
      )).rows[0] as Record<string, any>;
      assert.equal(templateOrder.amount_minor, 30000, `registered template ${packageId} accepts the common Test Mode plan`);
    }

    // A different signed-in owner can order only their own registered draft.
    const otherProjectId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    await db.query(
      "insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values ('tpl_dimw_universal_business_v1','1.0.0',1,true) on conflict do nothing",
    );
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Other Owner Site','other-owner-site','draft')",
      [otherProjectId, otherOwnerId],
    );
    await db.query(
      "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version) values ($1::uuid,$2::uuid,'tpl_dimw_universal_business_v1','1.0.0',1)",
      [otherProjectId, otherOwnerId],
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [otherOwnerId]);
    const otherOwnerOrder = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
      [otherProjectId, "55555555-5555-4555-8555-555555555555"],
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerOrder.order_status, "pending");
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [otherOwnerOrder.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_other_owner') as ok",
      [otherOwnerOrder.order_id],
    )).rows[0].ok, true);
    const otherOwnerPaid = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_other_owner','pay_test_other_owner',30000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerPaid.applied, true);
    assert.equal(otherOwnerPaid.slug, "other-owner-site");
    const otherOwnerPublication = (await db.query(
      "select publication.owner_user_id, project.status from public.site_publications publication join public.site_projects project on project.id=publication.project_id where publication.project_id=$1::uuid",
      [otherProjectId],
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerPublication.owner_user_id, otherOwnerId);
    assert.equal(otherOwnerPublication.status, "published");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "66666666-6666-4666-8666-666666666666"],
      ),
      /test_payment_site_not_available/,
      "an authenticated owner cannot create an order for another owner's draft",
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ownerId]);

    const created = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, requestId],
    )).rows[0] as Record<string, any>;
    assert.equal(created.amount_minor, 70000);
    assert.equal(created.currency, "INR");
    assert.equal(created.duration_days, 90);
    assert.equal(created.order_status, "pending");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_billing_accounts where project_id=$1::uuid",
      [projectId],
    )).rows[0].count, 0, "an unpaid order grants no entitlement");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_publications where project_id=$1::uuid and is_published=true",
      [projectId],
    )).rows[0].count, 0, "an unpaid order does not publish the website");

    const retry = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, requestId],
    )).rows[0] as Record<string, any>;
    assert.equal(retry.order_id, created.order_id, "same intent reuses its ledger row");

    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, false);
    assert.equal((await db.query(
      "select public.mark_site_test_payment_order_provider_unknown($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, true);
    const reconcileContext = (await db.query(
      "select * from public.get_site_test_payment_order_reconciliation_context($1::uuid)",
      [created.order_id],
    )).rows[0] as Record<string, any>;
    assert.equal(reconcileContext.receipt, created.receipt);
    assert.equal(reconcileContext.order_status, "provider_unknown");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_fixture') as ok",
      [created.order_id],
    )).rows[0].ok, true);

    // A fresh click/request ID after Checkout was closed must reuse the same
    // unpaid provider order, not fail or create a second payable order.
    const reopenedCheckout = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, "77777777-7777-4777-8777-777777777777"],
    )).rows[0] as Record<string, any>;
    assert.equal(reopenedCheckout.order_id, created.order_id);
    assert.equal(reopenedCheckout.provider_order_id, "order_test_fixture");
    assert.equal(reopenedCheckout.order_status, "created");

    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "88888888-8888-4888-8888-888888888888"],
      ),
      /test_payment_order_plan_change_blocked/,
      "a different plan cannot silently create a second payable order",
    );

    const verified = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_fixture','pay_test_fixture',70000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(verified.applied, true);

    const callbackReplay = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_fixture','pay_test_fixture',70000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(callbackReplay.applied, false);

    const webhookArgs = [
      "evt_test_fixture", "order_test_fixture", "pay_test_fixture", 70000,
      "INR", new Date().toISOString(), "a".repeat(64),
    ];
    const webhook = (await db.query(
      "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
      webhookArgs,
    )).rows[0] as Record<string, any>;
    assert.equal(webhook.applied, false, "webhook confirms already-finalized test capture");
    assert.equal(webhook.duplicate_event, false);
    assert.equal(webhook.duplicate_count, 0);

    const duplicateWebhook = (await db.query(
      "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
      webhookArgs,
    )).rows[0] as Record<string, any>;
    assert.equal(duplicateWebhook.duplicate_event, true);
    assert.equal(duplicateWebhook.duplicate_count, 1);

    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
        [...webhookArgs.slice(0,6), "b".repeat(64)],
      ),
      /test_payment_webhook_event_id_collision/,
    );

    const history = (await db.query(
      "select * from public.get_my_site_test_payment_transactions($1::uuid)",
      [projectId],
    )).rows[0] as Record<string, any>;
    assert.equal(history.order_id, "order_test_fixture");
    assert.equal(history.payment_id, "pay_test_fixture");
    assert.equal(history.order_status, "paid");
    assert.equal(history.verification_status, "verified");
    assert.equal(history.webhook_status, "processed");
    assert.equal(history.duplicate_event_count, 1);
    assert.ok(history.checkout_verified_at);
    assert.ok(history.webhook_received_at);
    assert.ok(history.webhook_processed_at);
    assert.ok(history.paid_at);

    const billingRows = await db.query(
      "select billing_status, billing_plan_id, amount_minor, currency, billing_period_end, razorpay_order_id, razorpay_payment_id from public.site_billing_accounts where project_id = $1::uuid",
      [projectId],
    );
    assert.equal(billingRows.rows.length, 1, "verified Test Mode payment creates one paid entitlement");
    assert.equal(billingRows.rows[0].billing_status, "active");
    assert.equal(billingRows.rows[0].billing_plan_id, "publish_3_months");
    assert.equal(billingRows.rows[0].amount_minor, 70000);
    assert.equal(billingRows.rows[0].currency, "INR");
    assert.ok(billingRows.rows[0].billing_period_end);
    assert.equal(billingRows.rows[0].razorpay_order_id, "order_test_fixture");
    assert.equal(billingRows.rows[0].razorpay_payment_id, "pay_test_fixture");
    const publicationRows = await db.query(
      "select p.is_published, p.owner_user_id, p.version_id, v.document, project.status, project.slug from public.site_publications p join public.site_versions v on v.id=p.version_id join public.site_projects project on project.id=p.project_id where p.project_id=$1::uuid",
      [projectId],
    );
    assert.equal(publicationRows.rows.length, 1, "verified Test Mode payment publishes the selected website");
    assert.equal(publicationRows.rows[0].is_published, true);
    assert.equal(publicationRows.rows[0].owner_user_id, ownerId);
    assert.equal(publicationRows.rows[0].status, "published");
    assert.equal(publicationRows.rows[0].slug, "test-site");
    assert.deepEqual(publicationRows.rows[0].document, { title: "Test website" });
    assert.equal(verified.project_id, projectId);
    assert.equal(verified.slug, "test-site");
    assert.ok(verified.published_at);
    assert.equal(callbackReplay.slug, "test-site", "retries return the already-published site");
    assert.equal(webhook.slug, "test-site", "webhook finalization returns the published site");
    assert.equal(duplicateWebhook.slug, "test-site", "duplicate webhook delivery preserves publication");
    // A legacy paid/verified order without an entitlement/publication is repairable
    // only after the caller revalidates the exact recorded payment with Razorpay.
    const repairProjectId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Legacy Paid Site','legacy-paid-site','draft')",
      [repairProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"Legacy paid draft\"}'::jsonb)",
      [repairProjectId, ownerId],
    );
    const repairOrder = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month','dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid)",
      [repairProjectId],
    )).rows[0] as Record<string, any>;
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_legacy_paid') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true);
    await db.query(
      `update private.site_test_payment_orders
          set status='paid', provider_payment_id='pay_test_legacy_paid',
              verification_status='verified', checkout_verified_at=now(), paid_at=now()
        where id=$1::uuid`,
      [repairOrder.order_id],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_legacy_paid','pay_test_wrong',30000,'INR')",
      ),
      /test_payment_payment_id_collision/,
      "legacy paid rows cannot be repaired with a different payment reference",
    );
    const paidRecoveryContext = (await db.query(
      "select * from public.get_site_test_payment_order_reconciliation_context($1::uuid)",
      [repairOrder.order_id],
    )).rows[0] as Record<string, any>;
    assert.equal(paidRecoveryContext.order_status, "paid", "trusted reconciliation can locate a legacy paid row awaiting publication repair");
    assert.equal(paidRecoveryContext.provider_order_id, "order_test_legacy_paid");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_legacy_paid') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true, "reconciliation may confirm the exact provider order on a paid row");
    assert.equal((await db.query(
      "select status,provider_order_id from private.site_test_payment_orders where id=$1::uuid",
      [repairOrder.order_id],
    )).rows[0].status, "paid", "confirming a provider reference must never downgrade paid status");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_conflict') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, false, "paid rows reject a different provider order reference");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid)",
        [repairProjectId],
      ),
      /test_payment_paid_order_reconciliation_required/,
      "a legacy paid row blocks a second payable order until provider reconciliation repairs it",
    );
    const repaired = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_legacy_paid','pay_test_legacy_paid',30000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(repaired.applied, true);
    assert.equal(repaired.slug, "legacy-paid-site");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_billing_accounts where project_id=$1::uuid",
      [repairProjectId],
    )).rows[0].count, 1);
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_publications where project_id=$1::uuid and is_published=true",
      [repairProjectId],
    )).rows[0].count, 1);
    // Execute the actual expiry worker, then recover its retained publication
    // through the canonical finalizer. No replacement version may be created.
    const expiryMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261126104738_site_studio_entitlement_lifecycle.sql", import.meta.url),
    );
    const expiryFunction = expiryMigration.match(
      /create or replace function public\.expire_site_publication_entitlements\([\s\S]*?\$function\$\s*;/i,
    );
    assert.ok(expiryFunction, "load the actual production expiry worker");
    await db.exec(expiryFunction[0]);

    const pausedProjectId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const pausedVersionId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    const pausedRequestId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    const originalPublishedAt = "2026-11-27T08:00:00.000Z";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Expired Trial Site','expired-trial-site','published')",
      [pausedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,7,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"original trial version\"}'::jsonb)",
      [pausedVersionId, pausedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,true,$4::timestamptz)",
      [pausedProjectId, pausedVersionId, ownerId, originalPublishedAt],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'trialing','2026-11-26T08:00:00Z','2026-11-27T08:00:00Z')",
      [pausedProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_expired_trial_restore','order_test_expired_trial_restore','created','pending')`,
      [pausedProjectId, ownerId, pausedRequestId],
    );
    assert.equal((await db.query(
      "select public.expire_site_publication_entitlements('2026-11-27T08:00:01Z'::timestamptz,10) as paused",
    )).rows[0].paused, 1, "the real expiry worker pauses the trial");
    const expiredSnapshot = (await db.query(
      "select b.billing_status,p.status as project_status,pub.is_published,pub.version_id,pub.published_at from public.site_billing_accounts b join public.site_projects p on p.id=b.project_id join public.site_publications pub on pub.project_id=p.id where b.project_id=$1::uuid",
      [pausedProjectId],
    )).rows[0];
    assert.equal(expiredSnapshot.billing_status, "paused");
    assert.equal(expiredSnapshot.project_status, "draft");
    assert.equal(expiredSnapshot.is_published, false);
    assert.equal(expiredSnapshot.version_id, pausedVersionId);
    assert.equal(new Date(expiredSnapshot.published_at).toISOString(), originalPublishedAt);

    const restored = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_expired_trial_restore','pay_test_expired_trial_restore',30000,'INR')",
    )).rows[0];
    assert.equal(restored.applied, true);
    assert.equal(restored.slug, "expired-trial-site");
    const restoredSnapshot = (await db.query(
      `select b.billing_status,b.billing_period_start,b.billing_period_end,b.last_payment_at,
              p.status as project_status,pub.is_published,pub.version_id,pub.published_at,
              v.version_number,
              (select count(*)::int from public.site_versions all_versions
                where all_versions.project_id=p.id) as version_count
         from public.site_billing_accounts b
         join public.site_projects p on p.id=b.project_id
         join public.site_publications pub on pub.project_id=p.id
         join public.site_versions v on v.id=pub.version_id
        where b.project_id=$1::uuid`,
      [pausedProjectId],
    )).rows[0];
    assert.equal(restoredSnapshot.billing_status, "active");
    assert.equal(restoredSnapshot.project_status, "published");
    assert.equal(restoredSnapshot.is_published, true);
    assert.equal(restoredSnapshot.version_id, pausedVersionId, "restore must retain exact version identity");
    assert.equal(new Date(restoredSnapshot.published_at).toISOString(), originalPublishedAt, "restore must retain original publication time");
    assert.equal(restoredSnapshot.version_number, 7);
    assert.equal(restoredSnapshot.version_count, 1, "recovery must not create a new version");
    const paidAnchor = new Date(restoredSnapshot.billing_period_start).toISOString();
    assert.equal(new Date(restoredSnapshot.last_payment_at).toISOString(), paidAnchor);
    const paidEnd = new Date(restoredSnapshot.billing_period_end).toISOString();
    const retryRestore = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_expired_trial_restore','pay_test_expired_trial_restore',30000,'INR')",
    )).rows[0];
    assert.equal(retryRestore.applied, false, "recovery retry is idempotent");
    const retrySnapshot = (await db.query(
      "select billing_period_start,billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
      [pausedProjectId],
    )).rows[0];
    assert.equal(new Date(retrySnapshot.billing_period_start).toISOString(), paidAnchor);
    assert.equal(new Date(retrySnapshot.billing_period_end).toISOString(), paidEnd);

    // A still-published expired trial is converted in place, without changing
    // its original publication timestamp or version pointer.
    const trialProjectId = "abababab-abab-4bab-8bab-abababababab";
    const trialVersionId = "acacacac-acac-4cac-8cac-acacacacacac";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Published Trial Site','published-trial-site','published')",
      [trialProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,4,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"published trial\"}'::jsonb)",
      [trialVersionId, trialProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,true,'2026-11-26T07:00:00Z')",
      [trialProjectId, trialVersionId, ownerId],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'trialing','2026-11-25T07:00:00Z','2026-11-26T07:00:00Z')",
      [trialProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_published_trial_conversion','order_test_published_trial_conversion','created','pending')`,
      [trialProjectId, ownerId, "adadadad-adad-4dad-8dad-adadadadadad"],
    );
    const converted = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_published_trial_conversion','pay_test_published_trial_conversion',30000,'INR')",
    )).rows[0];
    assert.equal(converted.applied, true);
    const convertedSnapshot = (await db.query(
      "select b.billing_status,pub.version_id,pub.published_at,(select count(*)::int from public.site_versions v where v.project_id=pub.project_id) as version_count from public.site_billing_accounts b join public.site_publications pub on pub.project_id=b.project_id where b.project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    assert.equal(convertedSnapshot.billing_status, "active");
    assert.equal(convertedSnapshot.version_id, trialVersionId);
    assert.equal(new Date(convertedSnapshot.published_at).toISOString(), "2026-11-26T07:00:00.000Z");
    assert.equal(convertedSnapshot.version_count, 1);
    const convertedBilling = (await db.query(
      "select billing_period_start,billing_period_end,last_payment_at from public.site_billing_accounts where project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    const convertedPaidAt = new Date(convertedBilling.billing_period_start).toISOString();
    const convertedPeriodEnd = new Date(convertedBilling.billing_period_end).toISOString();
    assert.equal(new Date(convertedBilling.last_payment_at).toISOString(), convertedPaidAt);
    const conversionRetry = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_published_trial_conversion','pay_test_published_trial_conversion',30000,'INR')",
    )).rows[0];
    assert.equal(conversionRetry.applied, false);
    const conversionRetryBilling = (await db.query(
      "select billing_period_start,billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    assert.equal(new Date(conversionRetryBilling.billing_period_start).toISOString(), convertedPaidAt);
    assert.equal(new Date(conversionRetryBilling.billing_period_end).toISOString(), convertedPeriodEnd);

    // A nominally expired trial with any old payment reference is not a
    // trial-only entitlement and must fail closed rather than be overwritten.
    const malformedProjectId = "bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Malformed Trial','malformed-trial','draft')",
      [malformedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,razorpay_order_id) values ($1::uuid,$2::uuid,'paused','2026-11-25T07:00:00Z','2026-11-26T07:00:00Z','order_old_unrelated')",
      [malformedProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_malformed_trial','order_test_malformed_trial','created','pending')`,
      [malformedProjectId, ownerId, "cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd"],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_malformed_trial','pay_test_malformed_trial',30000,'INR')",
      ),
      /test_payment_site_has_unreconciled_billing_history/,
      "a paused trial with a stale payment reference cannot be converted",
    );

);
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_readiness_gate','pay_test_readiness_gate',30000,'INR')",
      ),
      /site_publishing_entitlements_not_released/,
      "canonical finalizer refuses when Preview readiness is false",
    );
    await db.exec(`create or replace function private.site_preview_publishing_release_ready()
      returns boolean language sql stable as $ select true import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const ownerId = "11111111-1111-4111-8111-111111111111";
const otherOwnerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const projectId = "22222222-2222-4222-8222-222222222222";
const requestId = "33333333-3333-4333-8333-333333333333";

function splitSqlStatements(source: string) {
  const statements: string[] = [];
  let current = "";
  let singleQuoted = false;
  let doubleQuoted = false;
  let lineComment = false;
  let dollarTag: string | null = null;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (lineComment) {
      current += char;
      if (char === "\n") lineComment = false;
      continue;
    }
    if (dollarTag) {
      if (source.startsWith(dollarTag, index)) {
        current += dollarTag;
        index += dollarTag.length - 1;
        dollarTag = null;
      } else current += char;
      continue;
    }
    if (singleQuoted) {
      current += char;
      if (char === "'" && next === "'") {
        current += next;
        index += 1;
      } else if (char === "'") singleQuoted = false;
      continue;
    }
    if (doubleQuoted) {
      current += char;
      if (char === '"' && next === '"') {
        current += next;
        index += 1;
      } else if (char === '"') doubleQuoted = false;
      continue;
    }
    if (char === "-" && next === "-") {
      current += "--";
      index += 1;
      lineComment = true;
      continue;
    }
    if (char === "'") { singleQuoted = true; current += char; continue; }
    if (char === '"') { doubleQuoted = true; current += char; continue; }
    if (char === "$") {
      const tag = source.slice(index).match(/^\$[A-Za-z0-9_]*\$/)?.[0];
      if (tag) { dollarTag = tag; current += tag; index += tag.length - 1; continue; }
    }
    if (char === ";") {
      if (current.trim()) statements.push(current + ";");
      current = "";
    } else current += char;
  }
  if (current.trim()) statements.push(current);
  return statements;
}

Deno.test("verified Test Mode payment atomically grants a Preview entitlement and publishes its owner website", async () => {
  const db = new PGlite() as any;
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create schema private;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      -- PGlite test double for the canonical production account-write helper.
      -- The production helper also takes the account-deletion advisory lock.
      create function private.is_active_account_for_write() returns boolean
        language sql volatile
        as $ select coalesce(nullif(current_setting('request.jwt.claim.active', true), '')::boolean, true) $;
      -- PGlite test double for the production Preview release gate.
      create function private.site_preview_publishing_release_ready() returns boolean
        language sql stable as $ select true $;
      create table public.site_projects(
        id uuid primary key, owner_user_id uuid not null references auth.users(id),
        name text not null, slug text not null unique, status text not null,
        updated_at timestamptz not null default now()
      );
      create table public.site_drafts(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        package_id text not null, package_version text not null, schema_version integer not null,
        document jsonb not null default '{}'::jsonb, revision bigint not null default 1,
        updated_at timestamptz not null default now()
      );
      create table public.site_package_releases(
        package_id text not null, package_version text not null,
        schema_version integer not null, is_active boolean not null default true,
        primary key(package_id,package_version,schema_version)
      );
      create table public.site_versions(
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        version_number integer not null,
        package_id text not null, package_version text not null,
        schema_version integer not null, document jsonb not null
      );
      create table public.site_publications(
        project_id uuid primary key references public.site_projects(id),
        version_id uuid not null references public.site_versions(id),
        owner_user_id uuid not null references auth.users(id),
        is_published boolean not null default false,
        published_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create table public.site_billing_accounts(
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        billing_status text not null,
        first_published_at timestamptz,
        trial_ends_at timestamptz,
        amount_minor integer not null default 30000,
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
        billing_plan_id text,
        razorpay_order_id text,
        razorpay_payment_id text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      insert into auth.users(id) values
        ('${ownerId}'::uuid),('${otherOwnerId}'::uuid);
      insert into public.site_projects(id,owner_user_id,name,slug,status)
        values ('${projectId}'::uuid,'${ownerId}'::uuid,'Test Site','test-site','draft');
      insert into public.site_package_releases(package_id,package_version,schema_version,is_active)
        values ('tpl_serene_studio_v1','1.0.0',1,true);
      insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document)
        values ('${projectId}'::uuid,'${ownerId}'::uuid,'tpl_serene_studio_v1','1.0.0',1,'{"title":"Test website"}'::jsonb);
    `);
    const proposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_test_payment_ledger_proposal.sql", import.meta.url),
    );
    const statements = splitSqlStatements(proposal);
    for (let index = 0; index < statements.length; index += 1) {
      try {
        await db.exec(statements[index]);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_LEDGER_SQL_STAGE[" + index + "]: " + statements[index].slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const paidOrderRecoveryMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128115000_site_test_payment_paid_order_reconciliation.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(paidOrderRecoveryMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_PAID_ORDER_RECOVERY_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }

    const multiOwnerMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128123000_site_test_payment_lane_multi_owner.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(multiOwnerMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_MULTI_OWNER_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const retryReuseMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128160000_site_test_payment_order_retry_reuse.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(retryReuseMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_RETRY_REUSE_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const verifiedPublicationMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128170000_site_test_payment_verified_publication.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(verifiedPublicationMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_VERIFIED_PUBLICATION_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const verifiedPaidRepairMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128180000_repair_verified_paid_test_order_publication.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(verifiedPaidRepairMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_VERIFIED_PAID_REPAIR_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const activeAccountGuardMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261128201500_site_test_payment_active_account_guard.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(activeAccountGuardMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_ACTIVE_ACCOUNT_GUARD_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    const canonicalFinalizerMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql", import.meta.url),
    );
    for (const [index, statement] of splitSqlStatements(canonicalFinalizerMigration).entries()) {
      try {
        await db.exec(statement);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error("TEST_CANONICAL_FINALIZER_SQL_STAGE[" + index + "]: " + statement.slice(0, 240) + " :: " + message, { cause: error });
      }
    }
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ownerId]);

    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, requestId],
      ),
      /test_payment_lane_not_enabled/,
      "ledger is disabled by default",
    );

    await db.query(
      `update private.site_test_payment_lane_settings
          set enabled=true,fixture_project_id=$1::uuid,fixture_owner_user_id=$2::uuid
        where singleton=true`,
      [projectId, ownerId],
    );

    await db.query("select set_config('request.jwt.claim.active','false',false)");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "dddddddd-dddd-4ddd-8ddd-dddddddddddd"],
      ),
      /account_unavailable/,
      "suspended/deletion-pending account cannot create a Test Mode order",
    );
    await db.query("select set_config('request.jwt.claim.active','true',false)");

    const publicationGuard = await db.query(
      "select exists(select 1 from pg_trigger where tgname='site_test_payment_fixture_publication_guard' and not tgisinternal) as blocked",
    );
    assert.equal(publicationGuard.rows[0].blocked, false, "Test Mode is a Preview customer flow and must not retain the old QA-only publication blocker");

    // Every registered package/version is eligible, including an inactive
    // release retained for existing drafts. New creation availability is a
    // separate template-catalog concern.
    const registeredPackages = [
      "tpl_bhavishya_residences_v1",
      "tpl_dimw_universal_business_v1",
      "tpl_imported_website_v1",
      "tpl_leadflow_digital_agency_v1",
      "tpl_lumen_folio_v1",
      "tpl_maison_velour_v1",
      "tpl_vibe_card_v1",
      "tpl_solstice_roastery_v1",
    ];
    for (let index = 0; index < registeredPackages.length; index += 1) {
      const packageId = registeredPackages[index];
      const siteId = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      const isActive = packageId !== "tpl_imported_website_v1";
      await db.query(
        "insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values ($1,'1.0.0',1,$2)",
        [packageId, isActive],
      );
      await db.query(
        "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,$3,$4,'draft')",
        [siteId, ownerId, packageId, "test-" + String(index + 1)],
      );
      await db.query(
        "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version) values ($1::uuid,$2::uuid,$3,'1.0.0',1)",
        [siteId, ownerId, packageId],
      );
      const templateOrder = (await db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [siteId, `44444444-4444-4444-8444-${String(index + 1).padStart(12, "0")}`],
      )).rows[0] as Record<string, any>;
      assert.equal(templateOrder.amount_minor, 30000, `registered template ${packageId} accepts the common Test Mode plan`);
    }

    // A different signed-in owner can order only their own registered draft.
    const otherProjectId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    await db.query(
      "insert into public.site_package_releases(package_id,package_version,schema_version,is_active) values ('tpl_dimw_universal_business_v1','1.0.0',1,true) on conflict do nothing",
    );
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Other Owner Site','other-owner-site','draft')",
      [otherProjectId, otherOwnerId],
    );
    await db.query(
      "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version) values ($1::uuid,$2::uuid,'tpl_dimw_universal_business_v1','1.0.0',1)",
      [otherProjectId, otherOwnerId],
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [otherOwnerId]);
    const otherOwnerOrder = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
      [otherProjectId, "55555555-5555-4555-8555-555555555555"],
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerOrder.order_status, "pending");
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [otherOwnerOrder.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_other_owner') as ok",
      [otherOwnerOrder.order_id],
    )).rows[0].ok, true);
    const otherOwnerPaid = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_other_owner','pay_test_other_owner',30000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerPaid.applied, true);
    assert.equal(otherOwnerPaid.slug, "other-owner-site");
    const otherOwnerPublication = (await db.query(
      "select publication.owner_user_id, project.status from public.site_publications publication join public.site_projects project on project.id=publication.project_id where publication.project_id=$1::uuid",
      [otherProjectId],
    )).rows[0] as Record<string, any>;
    assert.equal(otherOwnerPublication.owner_user_id, otherOwnerId);
    assert.equal(otherOwnerPublication.status, "published");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "66666666-6666-4666-8666-666666666666"],
      ),
      /test_payment_site_not_available/,
      "an authenticated owner cannot create an order for another owner's draft",
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [ownerId]);

    const created = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, requestId],
    )).rows[0] as Record<string, any>;
    assert.equal(created.amount_minor, 70000);
    assert.equal(created.currency, "INR");
    assert.equal(created.duration_days, 90);
    assert.equal(created.order_status, "pending");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_billing_accounts where project_id=$1::uuid",
      [projectId],
    )).rows[0].count, 0, "an unpaid order grants no entitlement");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_publications where project_id=$1::uuid and is_published=true",
      [projectId],
    )).rows[0].count, 0, "an unpaid order does not publish the website");

    const retry = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, requestId],
    )).rows[0] as Record<string, any>;
    assert.equal(retry.order_id, created.order_id, "same intent reuses its ledger row");

    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, false);
    assert.equal((await db.query(
      "select public.mark_site_test_payment_order_provider_unknown($1::uuid) as ok",
      [created.order_id],
    )).rows[0].ok, true);
    const reconcileContext = (await db.query(
      "select * from public.get_site_test_payment_order_reconciliation_context($1::uuid)",
      [created.order_id],
    )).rows[0] as Record<string, any>;
    assert.equal(reconcileContext.receipt, created.receipt);
    assert.equal(reconcileContext.order_status, "provider_unknown");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_fixture') as ok",
      [created.order_id],
    )).rows[0].ok, true);

    // A fresh click/request ID after Checkout was closed must reuse the same
    // unpaid provider order, not fail or create a second payable order.
    const reopenedCheckout = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_3_months',$2::uuid)",
      [projectId, "77777777-7777-4777-8777-777777777777"],
    )).rows[0] as Record<string, any>;
    assert.equal(reopenedCheckout.order_id, created.order_id);
    assert.equal(reopenedCheckout.provider_order_id, "order_test_fixture");
    assert.equal(reopenedCheckout.order_status, "created");

    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month',$2::uuid)",
        [projectId, "88888888-8888-4888-8888-888888888888"],
      ),
      /test_payment_order_plan_change_blocked/,
      "a different plan cannot silently create a second payable order",
    );

    const verified = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_fixture','pay_test_fixture',70000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(verified.applied, true);

    const callbackReplay = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_fixture','pay_test_fixture',70000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(callbackReplay.applied, false);

    const webhookArgs = [
      "evt_test_fixture", "order_test_fixture", "pay_test_fixture", 70000,
      "INR", new Date().toISOString(), "a".repeat(64),
    ];
    const webhook = (await db.query(
      "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
      webhookArgs,
    )).rows[0] as Record<string, any>;
    assert.equal(webhook.applied, false, "webhook confirms already-finalized test capture");
    assert.equal(webhook.duplicate_event, false);
    assert.equal(webhook.duplicate_count, 0);

    const duplicateWebhook = (await db.query(
      "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
      webhookArgs,
    )).rows[0] as Record<string, any>;
    assert.equal(duplicateWebhook.duplicate_event, true);
    assert.equal(duplicateWebhook.duplicate_count, 1);

    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_from_webhook($1,$2,$3,$4,$5,$6::timestamptz,$7)",
        [...webhookArgs.slice(0,6), "b".repeat(64)],
      ),
      /test_payment_webhook_event_id_collision/,
    );

    const history = (await db.query(
      "select * from public.get_my_site_test_payment_transactions($1::uuid)",
      [projectId],
    )).rows[0] as Record<string, any>;
    assert.equal(history.order_id, "order_test_fixture");
    assert.equal(history.payment_id, "pay_test_fixture");
    assert.equal(history.order_status, "paid");
    assert.equal(history.verification_status, "verified");
    assert.equal(history.webhook_status, "processed");
    assert.equal(history.duplicate_event_count, 1);
    assert.ok(history.checkout_verified_at);
    assert.ok(history.webhook_received_at);
    assert.ok(history.webhook_processed_at);
    assert.ok(history.paid_at);

    const billingRows = await db.query(
      "select billing_status, billing_plan_id, amount_minor, currency, billing_period_end, razorpay_order_id, razorpay_payment_id from public.site_billing_accounts where project_id = $1::uuid",
      [projectId],
    );
    assert.equal(billingRows.rows.length, 1, "verified Test Mode payment creates one paid entitlement");
    assert.equal(billingRows.rows[0].billing_status, "active");
    assert.equal(billingRows.rows[0].billing_plan_id, "publish_3_months");
    assert.equal(billingRows.rows[0].amount_minor, 70000);
    assert.equal(billingRows.rows[0].currency, "INR");
    assert.ok(billingRows.rows[0].billing_period_end);
    assert.equal(billingRows.rows[0].razorpay_order_id, "order_test_fixture");
    assert.equal(billingRows.rows[0].razorpay_payment_id, "pay_test_fixture");
    const publicationRows = await db.query(
      "select p.is_published, p.owner_user_id, p.version_id, v.document, project.status, project.slug from public.site_publications p join public.site_versions v on v.id=p.version_id join public.site_projects project on project.id=p.project_id where p.project_id=$1::uuid",
      [projectId],
    );
    assert.equal(publicationRows.rows.length, 1, "verified Test Mode payment publishes the selected website");
    assert.equal(publicationRows.rows[0].is_published, true);
    assert.equal(publicationRows.rows[0].owner_user_id, ownerId);
    assert.equal(publicationRows.rows[0].status, "published");
    assert.equal(publicationRows.rows[0].slug, "test-site");
    assert.deepEqual(publicationRows.rows[0].document, { title: "Test website" });
    assert.equal(verified.project_id, projectId);
    assert.equal(verified.slug, "test-site");
    assert.ok(verified.published_at);
    assert.equal(callbackReplay.slug, "test-site", "retries return the already-published site");
    assert.equal(webhook.slug, "test-site", "webhook finalization returns the published site");
    assert.equal(duplicateWebhook.slug, "test-site", "duplicate webhook delivery preserves publication");
    // A legacy paid/verified order without an entitlement/publication is repairable
    // only after the caller revalidates the exact recorded payment with Razorpay.
    const repairProjectId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Legacy Paid Site','legacy-paid-site','draft')",
      [repairProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_drafts(project_id,owner_user_id,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"Legacy paid draft\"}'::jsonb)",
      [repairProjectId, ownerId],
    );
    const repairOrder = (await db.query(
      "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month','dddddddd-dddd-4ddd-8ddd-dddddddddddd'::uuid)",
      [repairProjectId],
    )).rows[0] as Record<string, any>;
    assert.equal((await db.query(
      "select public.claim_site_test_payment_provider_request($1::uuid) as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true);
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_legacy_paid') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true);
    await db.query(
      `update private.site_test_payment_orders
          set status='paid', provider_payment_id='pay_test_legacy_paid',
              verification_status='verified', checkout_verified_at=now(), paid_at=now()
        where id=$1::uuid`,
      [repairOrder.order_id],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_legacy_paid','pay_test_wrong',30000,'INR')",
      ),
      /test_payment_payment_id_collision/,
      "legacy paid rows cannot be repaired with a different payment reference",
    );
    const paidRecoveryContext = (await db.query(
      "select * from public.get_site_test_payment_order_reconciliation_context($1::uuid)",
      [repairOrder.order_id],
    )).rows[0] as Record<string, any>;
    assert.equal(paidRecoveryContext.order_status, "paid", "trusted reconciliation can locate a legacy paid row awaiting publication repair");
    assert.equal(paidRecoveryContext.provider_order_id, "order_test_legacy_paid");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_legacy_paid') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, true, "reconciliation may confirm the exact provider order on a paid row");
    assert.equal((await db.query(
      "select status,provider_order_id from private.site_test_payment_orders where id=$1::uuid",
      [repairOrder.order_id],
    )).rows[0].status, "paid", "confirming a provider reference must never downgrade paid status");
    assert.equal((await db.query(
      "select public.attach_site_test_payment_provider_order($1::uuid,'order_test_conflict') as ok",
      [repairOrder.order_id],
    )).rows[0].ok, false, "paid rows reject a different provider order reference");
    await assert.rejects(
      () => db.query(
        "select * from public.create_site_test_payment_order($1::uuid,'publish_1_month','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid)",
        [repairProjectId],
      ),
      /test_payment_paid_order_reconciliation_required/,
      "a legacy paid row blocks a second payable order until provider reconciliation repairs it",
    );
    const repaired = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_legacy_paid','pay_test_legacy_paid',30000,'INR')",
    )).rows[0] as Record<string, any>;
    assert.equal(repaired.applied, true);
    assert.equal(repaired.slug, "legacy-paid-site");
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_billing_accounts where project_id=$1::uuid",
      [repairProjectId],
    )).rows[0].count, 1);
    assert.equal((await db.query(
      "select count(*)::int as count from public.site_publications where project_id=$1::uuid and is_published=true",
      [repairProjectId],
    )).rows[0].count, 1);
    // Execute the actual expiry worker, then recover its retained publication
    // through the canonical finalizer. No replacement version may be created.
    const expiryMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261126104738_site_studio_entitlement_lifecycle.sql", import.meta.url),
    );
    const expiryFunction = expiryMigration.match(
      /create or replace function public\.expire_site_publication_entitlements\([\s\S]*?\$function\$\s*;/i,
    );
    assert.ok(expiryFunction, "load the actual production expiry worker");
    await db.exec(expiryFunction[0]);

    const pausedProjectId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const pausedVersionId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    const pausedRequestId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    const originalPublishedAt = "2026-11-27T08:00:00.000Z";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Expired Trial Site','expired-trial-site','published')",
      [pausedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,7,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"original trial version\"}'::jsonb)",
      [pausedVersionId, pausedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,true,$4::timestamptz)",
      [pausedProjectId, pausedVersionId, ownerId, originalPublishedAt],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'trialing','2026-11-26T08:00:00Z','2026-11-27T08:00:00Z')",
      [pausedProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_expired_trial_restore','order_test_expired_trial_restore','created','pending')`,
      [pausedProjectId, ownerId, pausedRequestId],
    );
    assert.equal((await db.query(
      "select public.expire_site_publication_entitlements('2026-11-27T08:00:01Z'::timestamptz,10) as paused",
    )).rows[0].paused, 1, "the real expiry worker pauses the trial");
    const expiredSnapshot = (await db.query(
      "select b.billing_status,p.status as project_status,pub.is_published,pub.version_id,pub.published_at from public.site_billing_accounts b join public.site_projects p on p.id=b.project_id join public.site_publications pub on pub.project_id=p.id where b.project_id=$1::uuid",
      [pausedProjectId],
    )).rows[0];
    assert.equal(expiredSnapshot.billing_status, "paused");
    assert.equal(expiredSnapshot.project_status, "draft");
    assert.equal(expiredSnapshot.is_published, false);
    assert.equal(expiredSnapshot.version_id, pausedVersionId);
    assert.equal(new Date(expiredSnapshot.published_at).toISOString(), originalPublishedAt);

    const restored = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_expired_trial_restore','pay_test_expired_trial_restore',30000,'INR')",
    )).rows[0];
    assert.equal(restored.applied, true);
    assert.equal(restored.slug, "expired-trial-site");
    const restoredSnapshot = (await db.query(
      `select b.billing_status,b.billing_period_start,b.billing_period_end,b.last_payment_at,
              p.status as project_status,pub.is_published,pub.version_id,pub.published_at,
              v.version_number,
              (select count(*)::int from public.site_versions all_versions
                where all_versions.project_id=p.id) as version_count
         from public.site_billing_accounts b
         join public.site_projects p on p.id=b.project_id
         join public.site_publications pub on pub.project_id=p.id
         join public.site_versions v on v.id=pub.version_id
        where b.project_id=$1::uuid`,
      [pausedProjectId],
    )).rows[0];
    assert.equal(restoredSnapshot.billing_status, "active");
    assert.equal(restoredSnapshot.project_status, "published");
    assert.equal(restoredSnapshot.is_published, true);
    assert.equal(restoredSnapshot.version_id, pausedVersionId, "restore must retain exact version identity");
    assert.equal(new Date(restoredSnapshot.published_at).toISOString(), originalPublishedAt, "restore must retain original publication time");
    assert.equal(restoredSnapshot.version_number, 7);
    assert.equal(restoredSnapshot.version_count, 1, "recovery must not create a new version");
    const paidAnchor = new Date(restoredSnapshot.billing_period_start).toISOString();
    assert.equal(new Date(restoredSnapshot.last_payment_at).toISOString(), paidAnchor);
    const paidEnd = new Date(restoredSnapshot.billing_period_end).toISOString();
    const retryRestore = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_expired_trial_restore','pay_test_expired_trial_restore',30000,'INR')",
    )).rows[0];
    assert.equal(retryRestore.applied, false, "recovery retry is idempotent");
    const retrySnapshot = (await db.query(
      "select billing_period_start,billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
      [pausedProjectId],
    )).rows[0];
    assert.equal(new Date(retrySnapshot.billing_period_start).toISOString(), paidAnchor);
    assert.equal(new Date(retrySnapshot.billing_period_end).toISOString(), paidEnd);

    // A still-published expired trial is converted in place, without changing
    // its original publication timestamp or version pointer.
    const trialProjectId = "abababab-abab-4bab-8bab-abababababab";
    const trialVersionId = "acacacac-acac-4cac-8cac-acacacacacac";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Published Trial Site','published-trial-site','published')",
      [trialProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,4,'tpl_serene_studio_v1','1.0.0',1,'{\"title\":\"published trial\"}'::jsonb)",
      [trialVersionId, trialProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,true,'2026-11-26T07:00:00Z')",
      [trialProjectId, trialVersionId, ownerId],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at) values ($1::uuid,$2::uuid,'trialing','2026-11-25T07:00:00Z','2026-11-26T07:00:00Z')",
      [trialProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_published_trial_conversion','order_test_published_trial_conversion','created','pending')`,
      [trialProjectId, ownerId, "adadadad-adad-4dad-8dad-adadadadadad"],
    );
    const converted = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_published_trial_conversion','pay_test_published_trial_conversion',30000,'INR')",
    )).rows[0];
    assert.equal(converted.applied, true);
    const convertedSnapshot = (await db.query(
      "select b.billing_status,pub.version_id,pub.published_at,(select count(*)::int from public.site_versions v where v.project_id=pub.project_id) as version_count from public.site_billing_accounts b join public.site_publications pub on pub.project_id=b.project_id where b.project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    assert.equal(convertedSnapshot.billing_status, "active");
    assert.equal(convertedSnapshot.version_id, trialVersionId);
    assert.equal(new Date(convertedSnapshot.published_at).toISOString(), "2026-11-26T07:00:00.000Z");
    assert.equal(convertedSnapshot.version_count, 1);
    const convertedBilling = (await db.query(
      "select billing_period_start,billing_period_end,last_payment_at from public.site_billing_accounts where project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    const convertedPaidAt = new Date(convertedBilling.billing_period_start).toISOString();
    const convertedPeriodEnd = new Date(convertedBilling.billing_period_end).toISOString();
    assert.equal(new Date(convertedBilling.last_payment_at).toISOString(), convertedPaidAt);
    const conversionRetry = (await db.query(
      "select * from public.complete_site_test_payment_order('order_test_published_trial_conversion','pay_test_published_trial_conversion',30000,'INR')",
    )).rows[0];
    assert.equal(conversionRetry.applied, false);
    const conversionRetryBilling = (await db.query(
      "select billing_period_start,billing_period_end from public.site_billing_accounts where project_id=$1::uuid",
      [trialProjectId],
    )).rows[0];
    assert.equal(new Date(conversionRetryBilling.billing_period_start).toISOString(), convertedPaidAt);
    assert.equal(new Date(conversionRetryBilling.billing_period_end).toISOString(), convertedPeriodEnd);

    // A nominally expired trial with any old payment reference is not a
    // trial-only entitlement and must fail closed rather than be overwritten.
    const malformedProjectId = "bcbcbcbc-bcbc-4cbc-8cbc-bcbcbcbcbcbc";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Malformed Trial','malformed-trial','draft')",
      [malformedProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_billing_accounts(project_id,owner_user_id,billing_status,first_published_at,trial_ends_at,razorpay_order_id) values ($1::uuid,$2::uuid,'paused','2026-11-25T07:00:00Z','2026-11-26T07:00:00Z','order_old_unrelated')",
      [malformedProjectId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_malformed_trial','order_test_malformed_trial','created','pending')`,
      [malformedProjectId, ownerId, "cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd"],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_malformed_trial','pay_test_malformed_trial',30000,'INR')",
      ),
      /test_payment_site_has_unreconciled_billing_history/,
      "a paused trial with a stale payment reference cannot be converted",
    );

);

    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_lane_gate','order_test_lane_gate','created','pending')`,
      [projectId, ownerId, "dfdfdfdf-dfdf-4fdf-8fdf-dfdfdfdfdfdf"],
    );
    await db.query("update private.site_test_payment_lane_settings set enabled=false where singleton=true");
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_lane_gate','pay_test_lane_gate',30000,'INR')",
      ),
      /test_payment_lane_not_enabled/,
      "canonical finalizer refuses when Test Mode lane is disabled",
    );
    await db.query("update private.site_test_payment_lane_settings set enabled=true where singleton=true");

    // An order cannot publish a project owned by a different account, even if
    // the order row itself was created with a valid owner reference.
    const foreignProjectId = "dededede-dede-4ded-8ded-dededededede";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Foreign Owner Site','foreign-owner-site','draft')",
      [foreignProjectId, otherOwnerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_owner_mismatch','order_test_owner_mismatch','created','pending')`,
      [foreignProjectId, ownerId, "e0e0e0e0-e0e0-40e0-80e0-e0e0e0e0e0e0"],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_owner_mismatch','pay_test_owner_mismatch',30000,'INR')",
      ),
      /test_payment_site_not_publishable/,
      "order owner cannot finalize another owner's project",
    );

    const publicationOwnerProjectId = "e1e1e1e1-e1e1-41e1-81e1-e1e1e1e1e1e1";
    const publicationOwnerVersionId = "e2e2e2e2-e2e2-42e2-82e2-e2e2e2e2e2e2";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Publication Owner Mismatch','publication-owner-mismatch','draft')",
      [publicationOwnerProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,1,'tpl_serene_studio_v1','1.0.0',1,'{}'::jsonb)",
      [publicationOwnerVersionId, publicationOwnerProjectId, ownerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,false,now())",
      [publicationOwnerProjectId, publicationOwnerVersionId, otherOwnerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_publication_owner_mismatch','order_test_publication_owner_mismatch','created','pending')`,
      [publicationOwnerProjectId, ownerId, "e3e3e3e3-e3e3-43e3-83e3-e3e3e3e3e3e3"],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_publication_owner_mismatch','pay_test_publication_owner_mismatch',30000,'INR')",
      ),
      /test_payment_publication_owner_mismatch/,
      "publication owner must match the payment order owner",
    );

    const versionOwnerProjectId = "e4e4e4e4-e4e4-44e4-84e4-e4e4e4e4e4e4";
    const foreignVersionProjectId = "e5e5e5e5-e5e5-45e5-85e5-e5e5e5e5e5e5";
    const foreignVersionId = "e6e6e6e6-e6e6-46e6-86e6-e6e6e6e6e6e6";
    await db.query(
      "insert into public.site_projects(id,owner_user_id,name,slug,status) values ($1::uuid,$2::uuid,'Version Owner Mismatch','version-owner-mismatch','draft'),($3::uuid,$4::uuid,'Foreign Version Site','foreign-version-site','draft')",
      [versionOwnerProjectId, ownerId, foreignVersionProjectId, otherOwnerId],
    );
    await db.query(
      "insert into public.site_versions(id,project_id,owner_user_id,version_number,package_id,package_version,schema_version,document) values ($1::uuid,$2::uuid,$3::uuid,1,'tpl_serene_studio_v1','1.0.0',1,'{}'::jsonb)",
      [foreignVersionId, foreignVersionProjectId, otherOwnerId],
    );
    await db.query(
      "insert into public.site_publications(project_id,version_id,owner_user_id,is_published,published_at) values ($1::uuid,$2::uuid,$3::uuid,false,now())",
      [versionOwnerProjectId, foreignVersionId, ownerId],
    );
    await db.query(
      `insert into private.site_test_payment_orders(
        project_id,owner_user_id,client_request_id,plan_id,amount_minor,currency,
        duration_days,receipt,provider_order_id,status,verification_status
      ) values ($1::uuid,$2::uuid,$3::uuid,'publish_1_month',30000,'INR',30,
        'test_publication_version_mismatch','order_test_publication_version_mismatch','created','pending')`,
      [versionOwnerProjectId, ownerId, "e7e7e7e7-e7e7-47e7-87e7-e7e7e7e7e7e7"],
    );
    await assert.rejects(
      () => db.query(
        "select * from public.complete_site_test_payment_order('order_test_publication_version_mismatch','pay_test_publication_version_mismatch',30000,'INR')",
      ),
      /test_payment_publication_version_mismatch/,
      "publication must point to a version belonging to the same project and owner",
    );

    const tableAccess = await db.query(
      "select has_table_privilege('authenticated','private.site_test_payment_orders','SELECT') as can_read",
    );
    assert.equal(tableAccess.rows[0].can_read, false, "owners use the scoped RPC, never direct table access");

    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [otherOwnerId]);
    await assert.rejects(
      () => db.query("select * from public.get_my_site_test_payment_transactions($1::uuid)", [projectId]),
      /site_operation_not_authorized/,
      "another account cannot read the fixture transaction history",
    );
  } finally {
    await db.close();
  }
});
