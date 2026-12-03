import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

const workdir = process.env.SUPABASE_TEST_DIR;
if (!workdir) throw new Error("SUPABASE_TEST_DIR must point to the isolated local Supabase project.");

function parseEnv(output) {
  const values = {};
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) values[match[1]] = match[2].replace(/^"(.*)"$/, "$1");
  }
  return values;
}

const local = parseEnv(execFileSync("npx", ["--yes", "supabase@3.4.0", "status", "-o", "env"], {
  cwd: workdir,
  encoding: "utf8",
}));
const apiUrl = local.API_URL;
const anonKey = local.ANON_KEY;
const serviceKey = local.SERVICE_ROLE_KEY;
const databaseUrl = local.DB_URL;
if (!apiUrl || !anonKey || !serviceKey || !databaseUrl) {
  throw new Error("Local Supabase status did not provide API_URL, ANON_KEY, SERVICE_ROLE_KEY and DB_URL.");
}

function runSql(sql) {
  return execFileSync("psql", [
    databaseUrl, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", sql,
  ], { encoding: "utf8" }).trim();
}

async function request(route, options = {}) {
  const key = options.key || anonKey;
  const token = options.token || key;
  const headers = { apikey: key, Authorization: "Bearer " + token };
  if (options.contentType) headers["Content-Type"] = options.contentType;
  if (options.jsonBody !== undefined) headers["Content-Type"] = "application/json";
  if (options.method === "POST" && route.startsWith("/storage/v1/object/")) headers["x-upsert"] = "false";
  return fetch(apiUrl + route, {
    method: options.method || "GET",
    headers,
    body: options.jsonBody !== undefined ? JSON.stringify(options.jsonBody) : options.body,
  });
}

async function responseText(response) {
  return response.text();
}

async function createUser(user, requestedRole) {
  const response = await request("/auth/v1/admin/users", {
    method: "POST",
    key: serviceKey,
    token: serviceKey,
    jsonBody: {
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: {
        display_name: "Baseline Integration",
        platform_role: requestedRole,
        role: requestedRole,
      },
    },
  });
  const raw = await responseText(response);
  if (!response.ok) throw new Error("Auth user creation failed (" + response.status + "): " + raw);
  const created = JSON.parse(raw);
  user.id = created.id || (created.user && created.user.id) || "";
  if (!user.id) throw new Error("Auth Admin API did not return a user ID.");
}

async function signIn(user) {
  const response = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    key: anonKey,
    token: anonKey,
    jsonBody: { email: user.email, password: user.password },
  });
  const raw = await responseText(response);
  if (!response.ok) throw new Error("Local Auth sign-in failed (" + response.status + "): " + raw);
  return JSON.parse(raw).access_token;
}

async function rpc(name, args) {
  const response = await request("/rest/v1/rpc/" + name, {
    method: "POST",
    key: serviceKey,
    token: serviceKey,
    jsonBody: args,
  });
  const raw = await responseText(response);
  if (!response.ok) throw new Error(name + " failed (" + response.status + "): " + raw);
  return raw ? JSON.parse(raw) : null;
}

async function upload(pathname, token, body = image, contentType = "image/webp") {
  return request("/storage/v1/object/site-studio-assets-private/" + pathname.split("/").map(encodeURIComponent).join("/"), {
    method: "POST",
    token,
    body,
    contentType,
  });
}

async function removeObject(pathname) {
  const response = await request("/storage/v1/object/site-studio-assets-private", {
    method: "DELETE",
    key: serviceKey,
    token: serviceKey,
    jsonBody: { prefixes: [pathname] },
  });
  if (!response.ok && response.status !== 404) {
    throw new Error("Service-role Storage cleanup failed (" + response.status + "): " + await responseText(response));
  }
}

async function deleteAuthUser(user) {
  if (!user.id) return;
  const response = await request("/auth/v1/admin/users/" + user.id, {
    method: "DELETE",
    key: serviceKey,
    token: serviceKey,
  });
  if (!response.ok && response.status !== 404) {
    throw new Error("Auth cleanup failed (" + response.status + "): " + await responseText(response));
  }
}

const image = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==", "base64");
const userA = { id: "", email: "baseline-a-" + randomUUID() + "@example.invalid", password: "Baseline-A-" + randomUUID() + "!" };
const userB = { id: "", email: "baseline-b-" + randomUUID() + "@example.invalid", password: "Baseline-B-" + randomUUID() + "!" };
const projectA = randomUUID();
const projectB = randomUUID();
const slugA = "baseline-a-" + randomUUID().replace(/-/g, "").slice(0, 8);
const slugB = "baseline-b-" + randomUUID().replace(/-/g, "").slice(0, 8);
const assetPath = projectA + "/ast_" + randomUUID().replace(/-/g, "").slice(0, 20);
let userADeleted = false;

try {
  console.log("==> Testing clean-catalog preflight rejects unexpected custom types and domains");
  const installer = path.resolve("scripts/install-production-baseline.mjs");
  const assertCustomTypeRejected = (createSql, dropSql, description) => {
    runSql(createSql);
    try {
      let rejected = false;
      try {
        execFileSync(process.execPath, [installer, "--local-test"], {
          env: { ...process.env, DATABASE_URL: databaseUrl },
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
      } catch (error) {
        rejected = String(error.stderr || "").includes("pre-existing custom types/domains");
      }
      assert.equal(rejected, true, "installer must reject " + description);
      assert.equal(runSql("select to_regclass('private.production_baseline_installations') is null"), "t",
        "custom-type preflight rejection must happen before creating the installer ledger");
    } finally {
      runSql(dropSql);
    }
  };
  assertCustomTypeRejected(
    "create type public.production_baseline_preflight_sentinel as enum ('unexpected')",
    "drop type public.production_baseline_preflight_sentinel",
    "a pre-existing enum",
  );
  assertCustomTypeRejected(
    "create domain public.production_baseline_array_domain as text[]",
    "drop domain public.production_baseline_array_domain",
    "a pre-existing domain over an array type",
  );

  console.log("==> Testing clean-catalog preflight rejects an unexpected private schema");
  runSql("create schema private");
  let privateSchemaRejected = false;
  try {
    execFileSync(process.execPath, [installer, "--local-test"], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    privateSchemaRejected = String(error.stderr || "").includes("private schema exists without the installer ledger");
  }
  assert.equal(privateSchemaRejected, true, "installer must reject a pre-existing private schema without its ledger");
  runSql("drop schema private");

  console.log("==> Testing transaction-safe partial install and restart on disposable local Supabase");
  let interrupted = false;
  try {
    execFileSync(process.execPath, [installer, "--local-test"], {
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        PRODUCTION_BASELINE_TEST_FAIL_AFTER_MODULE: "8",
      },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    const diagnostic = String(error.stderr || "");
    interrupted = diagnostic.includes("Intentional local-test interruption after committed module 8.");
  }
  assert.equal(interrupted, true, "installer test must stop deliberately after module 8");
  assert.equal(
    runSql("select count(*) from private.production_baseline_installations"),
    "8",
    "modules 1-8 and their ledger rows must commit together before the simulated interruption",
  );

  console.log("==> Restarting installer; it must verify and skip modules 1-8, then apply 9-20");
  execFileSync(process.execPath, [installer, "--local-test"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "inherit",
  });
  assert.equal(
    runSql("select count(*) from private.production_baseline_installations"),
    "20",
    "restart must complete the exact 20-module checksum ledger",
  );

  console.log("==> Verifying private Storage bucket configuration");
  const bucketCount = runSql(
    "select count(*) from storage.buckets where id='site-studio-assets-private' and public=false and file_size_limit=3145728"
  );
  assert.equal(bucketCount, "1", "expected exactly one correctly configured private Site Studio bucket");
  const legacyBucketCount = runSql("select count(*) from storage.buckets where id='site-studio-assets'");
  assert.equal(legacyBucketCount, "0", "legacy public Site Studio bucket must not exist in the clean Production baseline");

  console.log("==> Creating Auth users with hostile user-editable role metadata");
  await createUser(userA, "owner");
  await createUser(userB, "owner");

  const profilesResponse = await request(
    "/rest/v1/profiles?id=eq." + encodeURIComponent(userA.id) + "&select=id,platform_role",
    { key: serviceKey, token: serviceKey },
  );
  const profilesRaw = await responseText(profilesResponse);
  if (!profilesResponse.ok) throw new Error("Profile read failed (" + profilesResponse.status + "): " + profilesRaw);
  const profiles = JSON.parse(profilesRaw);
  assert.equal(profiles.length, 1, "Auth trigger must provision exactly one profile");
  assert.equal(profiles[0].platform_role, "member", "user metadata must never grant platform owner");

  console.log("==> Creating two isolated owner projects and signing in");
  runSql(
    "insert into public.site_projects(id,owner_user_id,name,slug) values " +
    "('" + projectA + "','" + userA.id + "','Baseline owner A','" + slugA + "')," +
    "('" + projectB + "','" + userB.id + "','Baseline owner B','" + slugB + "')"
  );
  const tokenA = await signIn(userA);
  const tokenB = await signIn(userB);

  console.log("==> Testing real Storage API owner isolation");
  const ownUpload = await upload(assetPath, tokenA);
  if (!ownUpload.ok) throw new Error("Owner A private upload failed (" + ownUpload.status + "): " + await responseText(ownUpload));

  const crossOwnerPath = projectA + "/ast_" + randomUUID().replace(/-/g, "").slice(0, 20);
  const crossOwnerUpload = await upload(crossOwnerPath, tokenB);
  assert.equal(crossOwnerUpload.ok, false, "Owner B must not upload into Owner A's project path");

  const ownRead = await request("/storage/v1/object/authenticated/site-studio-assets-private/" + assetPath, { token: tokenA });
  assert.equal(ownRead.ok, true, "Owner A must read their own private asset");

  const crossOwnerRead = await request("/storage/v1/object/authenticated/site-studio-assets-private/" + assetPath, { token: tokenB });
  assert.equal(crossOwnerRead.ok, false, "Owner B must not read Owner A's private asset");

  const anonymousRead = await request("/storage/v1/object/authenticated/site-studio-assets-private/" + assetPath, { token: anonKey });
  assert.equal(anonymousRead.ok, false, "Anonymous visitors must not read private assets directly");

  const serviceRead = await request("/storage/v1/object/authenticated/site-studio-assets-private/" + assetPath, {
    key: serviceKey,
    token: serviceKey,
  });
  assert.equal(serviceRead.ok, true, "Trusted service role must be able to read private assets for the server-side proxy");
  assert.deepEqual(Buffer.from(await serviceRead.arrayBuffer()), image, "service-role Storage read must return the exact uploaded object");

  console.log("==> Testing persisted account-deletion manifest and Storage recovery receipt");
  const prepared = await rpc("prepare_account_deletion", { p_user_id: userA.id });
  assert.ok(Array.isArray(prepared), "prepare_account_deletion must return a manifest array");
  const siteAssets = await rpc("prepare_site_asset_deletion", { p_user_id: userA.id });
  assert.ok(Array.isArray(siteAssets) && siteAssets.includes("private:" + assetPath), "private asset path must be persisted before Auth deletion");

  await deleteAuthUser(userA);
  userADeleted = true;

  const resumed = await rpc("resume_account_deletion_storage", { p_user_id: userA.id });
  assert.ok(resumed && Array.isArray(resumed.site_asset_paths), "deletion resume must return the persisted private asset manifest");
  assert.ok(resumed.site_asset_paths.includes("private:" + assetPath), "resume must not lose the asset manifest after Auth/project cascade");

  const beforeCleanup = runSql(
    "select count(*) from storage.objects where bucket_id='site-studio-assets-private' and name='" + assetPath + "'"
  );
  assert.equal(beforeCleanup, "1", "Auth deletion must leave the private object for explicit manifest-driven cleanup");

  const premature = await request("/rest/v1/rpc/complete_account_deletion_storage", {
    method: "POST",
    key: serviceKey,
    token: serviceKey,
    jsonBody: { p_user_id: userA.id },
  });
  assert.equal(premature.ok, false, "deletion barrier must reject completion before a Storage cleanup receipt exists");

  await removeObject(assetPath);
  const afterCleanup = runSql(
    "select count(*) from storage.objects where bucket_id='site-studio-assets-private' and name='" + assetPath + "'"
  );
  assert.equal(afterCleanup, "0", "Storage API must remove the exact persisted private object");

  const marked = await rpc("mark_account_deletion_storage_cleanup_complete", { p_user_id: userA.id });
  assert.equal(marked, true, "Storage cleanup receipt must be recorded");
  const completed = await rpc("complete_account_deletion_storage", { p_user_id: userA.id });
  assert.equal(completed, true, "account deletion barrier must clear only after the matching cleanup receipt");
  const remainingJobs = runSql(
    "select count(*) from private.account_deletion_jobs where user_id='" + userA.id + "'"
  );
  assert.equal(remainingJobs, "0", "completed account deletion must remove its durable write barrier");

  console.log("PASS: 20-module clean baseline replayed on real local Supabase Auth/Storage; role isolation, private Storage API, cross-owner denial and account-deletion recovery passed.");
} finally {
  try {
    if (!userADeleted && assetPath) await removeObject(assetPath);
  } catch (error) {
    console.error("Cleanup warning for Owner A Storage object:", error.message);
  }
  try {
    await deleteAuthUser(userA);
  } catch (error) {
    console.error("Cleanup warning for Owner A Auth user:", error.message);
  }
  try {
    await deleteAuthUser(userB);
  } catch (error) {
    console.error("Cleanup warning for Owner B Auth user:", error.message);
  }
}
