import { PGlite } from "npm:@electric-sql/pglite@0.3.14";
import assert from "node:assert/strict";

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";
const ownerC = "33333333-3333-4333-8333-333333333333";
const ownerD = "44444444-4444-4444-8444-444444444444";
const siteTrial = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const siteSecond = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const siteLegacy = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const sitePaid = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const siteFreshTrial = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const siteMissing = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const siteLegacyNewDraft = "abababab-abab-4bab-8bab-abababababab";
const versionA = "12121212-1212-4121-8121-121212121212";
const versionB = "23232323-2323-4232-8232-232323232323";
const versionC = "34343434-3434-4343-8343-343434343434";
const versionD = "45454545-4545-4454-8454-454545454545";
const versionE = "56565656-5656-4565-8565-565656565656";
const versionF = "67676767-6767-4676-8676-676767676767";

async function expectSqlError(operation: Promise<unknown>, pattern: RegExp, label: string) {
  let caught: unknown = null;
  try {
    await operation;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, label + " must reject");
  const message = caught instanceof Error ? caught.message : String(caught);
  assert.match(message, pattern, label + " must fail with the expected server error");
}

async function runSqlStage<T>(label: string, operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error("ENTITLEMENT_SQL_STAGE[" + label + "]: " + message, { cause: error });
  }
}

Deno.test("selected-site trial and public expiry proposals execute against synthetic PostgreSQL fixtures", async () => {
  const db = new PGlite() as any;
  // Attribute every SQL failure to its exact statement. Earlier stage markers
  // proved the helper exists after installation but did not cover every later
  // RLS/publish/expiry query. Keep SQL text only; never log bound parameters.
  const originalQuery = db.query.bind(db);
  const originalExec = db.exec.bind(db);
  db.query = (...args: any[]) => {
    const label = String(args[0]).replace(/\\s+/g, " ").slice(0, 220);
    return runSqlStage("query: " + label, () => originalQuery(...args));
  };
  db.exec = (...args: any[]) => {
    const label = String(args[0]).replace(/\\s+/g, " ").slice(0, 220);
    return runSqlStage("exec: " + label, () => originalExec(...args));
  };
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
      create function private.is_active_account()
      returns boolean language sql stable
      as $$ select true $$;

      create table public.site_projects (
        id uuid primary key,
        owner_user_id uuid not null references auth.users(id),
        name text not null,
        slug text not null unique,
        status text not null,
        updated_at timestamptz not null default now()
      );

      -- Match the private review table required by the public-entitlement proposal.
      create table private.site_customer_reviews (
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        author_name text not null,
        rating smallint not null,
        review_text text not null,
        status text not null default 'pending',
        created_at timestamptz not null default now()
      );

      create table public.site_billing_accounts (
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        billing_status text not null,
        first_published_at timestamptz,
        trial_ends_at timestamptz,
        billing_period_start timestamptz,
        billing_period_end timestamptz,
        billing_plan_id text,
        grace_ends_at timestamptz,
        last_payment_at timestamptz,
        razorpay_subscription_id text,
        razorpay_order_id text,
        razorpay_payment_id text,
        updated_at timestamptz not null default now()
      );

      create table public.site_versions (
        id uuid primary key default gen_random_uuid(),
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid references auth.users(id),
        version_number integer,
        package_id text,
        package_version text,
        schema_version integer,
        document jsonb not null
      );

      create table public.site_publications (
        project_id uuid primary key references public.site_projects(id),
        owner_user_id uuid not null references auth.users(id),
        version_id uuid not null references public.site_versions(id),
        published_at timestamptz not null default now(),
        is_published boolean not null default true,
        updated_at timestamptz not null default now()
      );

      create table public.site_privacy_config_versions (
        project_id uuid not null references public.site_projects(id),
        site_version_id uuid not null references public.site_versions(id),
        form_id text not null,
        form_version integer not null,
        config_snapshot jsonb not null
      );

      create table public.site_enquiries (
        id uuid primary key,
        project_id uuid not null references public.site_projects(id)
      );
      create table public.site_form_submissions (
        id uuid primary key,
        project_id uuid not null references public.site_projects(id)
      );
      create table public.site_drafts (
        id uuid primary key,
        project_id uuid not null references public.site_projects(id),
        owner_user_id uuid references auth.users(id),
        revision bigint not null default 1,
        package_id text,
        package_version text,
        schema_version integer,
        document jsonb not null
      );

      alter table public.site_projects enable row level security;
      alter table public.site_publications enable row level security;
      alter table public.site_versions enable row level security;
      alter table public.site_privacy_config_versions enable row level security;

      grant select (id, name, slug, status) on public.site_projects to anon, authenticated;
      grant select on public.site_publications to anon, authenticated;
      grant select on public.site_versions to anon, authenticated;
      grant select on public.site_privacy_config_versions to anon, authenticated;
      grant all on public.site_projects, public.site_publications, public.site_versions,
        public.site_privacy_config_versions, public.site_billing_accounts,
        public.site_enquiries, public.site_form_submissions, public.site_drafts
        to service_role;
    `);

    await db.exec(`
      insert into auth.users(id) values
        ('${ownerA}'), ('${ownerB}'), ('${ownerC}'), ('${ownerD}');

      insert into public.site_projects(id, owner_user_id, name, slug, status) values
        ('${siteTrial}', '${ownerA}', 'Trial site', 'trial-site', 'draft'),
        ('${siteSecond}', '${ownerA}', 'Second site', 'second-site', 'published'),
        ('${siteLegacy}', '${ownerB}', 'Legacy site', 'legacy-site', 'published'),
        ('${sitePaid}', '${ownerB}', 'Paid site', 'paid-site', 'published'),
        ('${siteFreshTrial}', '${ownerC}', 'Fresh trial site', 'fresh-trial-site', 'published'),
        ('${siteMissing}', '${ownerD}', 'Missing billing site', 'missing-billing-site', 'published'),
        ('${siteLegacyNewDraft}', '${ownerD}', 'Legacy account new draft', 'legacy-account-new-draft', 'draft');

      insert into public.site_versions(id, project_id, owner_user_id, document) values
        ('${versionA}', '${siteTrial}', '${ownerA}', '{"title":"Trial"}'),
        ('${versionB}', '${siteSecond}', '${ownerA}', '{"title":"Second"}'),
        ('${versionC}', '${siteLegacy}', '${ownerB}', '{"title":"Legacy"}'),
        ('${versionD}', '${sitePaid}', '${ownerB}', '{"title":"Paid"}'),
        ('${versionE}', '${siteFreshTrial}', '${ownerC}', '{"title":"Fresh trial"}'),
        ('${versionF}', '${siteMissing}', '${ownerD}', '{"title":"Missing"}');

      insert into public.site_billing_accounts(
        project_id, owner_user_id, billing_status, first_published_at, trial_ends_at,
        billing_period_start, billing_period_end, last_payment_at,
        razorpay_order_id, razorpay_payment_id
      ) values
        ('${siteLegacy}', '${ownerB}', 'legacy_review', null, null, null, null, null, null, null),
        ('${sitePaid}', '${ownerB}', 'active', null, null, now(), now() + interval '30 days', now(), 'order_paid_fixture', 'pay_paid_fixture');
      insert into public.site_drafts(id, project_id, owner_user_id, revision, package_id, package_version, schema_version, document)
        values
          ('78787878-7878-4787-8787-787878787878', '${siteTrial}', '${ownerA}', 1, 'serene', '1.0.0', 1, '{"title":"Preserve this draft"}'),
          ('79797979-7979-4797-8797-797979797979', '${siteSecond}', '${ownerA}', 1, 'serene', '1.0.0', 1, '{"title":"Paid second site"}');
    `);

    const claimProposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_account_trial_claim_proposal.sql", import.meta.url),
    );
    const publicationProposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql", import.meta.url),
    );
    const publicProposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql", import.meta.url),
    );
    const expiryMigration = await Deno.readTextFile(
      new URL("../../supabase/migrations/20261126105145_site_studio_entitlement_expiry_idempotency.sql", import.meta.url),
    );
    const publishGuardProposal = await Deno.readTextFile(
      new URL("../../supabase/validation/site_studio_publish_rpc_entitlement_guard_proposal.sql", import.meta.url),
    );
    await db.exec(claimProposal);
    await db.exec(publicationProposal);
    // Existing legacy publications predate this first-publication trigger and
    // must remain visible until a separate grandfathering decision is made.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerB]);
    await db.exec("alter table public.site_publications disable trigger site_billing_trial_on_first_publication");
    await db.query(
      "insert into public.site_publications(project_id, owner_user_id, version_id) values ($1::uuid, $2::uuid, $3::uuid)",
      [siteLegacy, ownerB, versionC],
    );
    await db.exec("alter table public.site_publications enable trigger site_billing_trial_on_first_publication");

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerA]);
    const eligibleStatus = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteTrial],
    );
    assert.equal(eligibleStatus.rows[0].entitlement_status, "eligible", "new draft is eligible before first publication");
    await db.query(
      "insert into public.site_publications(project_id, owner_user_id, version_id) values ($1::uuid, $2::uuid, $3::uuid)",
      [siteTrial, ownerA, versionA],
    );
    await db.query(
      "update public.site_projects set status = 'published' where id = $1::uuid",
      [siteTrial],
    );
    const activeStatus = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteTrial],
    );
    assert.equal(activeStatus.rows[0].entitlement_status, "active", "first publication creates active trial state");
    assert.equal(activeStatus.rows[0].entitlement_type, "trial");
    const claim = await db.query(
      "select claimed_project_id, claimed_at, trial_ends_at from private.site_account_trial_claims where owner_user_id = $1::uuid",
      [ownerA],
    );
    assert.equal(claim.rows.length, 1, "one owner claim is created");
    assert.equal(claim.rows[0].claimed_project_id, siteTrial, "claim is bound to the selected site");
    assert.equal(
      new Date(claim.rows[0].trial_ends_at).getTime() - new Date(claim.rows[0].claimed_at).getTime(),
      24 * 60 * 60 * 1000,
      "server claim window is exactly 24 hours",
    );

    await db.query(
      "update public.site_billing_accounts set trial_ends_at = null where project_id = $1::uuid",
      [siteTrial],
    );
    const malformedTrialStatus = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteTrial],
    );
    assert.equal(malformedTrialStatus.rows[0].entitlement_status, "unavailable", "malformed trial timestamps never appear active or expired");
    await db.query(
      "update public.site_billing_accounts set trial_ends_at = $2::timestamptz where project_id = $1::uuid",
      [siteTrial, claim.rows[0].trial_ends_at],
    );

    const billingTrial = await db.query(
      "select billing_status, first_published_at, trial_ends_at from public.site_billing_accounts where project_id = $1::uuid",
      [siteTrial],
    );
    assert.equal(billingTrial.rows[0].billing_status, "trialing");
    assert.equal(new Date(billingTrial.rows[0].trial_ends_at).getTime(), new Date(claim.rows[0].trial_ends_at).getTime());

    const retry = await db.query(
      "select * from private.claim_site_account_trial($1::uuid)",
      [siteTrial],
    );
    assert.equal(retry.rows[0].created_now, false, "same-site retry is idempotent");
    assert.equal(new Date(retry.rows[0].trial_ends_at).getTime(), new Date(claim.rows[0].trial_ends_at).getTime());

    await expectSqlError(
      db.query("select * from private.claim_site_account_trial($1::uuid)", [siteSecond]),
      /account_trial_already_claimed_for_another_site/,
      "second site trial claim",
    );
    const secondSiteStatus = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteSecond],
    );
    assert.equal(secondSiteStatus.rows[0].entitlement_status, "unavailable", "another site cannot inherit the account trial");
    await expectSqlError(
      db.query(
        "insert into public.site_publications(project_id, owner_user_id, version_id) values ($1::uuid, $2::uuid, $3::uuid)",
        [siteSecond, ownerA, versionB],
      ),
      /account_trial_already_claimed_for_another_site/,
      "second site first publication without a paid entitlement",
    );

    // A second site can publish only after a server-verified paid entitlement
    // exists for that exact project. This synthetic row models the finalized
    // result of a verified one-time payment; it does not call a payment API.
    await db.query(
      "insert into public.site_billing_accounts(project_id, owner_user_id, billing_status, billing_period_start, billing_period_end, last_payment_at, razorpay_order_id, razorpay_payment_id) values ($1::uuid, $2::uuid, 'active', now(), now() + interval '30 days', now(), 'order_second_fixture', 'pay_second_fixture')",
      [siteSecond, ownerA],
    );
    await db.query(
      "insert into public.site_publications(project_id, owner_user_id, version_id) values ($1::uuid, $2::uuid, $3::uuid)",
      [siteSecond, ownerA, versionB],
    );
    const paidSecondSite = await db.query(
      "select billing_status, billing_period_end from public.site_billing_accounts where project_id = $1::uuid",
      [siteSecond],
    );
    assert.equal(paidSecondSite.rows[0].billing_status, "active", "second site has its own paid entitlement");
    const paidSecondStatus = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteSecond],
    );
    assert.equal(paidSecondStatus.rows[0].entitlement_status, "active");
    // Install the public entitlement helper before its first assertion. The
    // dependent policies/triggers remain deferred until the fixture setup below
    // is complete, so legacy rows can be seeded without changing test semantics.
    const publicHelperStart = publicProposal.indexOf(
      "create or replace function public.site_project_has_public_entitlement(",
    );
    const publicHelperEnd = publicProposal.indexOf("$function$;", publicHelperStart) + "$function$;".length;
    if (publicHelperStart < 0 || publicHelperEnd <= "$function$;".length) {
      throw new Error("Public entitlement helper definition could not be extracted");
    }
    await runSqlStage("public proposal prefix", () => db.exec(publicProposal.slice(0, publicHelperStart)));
    await runSqlStage("public entitlement helper definition", () => db.exec(publicProposal.slice(publicHelperStart, publicHelperEnd)));
    const helperAfterDefinition = await db.query(
      "select to_regprocedure('public.site_project_has_public_entitlement(uuid)')::text as signature",
    );
    assert.equal(
      helperAfterDefinition.rows[0].signature,
      "site_project_has_public_entitlement(uuid)",
      "public entitlement helper must exist before its first use",
    );

    const paidSecondPublic = await db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteSecond],
    );
    assert.equal(paidSecondPublic.rows[0].allowed, true);

    await db.query(
      "update public.site_billing_accounts set razorpay_order_id = null, razorpay_payment_id = null where project_id = $1::uuid",
      [siteSecond],
    );
    const missingEvidenceStatus = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteSecond],
    );
    assert.equal(missingEvidenceStatus.rows[0].entitlement_status, "unavailable");
    const missingEvidencePublic = await db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteSecond],
    );
    assert.equal(
      missingEvidencePublic.rows[0].allowed,
      true,
      "disabled rollout flag preserves existing public access even when payment evidence is missing",
    );
    // The publish guard must be active before the first assertion that
    // depends on its entitlement check; installing it only near the end
    // makes the earlier test exercise the legacy implementation instead.
    await runSqlStage("publish guard proposal before first use", () => db.exec(publishGuardProposal));
    await expectSqlError(
      db.query("select * from private.publish_site_version_internal($1::uuid, 1)", ["79797979-7979-4797-8797-797979797979"]),
      /publishing_entitlement_required/,
      "active status without one-time payment references cannot republish",
    );
    await db.query(
      "update public.site_billing_accounts set razorpay_order_id = 'order_second_fixture', razorpay_payment_id = 'pay_second_fixture' where project_id = $1::uuid",
      [siteSecond],
    );

    // A user cannot reserve another owner's publication key with an
    // unpublished row, nor publish a draft whose project belongs elsewhere.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerA]);
    await expectSqlError(
      db.query(
        "insert into public.site_publications(project_id, owner_user_id, version_id, is_published) values ($1::uuid, $2::uuid, $3::uuid, false)",
        [siteLegacyNewDraft, ownerA, versionA],
      ),
      /site_operation_not_authorized/,
      "cross-owner unpublished publication insert",
    );
    await expectSqlError(
      db.query(
        "update public.site_publications set version_id = $2::uuid where project_id = $1::uuid",
        [siteSecond, versionD],
      ),
      /site_operation_not_authorized/,
      "publication cannot point to another owner's version",
    );
    await expectSqlError(
      db.query(
        "update public.site_publications set project_id = $2::uuid where project_id = $1::uuid",
        [siteSecond, siteLegacyNewDraft],
      ),
      /site_publication_identity_immutable/,
      "publication cannot be rebound to another project",
    );
    await db.query(
      "insert into public.site_drafts(id, project_id, owner_user_id, revision, package_id, package_version, schema_version, document) values ($1::uuid, $2::uuid, $3::uuid, 1, 'serene', '1.0.0', 1, '{\"title\":\"forged cross-owner draft\"}'::jsonb)",
      ["71717171-7171-4171-8171-717171717171", siteLegacyNewDraft, ownerA],
    );
    await expectSqlError(
      db.query("select * from private.publish_site_version_internal($1::uuid, 1)", ["71717171-7171-4171-8171-717171717171"]),
      /site_operation_not_authorized/,
      "cross-owner project draft cannot publish",
    );

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerB]);
    await expectSqlError(
      db.query("select * from private.claim_site_account_trial($1::uuid)", [siteTrial]),
      /site_operation_not_authorized/,
      "cross-owner trial claim",
    );
    await expectSqlError(
      db.query("select * from public.get_my_site_publishing_entitlement($1::uuid)", [siteTrial]),
      /site_operation_not_authorized/,
      "cross-owner trial status lookup",
    );
    const legacyFixture = await db.query(
      "select count(*)::int as count from public.site_publications where project_id = $1::uuid",
      [siteLegacy],
    );
    assert.equal(legacyFixture.rows[0].count, 1, "pre-existing legacy publication is preserved");
    await db.query(
      "insert into public.site_publications(project_id, owner_user_id, version_id) values ($1::uuid, $2::uuid, $3::uuid)",
      [sitePaid, ownerB, versionD],
    );
    const paidBeforePublish = await db.query(
      "select billing_status, billing_period_end from public.site_billing_accounts where project_id = $1::uuid",
      [sitePaid],
    );
    assert.equal(paidBeforePublish.rows[0].billing_status, "active", "verified paid entitlement survives first publication");
    assert.ok(new Date(paidBeforePublish.rows[0].billing_period_end).getTime() > Date.now());
    await db.query(
      "update public.site_billing_accounts set billing_period_end = now() - interval '1 second' where project_id = $1::uuid",
      [sitePaid],
    );

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerC]);
    await db.query(
      "insert into public.site_publications(project_id, owner_user_id, version_id) values ($1::uuid, $2::uuid, $3::uuid)",
      [siteFreshTrial, ownerC, versionE],
    );
    const freshClaimCount = await db.query(
      "select count(*)::int as count from private.site_account_trial_claims where owner_user_id = $1::uuid",
      [ownerC],
    );
    assert.equal(freshClaimCount.rows[0].count, 1, "another account can independently claim its one trial");

    // Simulate a published legacy row that predates billing. Do not invoke the
    // first-publication trigger for this fixture. Use the actual owner for the
    // remaining publication-identity trigger.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerD]);
    // This is a pre-existing legacy publication fixture, so bypass all
    // publication triggers while seeding it. Re-enable them before assertions.
    await db.exec("alter table public.site_publications disable trigger all");
    await db.query(
      "insert into public.site_publications(project_id, owner_user_id, version_id) values ($1::uuid, $2::uuid, $3::uuid)",
      [siteMissing, ownerD, versionF],
    );
    await db.exec("alter table public.site_publications enable trigger all");

    // A legacy account with an older published project but no billing row
    // must not qualify for a second site's first-publication trial.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerD]);
    const legacyAccountEligibility = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteLegacyNewDraft],
    );
    assert.equal(
      legacyAccountEligibility.rows[0].entitlement_status,
      "unavailable",
      "a legacy publication without a billing row still requires account reconciliation",
    );
    await expectSqlError(
      db.query("select * from private.claim_site_account_trial($1::uuid)", [siteLegacyNewDraft]),
      /account_trial_reconciliation_required/,
      "legacy account cannot claim a second site's trial",
    );
    // The proposal suffix comments on the expiry worker, so install the
    // worker definition first; then apply the dependent policy/RPC suffix.
    const expiryFunctionStart = expiryMigration.indexOf("create or replace function public.expire_site_publication_entitlements(");
    const expiryFunctionEnd = expiryMigration.indexOf("$function$;", expiryFunctionStart) + "$function$;".length;
    if (expiryFunctionStart < 0 || expiryFunctionEnd <= "$function$;".length) {
      throw new Error("Existing expiry worker definition could not be extracted");
    }
    console.log("ENTITLEMENT_STAGE before-expiry-function");
    await runSqlStage("expiry worker definition", () => db.exec(expiryMigration.slice(expiryFunctionStart, expiryFunctionEnd)));
    const helperAfterExpiryFunction = await db.query(
      "select to_regprocedure('public.site_project_has_public_entitlement(uuid)')::text as signature",
    );
    assert.equal(
      helperAfterExpiryFunction.rows[0].signature,
      "site_project_has_public_entitlement(uuid)",
      "expiry worker installation must preserve the public entitlement helper",
    );
    console.log("ENTITLEMENT_STAGE after-expiry-function");
    await db.exec(`
      revoke all on function public.expire_site_publication_entitlements(timestamptz, integer)
        from public, anon, authenticated;
      grant execute on function public.expire_site_publication_entitlements(timestamptz, integer)
        to service_role;
    `);
    console.log("ENTITLEMENT_STAGE before-public-proposal");
    await runSqlStage("public proposal dependent suffix", () => db.exec(publicProposal.slice(publicHelperEnd)));
    console.log("ENTITLEMENT_STAGE after-public-proposal");
    console.log("ENTITLEMENT_STAGE publish-guard-already-installed");
    const helperAfterPublishGuard = await db.query(
      "select to_regprocedure('public.site_project_has_public_entitlement(uuid)')::text as signature",
    );
    assert.equal(
      helperAfterPublishGuard.rows[0].signature,
      "site_project_has_public_entitlement(uuid)",
      "publish guard installation must preserve the public entitlement helper",
    );
    console.log("ENTITLEMENT_STAGE after-publish-guard");

    const flag = await db.query(
      "select public_enforcement_enabled from private.site_billing_enforcement_settings where singleton = true",
    );
    assert.equal(flag.rows[0].public_enforcement_enabled, false, "public enforcement is OFF by default");
    const legacyDefault = await runSqlStage<any>("disabled-rollout public entitlement predicate", () => db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteMissing],
    ));
    assert.equal(legacyDefault.rows[0].allowed, true, "disabled rollout flag preserves current public behavior");

    const disabledAvailability = await db.query(
      "select public.get_public_site_availability($1::text) as status",
      ["trial-site"],
    );
    assert.equal(disabledAvailability.rows[0].status, "unavailable", "disabled rollout flag does not alter public rendering");

    await db.query(
      "update private.site_billing_enforcement_settings set public_enforcement_enabled = true where singleton = true",
    );
    await db.query(
      "update public.site_billing_accounts set razorpay_order_id = null, razorpay_payment_id = null where project_id = $1::uuid",
      [siteSecond],
    );
    const missingEvidenceEnforced = await runSqlStage<any>("missing-payment-evidence public entitlement predicate", () => db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteSecond],
    ));
    assert.equal(
      missingEvidenceEnforced.rows[0].allowed,
      false,
      "enabled public enforcement denies paid sites without verified payment references",
    );
    await db.query(
      "update public.site_billing_accounts set razorpay_order_id = 'order_second_fixture', razorpay_payment_id = 'pay_second_fixture' where project_id = $1::uuid",
      [siteSecond],
    );
    const activeTrial = await runSqlStage<any>("active-trial public entitlement predicate", () => db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteTrial],
    ));
    assert.equal(activeTrial.rows[0].allowed, true, "unexpired selected-site trial is public");

    // Both public reads and owner republishing must reject a trial whose
    // first-publication timestamp is missing, even if its end is in future.
    await db.query(
      "update public.site_billing_accounts set first_published_at = null where project_id = $1::uuid",
      [siteTrial],
    );
    const malformedPublicTrial = await runSqlStage<any>("malformed-trial public entitlement predicate", () => db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteTrial],
    ));
    assert.equal(malformedPublicTrial.rows[0].allowed, false, "malformed trial window is denied at public read time");
    // Restore the owner identity after the legacy-account checks above before
    // exercising this site's owner-only republish RPC.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerA]);
    await expectSqlError(
      db.query("select * from private.publish_site_version_internal($1::uuid, 1)", ["78787878-7878-4787-8787-787878787878"]),
      /publishing_entitlement_required/,
      "malformed trial window cannot authorize republishing",
    );
    await db.query(
      "update public.site_billing_accounts set first_published_at = $2::timestamptz where project_id = $1::uuid",
      [siteTrial, claim.rows[0].claimed_at],
    );

    const liveAvailability = await db.query(
      "select public.get_public_site_availability($1::text) as status",
      ["trial-site"],
    );
    assert.equal(liveAvailability.rows[0].status, "unavailable", "active publication does not reveal billing details");

    const unknownAvailability = await db.query(
      "select public.get_public_site_availability($1::text) as status",
      ["unknown-slug"],
    );
    assert.equal(unknownAvailability.rows[0].status, "unavailable", "unknown slugs share the generic status");

    const resolved = await runSqlStage<any>("public site resolver entitlement check", () => db.query(
      "select * from public.get_published_site($1::text)",
      ["trial-site"],
    ));
    assert.equal(resolved.rows.length, 1, "public resolver returns the entitled site");

    // Republishing the same still-active first site does not extend its
    // account-bound trial deadline.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerA]);
    const activeTrialRepublish = await db.query(
      "select * from private.publish_site_version_internal($1::uuid, 1)",
      ["78787878-7878-4787-8787-787878787878"],
    );
    assert.equal(activeTrialRepublish.rows.length, 1, "active first site can be republished during its original trial");
    const unchangedClaim = await db.query(
      "select trial_ends_at from private.site_account_trial_claims where owner_user_id = $1::uuid",
      [ownerA],
    );
    assert.equal(new Date(unchangedClaim.rows[0].trial_ends_at).getTime(), new Date(claim.rows[0].trial_ends_at).getTime());

    await db.query(
      "update public.site_billing_accounts set first_published_at = now() - interval '24 hours 1 second', trial_ends_at = now() - interval '1 second' where project_id = $1::uuid",
      [siteTrial],
    );
    const expiredAllowed = await db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteTrial],
    );
    assert.equal(expiredAllowed.rows[0].allowed, false, "expired trial is denied at read time without waiting for worker");
    const expiredStatus = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteTrial],
    );
    assert.equal(expiredStatus.rows[0].entitlement_status, "expired", "expired trial is reported using the server timestamp");

    const expiredResolve = await db.query(
      "select * from public.get_published_site($1::text)",
      ["trial-site"],
    );
    assert.equal(expiredResolve.rows.length, 0, "expired site is absent from public resolver");

    await db.query("set role anon");
    const publicProjectRead = await db.query(
      "select id from public.site_projects where id = $1::uuid",
      [siteTrial],
    );
    assert.equal(publicProjectRead.rows.length, 0, "anonymous direct RLS reads are denied after expiry");
    const legacyProjectRead = await db.query(
      "select id from public.site_projects where id = $1::uuid",
      [siteLegacy],
    );
    assert.equal(legacyProjectRead.rows.length, 1, "legacy_review remains accessible pending grandfathering");
    await db.query("reset role");

    await expectSqlError(
      db.query(
        "insert into public.site_enquiries(id, project_id) values ('89898989-8989-4898-8989-898989898989', $1::uuid)",
        [siteTrial],
      ),
      /site_not_available/,
      "expired legacy enquiry submission",
    );
    await expectSqlError(
      db.query(
        "insert into public.site_form_submissions(id, project_id) values ('90909090-9090-4909-9090-909090909090', $1::uuid)",
        [siteTrial],
      ),
      /site_not_available/,
      "expired unified form submission",
    );

    const draftBeforeExpiry = await db.query(
      "select count(*)::int as count from public.site_drafts where project_id = $1::uuid",
      [siteTrial],
    );
    assert.equal(draftBeforeExpiry.rows[0].count, 1, "owner draft exists before expiry worker");

    const expiry = await db.query(
      "select public.expire_site_publication_entitlements(now(), 100) as processed",
    );
    assert.equal(expiry.rows[0].processed, 2, "existing scheduled worker processes the expired trial and paid site");
    const missingStillPublished = await db.query(
      "select project.status, publication.is_published from public.site_projects project join public.site_publications publication on publication.project_id = project.id where project.id = $1::uuid",
      [siteMissing],
    );
    assert.equal(missingStillPublished.rows[0].status, "published", "missing-billing cleanup is not silently added to the existing scheduled worker");
    assert.equal(missingStillPublished.rows[0].is_published, true, "missing-billing publication pointer is left for explicit reconciliation");
    const missingStillDenied = await db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteMissing],
    );
    assert.equal(missingStillDenied.rows[0].allowed, false, "canonical public gate denies a missing billing row immediately");
    const postExpiry = await db.query(
      "select p.status, publication.is_published, billing.billing_status from public.site_projects p join public.site_publications publication on publication.project_id = p.id left join public.site_billing_accounts billing on billing.project_id = p.id where p.id = $1::uuid",
      [siteTrial],
    );
    assert.equal(postExpiry.rows[0].status, "draft", "expired site returns to private draft state");
    assert.equal(postExpiry.rows[0].is_published, false, "public publication pointer is disabled");
    assert.equal(postExpiry.rows[0].billing_status, "paused", "trial billing row is paused");

    await expectSqlError(
      db.query(
        "select * from private.publish_site_version_internal($1::uuid, 1)",
        ["78787878-7878-4787-8787-787878787878"],
      ),
      /publishing_entitlement_required/,
      "publish RPC blocks resuming an expired first site without payment",
    );
    const paidSecondRepublish = await db.query(
      "select * from private.publish_site_version_internal($1::uuid, 1)",
      ["79797979-7979-4797-8797-797979797979"],
    );
    assert.equal(paidSecondRepublish.rows.length, 1, "second site can republish with its own active paid entitlement");

    // A grace row without evidence of a prior payment is malformed and must
    // not authorize a republish merely because its grace deadline is future.
    await db.query(
      "update public.site_billing_accounts set billing_status = 'grace', grace_ends_at = now() + interval '2 days', last_payment_at = null where project_id = $1::uuid",
      [siteSecond],
    );
    await expectSqlError(
      db.query("select * from private.publish_site_version_internal($1::uuid, 1)", ["79797979-7979-4797-8797-797979797979"]),
      /publishing_entitlement_required/,
      "grace state without verified prior payment cannot republish",
    );
    await db.query(
      "update public.site_billing_accounts set last_payment_at = now() where project_id = $1::uuid",
      [siteSecond],
    );
    await db.query(
      "update public.site_publications set is_published = false where project_id = $1::uuid",
      [siteSecond],
    );
    await db.query(
      "update public.site_publications set is_published = true where project_id = $1::uuid",
      [siteSecond],
    );
    await db.query(
      "update public.site_billing_accounts set billing_status = 'active', billing_period_end = now() + interval '30 days', grace_ends_at = null, last_payment_at = now() where project_id = $1::uuid",
      [siteSecond],
    );

    // An expired trial cannot cross the false-to-true publication transition.
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ownerA]);
    await expectSqlError(
      db.query("update public.site_publications set is_published = true where project_id = $1::uuid", [siteTrial]),
      /account_trial_reconciliation_required/,
      "expired trial cannot be republished by directly flipping the publication pointer",
    );
    await db.query(
      "update public.site_projects set status = 'published' where id = $1::uuid",
      [siteTrial],
    );
    const resumeWithoutPayment = await db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteTrial],
    );
    assert.equal(resumeWithoutPayment.rows[0].allowed, false, "expired first site cannot resume without a paid entitlement");
    const stillPrivateAfterResumeAttempt = await db.query(
      "select * from public.get_published_site($1::text)",
      ["trial-site"],
    );
    assert.equal(stillPrivateAfterResumeAttempt.rows.length, 0, "expired first site remains absent from public resolver");
    // Restore the worker's paused state so the following idempotency assertion
    // checks a clean second run rather than the deliberately tampered fixture.
    await db.query(
      "update public.site_publications set is_published = false where project_id = $1::uuid",
      [siteTrial],
    );
    await db.query(
      "update public.site_projects set status = 'draft' where id = $1::uuid",
      [siteTrial],
    );
    const paidSecondStillAllowed = await db.query(
      "select public.site_project_has_public_entitlement($1::uuid) as allowed",
      [siteSecond],
    );
    assert.equal(paidSecondStillAllowed.rows[0].allowed, true, "paid second site remains independently entitled");
    const paidSecondStatusAfterRestore = await db.query(
      "select * from public.get_my_site_publishing_entitlement($1::uuid)",
      [siteSecond],
    );
    assert.equal(paidSecondStatusAfterRestore.rows[0].entitlement_status, "active", "verified paid site reports active access");
    assert.equal(paidSecondStatusAfterRestore.rows[0].entitlement_type, "paid");

    const expiredAvailability = await db.query(
      "select public.get_public_site_availability($1::text) as status",
      ["trial-site"],
    );
    assert.equal(expiredAvailability.rows[0].status, "expired", "expired state remains identifiable after the cleanup worker unpublishes the site");

    const preserved = await db.query(
      "select (select count(*)::int from public.site_drafts where project_id = $1::uuid) as drafts, (select count(*)::int from public.site_versions where project_id = $1::uuid) as versions",
      [siteTrial],
    );
    assert.equal(preserved.rows[0].drafts, 1, "saved draft is preserved");
    assert.equal(preserved.rows[0].versions, 2, "original and republished version history are preserved");

    const legacyAfterExpiry = await db.query(
      "select p.status, publication.is_published, billing.billing_status from public.site_projects p join public.site_publications publication on publication.project_id = p.id left join public.site_billing_accounts billing on billing.project_id = p.id where p.id = $1::uuid",
      [siteLegacy],
    );
    assert.equal(legacyAfterExpiry.rows[0].status, "published");
    assert.equal(legacyAfterExpiry.rows[0].is_published, true);
    assert.equal(legacyAfterExpiry.rows[0].billing_status, "legacy_review");

    const secondRun = await db.query(
      "select public.expire_site_publication_entitlements(now(), 100) as processed",
    );
    assert.equal(secondRun.rows[0].processed, 0, "existing expiry worker retry is idempotent");

    const privileges = await db.query(`
      select
        has_function_privilege('anon', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'EXECUTE') as anon_can_run,
        has_function_privilege('authenticated', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'EXECUTE') as user_can_run,
        has_function_privilege('service_role', 'public.expire_site_publication_entitlements(timestamptz,integer)', 'EXECUTE') as service_can_run,
        has_function_privilege('authenticated', 'private.claim_site_account_trial(uuid)', 'EXECUTE') as user_can_claim_directly
    `);
    assert.equal(privileges.rows[0].anon_can_run, false);
    assert.equal(privileges.rows[0].user_can_run, false);
    assert.equal(privileges.rows[0].service_can_run, true);
    assert.equal(privileges.rows[0].user_can_claim_directly, false);

    const preservedAssets = await db.query(
      "select count(*)::int as count from public.site_versions where project_id = $1::uuid",
      [siteTrial],
    );
    assert.equal(preservedAssets.rows[0].count, 2, "original and republished content versions remain present after expiry");
  } finally {
    await db.close();
  }
});
