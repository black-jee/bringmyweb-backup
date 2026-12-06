import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const handler = await readFile(
  new URL("../../supabase/functions/site-public-asset/index.ts", import.meta.url),
  "utf8"
);
const shared = await readFile(
  new URL("../../supabase/functions/_shared/site-public-assets.ts", import.meta.url),
  "utf8"
);
const assetBudget = await readFile(
  new URL("../../supabase/functions/_shared/site-public-asset-budget.ts", import.meta.url),
  "utf8"
);
const config = await readFile(
  new URL("../../supabase/config.toml", import.meta.url),
  "utf8"
);
const denoConfig = JSON.parse(await readFile(
  new URL("../../deno.json", import.meta.url),
  "utf8"
));
const abuseBudget = await readFile(
  new URL("../../supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql", import.meta.url),
  "utf8"
);
const privateStorage = await readFile(
  new URL("../../supabase/validation/site_studio_private_asset_delivery_proposal.sql", import.meta.url),
  "utf8"
);
const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8"
);
const accountDeletion = await readFile(
  new URL("../../supabase/functions/_shared/account-deletion.ts", import.meta.url),
  "utf8"
);
const initialBucketMigration = await readFile(
  new URL("../../supabase/migrations/20261111022807_site_studio_public_asset_storage.sql", import.meta.url),
  "utf8"
);

test("public image proxy accepts only bounded GET references and sends no-store headers", () => {
  assert.match(config, /\[functions\.site-public-asset\][\s\S]*verify_jwt = false/i);
  assert.match(handler, /req\.method !== "GET"/);
  assert.match(handler, /url\.searchParams\.get\("projectId"\)/);
  assert.match(handler, /url\.searchParams\.get\("assetId"\)/);
  assert.match(handler, /UUID =/);
  assert.match(handler, /ASSET_ID =/);
  assert.match(handler, /MAX_SITE_PUBLIC_ASSET_BYTES/);
  assert.match(assetBudget, /MAX_SITE_PUBLIC_ASSET_BYTES = 3 \* 1024 \* 1024/);
  assert.match(handler, /Cache-Control.*no-store, max-age=0/);
  assert.match(handler, /X-Content-Type-Options.*nosniff/);
});

test("asset proxy rechecks entitlement, publication and current version on every request", () => {
  assert.match(handler, /site_project_has_public_entitlement/);
  assert.match(handler, /from\("site_projects"\)[\s\S]*status/);
  assert.match(handler, /from\("site_publications"\)[\s\S]*is_published/);
  assert.match(handler, /from\("site_versions"\)[\s\S]*document/);
  assert.match(handler, /collectReferencedAssetIds\(version\.document\)\.has\(assetId\)/);
  assert.ok(handler.indexOf("site_project_has_public_entitlement") < handler.indexOf('.from("site_projects")'));
  assert.ok(handler.indexOf("collectReferencedAssetIds(version.document).has(assetId)") < handler.indexOf(".info(assetPath)"));
});

test("asset proxy rejects oversized objects from metadata before downloading bytes", () => {
  assert.match(handler, /assetSize > MAX_SITE_PUBLIC_ASSET_BYTES/);
  assert.match(assetBudget, /MAX_SITE_PUBLIC_ASSET_BYTES = 3 \* 1024 \* 1024/);
  assert.ok(handler.includes(".info(assetPath)"));
  assert.ok(handler.includes("typeof assetSize !== \"number\""));
  assert.ok(handler.includes("!Number.isSafeInteger(assetSize)"));
  assert.ok(handler.includes("assetSize > MAX_SITE_PUBLIC_ASSET_BYTES"));
  assert.match(handler, /objectSize !== assetSize/);
  assert.match(handler, /objectSize > MAX_SITE_PUBLIC_ASSET_BYTES/);
});

test("asset proxy streams only referenced image objects with a strict MIME allowlist", () => {
  assert.match(handler, /PRIVATE_ASSET_BUCKET = "site-studio-assets-private"/);
  assert.match(handler, /\.from\(PRIVATE_ASSET_BUCKET\)[\s\S]*\.info\(assetPath\)/);
  assert.doesNotMatch(handler, /LEGACY_PUBLIC_ASSET_BUCKET|\.from\("site-studio-assets"\)/);
  assert.match(handler, /\.storage[\s\S]*\.download\(assetPath\)/);
  assert.match(handler, /ALLOWED_TYPES = new Set\(\["image\/jpeg", "image\/png", "image\/webp", "image\/avif"\]\)/);
  assert.match(handler, /new Response\(object/);
  assert.match(handler, /!ALLOWED_TYPES\.has\(contentType\)/);
  assert.match(handler, /Content-Length.*String\(object\.size\)/);
  assert.doesNotMatch(handler, /createSignedUrl/);
  assert.match(shared, /treeJson/);
  assert.match(shared, /asset_?id/i);
});

test("private storage proposal has valid preflight ordering and a single owner-read policy", () => {
  assert.match(privateStorage, /site_studio_assets_bucket_missing/);
  assert.ok(privateStorage.includes("object.metadata->>'size' ~ '^[0-9]+$'"));
  assert.match(privateStorage, /site_studio_assets_size_preflight_failed/);
  assert.match(privateStorage, /site_studio_assets_anonymous_read_policy_present/);
  assert.match(privateStorage, /set public = false/i);
  assert.match(privateStorage, /file_size_limit = 3145728/i);
  assert.match(privateStorage, /site_studio_assets_private_bucket_verification_failed/);
  assert.match(privateStorage, /for select to authenticated/i);
  assert.match(privateStorage, /project\.owner_user_id = \(select auth\.uid\(\)\)/);
  assert.match(privateStorage, /private\.is_active_account\(\)/);
  assert.doesNotMatch(privateStorage, /for select to anon/i);
  assert.match(privateStorage, /bucket\.public is false[\s\S]*bucket\.file_size_limit = 3145728/i);
  assert.equal((privateStorage.match(/create policy "site studio owners read assets for their own sites"/g) || []).length, 1);
  assert.ok(privateStorage.indexOf("site_studio_assets_size_preflight_failed") < privateStorage.indexOf("update storage.buckets"));
  assert.ok(privateStorage.indexOf("site_studio_assets_anonymous_read_policy_present") < privateStorage.indexOf("update storage.buckets"));
});


test("asset write paths use unique insert-only uploads and the private proposal tightens the bucket cap", () => {
  assert.match(workspace, /const assetId = "ast_" \+ randomId/);
  // Uploads use the optimizer output, not the untrusted original file. The
  // source image is prechecked and the optimized image is checked again.
  assert.match(workspace, /optimizeSiteImage\(file, \{ maxBytes: MAX_ASSET_UPLOAD_BYTES \}\)/);
  assert.match(workspace, /storage\.from\(ASSET_BUCKET\)\.upload\(path, optimized,[\s\S]*upsert: false/);
  assert.doesNotMatch(accountDeletion, /\.upload\(|createSignedUploadUrl|uploadToSignedUrl/);
  assert.match(accountDeletion, /site-studio-assets-private/);
  assert.match(accountDeletion, /startsWith\("private:"\)/);
  assert.match(config, /\[storage\][\s\S]*file_size_limit = "3MiB"/);
  assert.match(initialBucketMigration, /\x27site-studio-assets\x27,[\s\S]*5242880/);
  assert.match(privateStorage, /file_size_limit = 3145728/);
});

test("asset byte budget requires conservative maximum reservation until immutable reads are proven", () => {
  assert.match(abuseBudget, /reserve the full[\s\S]*bucket upload ceiling \(5 MiB\), not assetInfo\.size/i);
  assert.match(abuseBudget, /hard size cap is verified to cover every upload path/i);
  assert.match(abuseBudget, /including privileged\/service-role writers/i);
  assert.match(abuseBudget, /If that invariant cannot be proven, keep delivery disabled/i);
});

test("PGlite budget suite covers exact max-byte reservation and denies all direct counter-table privileges", async () => {
  const runtimeTest = await readFile(
    new URL("./public-asset-budget-pglite.test.ts", import.meta.url),
    "utf8"
  );
  assert.match(runtimeTest, /exact configured 5 MiB bucket maximum must be reservable/);
  for (const role of ["anon", "authenticated", "service_role"]) {
    for (const privilege of ["SELECT", "INSERT", "UPDATE", "DELETE"]) {
      assert.ok(
        runtimeTest.includes(`has_table_privilege('${role}', 'private.site_public_asset_budget_windows', '${privilege}')`),
        `${role} must be checked for direct ${privilege} access`
      );
    }
  }
});

test("public asset delivery hard-fails before Storage access until release gates pass", () => {
  const guard = handler.indexOf('return reply(503, "asset_delivery_not_released")');
  assert.notEqual(guard, -1, "the endpoint must remain explicitly disabled");
  assert.ok(handler.indexOf("site_public_asset_delivery_is_enabled") < handler.indexOf(".storage"), "the database release gate must run before Storage access");
  assert.ok(guard < handler.indexOf(".storage"), "the guard must run before Storage access");
});

test("asset budget design reference matches the deployed Edge limiter integration", () => {
  assert.match(abuseBudget, /applied to Testing001 as migration 20261128193326/i);
  assert.match(abuseBudget, /Edge handler now calls both reservation RPCs/i);
  assert.match(abuseBudget, /Production remains untouched/i);
  assert.match(handler, /site_project_has_public_entitlement/);
  assert.match(handler, /reserve_site_public_asset_request_budget/);
  assert.match(handler, /reserve_site_public_asset_bytes/);
  assert.ok(handler.indexOf("site_project_has_public_entitlement") < handler.indexOf("reserve_site_public_asset_request_budget"), "entitlement must be checked before budget consumption");
  assert.ok(handler.indexOf("reserve_site_public_asset_bytes") < handler.indexOf(".download(assetPath)"), "bytes must be reserved before download");
});

test("public asset abuse budget proposal uses shared atomic per-project and global counters", () => {
  assert.match(abuseBudget, /private\.site_public_asset_budget_windows/);
  assert.match(abuseBudget, /primary key \(window_started_at, scope_kind, scope_key\)/);
  assert.match(abuseBudget, /date_bin\(interval '60 seconds'/);
  assert.match(abuseBudget, /for update/i);
  assert.match(abuseBudget, /scope_kind = 'global'/);
  assert.match(abuseBudget, /scope_kind = 'project'/);
  assert.match(abuseBudget, /request_count = request_count \+ 1/);
  assert.match(abuseBudget, /bytes_reserved = bytes_reserved \+ p_bytes/);
  assert.match(abuseBudget, /p_bytes > 5242880/);
  assert.match(abuseBudget, /window_started_at < clock_timestamp\(\) - interval '48 hours'/);
  assert.match(abuseBudget, /revoke all on function public\.reserve_site_public_asset_request_budget[\s\S]*from public, anon, authenticated/i);
  assert.match(abuseBudget, /grant execute on function public\.reserve_site_public_asset_request_budget[\s\S]*to service_role/i);
  assert.match(abuseBudget, /grant execute on function public\.reserve_site_public_asset_bytes[\s\S]*to service_role/i);
  assert.match(abuseBudget, /grant execute on function public\.prune_site_public_asset_budget_windows[\s\S]*to service_role/i);
  assert.match(abuseBudget, /lock global first, then project/i);
  assert.equal(
    (abuseBudget.match(/site_public_asset_budget_window_elapsed_retry/g) || []).length,
    2,
    "both reservation RPCs must reject stale windows after lock waits",
  );
  assert.match(abuseBudget, /before public publishing entitlement has been confirmed/i);
  assert.match(abuseBudget, /site_project_has_public_entitlement first/i);
  assert.match(abuseBudget, /never download/i);
  assert.doesNotMatch(abuseBudget, /x-forwarded-for|cf-connecting-ip|client_ip/i);
});

test("Deno keeps the 24-hour dependency-age guard with only the required Babel package exempted", () => {
  assert.equal(denoConfig.minimumDependencyAge.age, "PT24H");
  assert.deepEqual(denoConfig.minimumDependencyAge.exclude, ["npm:@babel/*"]);
});
