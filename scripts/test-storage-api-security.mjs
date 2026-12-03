import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

function parseEnv(output) {
  const values = {};
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) values[match[1]] = match[2].replace(/^"(.*)"$/, "$1");
  }
  return values;
}

const local = parseEnv(execFileSync("npx", ["--yes", "supabase@3.4.0", "status", "-o", "env"], { encoding: "utf8" }));
const apiUrl = process.env.API_URL || local.API_URL;
const anonKey = process.env.ANON_KEY || local.ANON_KEY;
const serviceKey = process.env.SERVICE_ROLE_KEY || local.SERVICE_ROLE_KEY;
const databaseUrl = process.env.DATABASE_URL || local.DB_URL;
if (!apiUrl || !anonKey || !serviceKey || !databaseUrl) {
  throw new Error("Local Supabase status did not provide API_URL, ANON_KEY, SERVICE_ROLE_KEY and DB_URL.");
}

const userA = { id: "", email: "storage-a-" + randomUUID() + "@example.invalid", password: "Local-Storage-A-" + randomUUID() + "!" };
const userB = { id: "", email: "storage-b-" + randomUUID() + "@example.invalid", password: "Local-Storage-B-" + randomUUID() + "!" };
const projectA = randomUUID();
const projectB = randomUUID();
const slugA = "storage-a-" + randomUUID();
const slugB = "storage-b-" + randomUUID();
const pathPublicA = projectA + "/public.webp";
const pathPrivateA = projectA + "/private.webp";
const pathPrivateB = projectB + "/private.webp";
const pathCrossOwner = projectB + "/a-cross-owner.webp";
const pathBadMime = projectA + "/not-an-image.txt";
const pathOversize = projectA + "/oversize.webp";
const pathAnonymous = projectA + "/anonymous.webp";
const image = Buffer.from("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEAAUAmJaQAA3AA/v89WAAAAA==", "base64");

async function request(path, options = {}) {
  const key = options.key || anonKey;
  const token = options.token || key;
  const headers = { apikey: key, Authorization: "Bearer " + token };
  if (options.contentType) headers["Content-Type"] = options.contentType;
  if (options.jsonBody !== undefined) headers["Content-Type"] = "application/json";
  if (options.method === "POST" && path.startsWith("/storage/v1/object/")) headers["x-upsert"] = "false";
  const response = await fetch(apiUrl + path, {
    method: options.method || "GET",
    headers,
    body: options.jsonBody !== undefined ? JSON.stringify(options.jsonBody) : options.body,
  });
  return { response, text: await response.text() };
}

async function createUser(user) {
  const result = await request("/auth/v1/admin/users", {
    method: "POST", key: serviceKey, token: serviceKey, contentType: "application/json",
    body: JSON.stringify({ email: user.email, password: user.password, email_confirm: true }),
  });
  if (!result.response.ok) throw new Error("Auth user creation failed (" + result.response.status + "): " + result.text);
  const created = JSON.parse(result.text);
  user.id = created.id || (created.user && created.user.id) || "";
  if (!user.id) throw new Error("Auth Admin API did not return a user ID.");
}

async function signIn(user) {
  const result = await request("/auth/v1/token?grant_type=password", {
    method: "POST", key: anonKey, token: anonKey, contentType: "application/json",
    body: JSON.stringify({ email: user.email, password: user.password }),
  });
  if (!result.response.ok) throw new Error("Local Auth sign-in failed (" + result.response.status + "): " + result.text);
  return JSON.parse(result.text).access_token;
}

function runSql(sql) {
  return execFileSync("psql", [databaseUrl, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" }).trim();
}

function runServiceSql(sql) {
  return runSql("begin; set local role service_role; " +
    "set local request.jwt.claim.role = 'service_role'; " +
    "set local request.jwt.claims = '{\"role\":\"service_role\"}'; " +
    sql + "; commit;");
}

function objectPath(bucket, path, mode = "object") {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return "/storage/v1/" + mode + "/" + bucket + "/" + encoded;
}

async function upload(bucket, path, token, body = image, contentType = "image/webp") {
  return request(objectPath(bucket, path), { method: "POST", token, body, contentType });
}

async function removeObject(bucket, path) {
  const result = await request("/storage/v1/object/" + bucket, { method: "DELETE", key: serviceKey, token: serviceKey, jsonBody: { prefixes: [path] } });
  if (!result.response.ok && result.response.status !== 404) {
    throw new Error("Service-role Storage deletion failed (" + result.response.status + "): " + result.text);
  }
}

async function deleteAuthUser(user) {
  if (!user.id) return;
  const result = await request("/auth/v1/admin/users/" + user.id, { method: "DELETE", key: serviceKey, token: serviceKey });
  if (!result.response.ok && result.response.status !== 404) {
    throw new Error("Auth cleanup failed (" + result.response.status + "): " + result.text);
  }
}

let completed = false;
try {
  await createUser(userA);
  await createUser(userB);

  runSql("insert into public.site_projects(id,owner_user_id,name,slug,status) values " +
    "('" + projectA + "','" + userA.id + "','Storage API owner A','" + slugA + "','draft')," +
    "('" + projectB + "','" + userB.id + "','Storage API owner B','" + slugB + "','draft')");

  const tokenA = await signIn(userA);
  const tokenB = await signIn(userB);

  for (const item of [
    ["site-studio-assets", pathPublicA, tokenA, "owner A public upload"],
    ["site-studio-assets-private", pathPrivateA, tokenA, "owner A private upload"],
    ["site-studio-assets-private", pathPrivateB, tokenB, "owner B private upload"],
  ]) {
    const result = await upload(item[0], item[1], item[2]);
    if (!result.response.ok) throw new Error(item[3] + " failed (" + result.response.status + "): " + result.text);
  }

  const anonymousUpload = await upload("site-studio-assets", pathAnonymous, anonKey);
  if (anonymousUpload.response.ok) throw new Error("Anonymous caller uploaded into the public Site Studio bucket.");

  const anonymousUpdate = await request(objectPath("site-studio-assets", pathPublicA), {
    method: "PUT", token: anonKey, body: image, contentType: "image/webp",
  });
  if (anonymousUpdate.response.ok) throw new Error("Anonymous caller updated an existing public Site Studio object.");

  const anonymousDelete = await request("/storage/v1/object/site-studio-assets", {
    method: "DELETE", key: anonKey, token: anonKey, jsonBody: { prefixes: [pathPublicA] },
  });
  // Storage may return a successful empty response when RLS filters every row.
  // Verify persisted state rather than treating HTTP 2xx as proof of deletion.
  const afterAnonymousDelete = runSql(
    "select count(*) from storage.objects where bucket_id='site-studio-assets' and name='" + pathPublicA + "'"
  );
  if (afterAnonymousDelete !== "1") {
    throw new Error("Anonymous caller removed a public Site Studio object (HTTP " +
      anonymousDelete.response.status + "; remaining rows " + afterAnonymousDelete + ").");
  }

  const duplicateUpload = await upload("site-studio-assets-private", pathPrivateA, tokenA);
  if (duplicateUpload.response.ok) throw new Error("Storage unexpectedly overwrote an existing version-managed object.");

  const badMimeUpload = await upload("site-studio-assets-private", pathBadMime, tokenA, Buffer.from("not an image"), "text/plain");
  if (badMimeUpload.response.ok) throw new Error("Private bucket accepted a disallowed text/plain object.");

  const oversizeUpload = await upload("site-studio-assets-private", pathOversize, tokenA, Buffer.alloc(3145729), "image/webp");
  if (oversizeUpload.response.ok) throw new Error("Private bucket accepted an object larger than 3 MiB.");

  const crossUpload = await upload("site-studio-assets-private", pathCrossOwner, tokenA);
  if (crossUpload.response.ok) throw new Error("Owner A uploaded into owner B's private project folder.");

  const ownRead = await request(objectPath("site-studio-assets-private", pathPrivateA, "object/authenticated"), { token: tokenA });
  if (!ownRead.response.ok) throw new Error("Owner A could not read their private object: " + ownRead.response.status);

  const crossRead = await request(objectPath("site-studio-assets-private", pathPrivateA, "object/authenticated"), { token: tokenB });
  if (crossRead.response.ok) throw new Error("Owner B read owner A's private object.");

  const anonymousRead = await request(objectPath("site-studio-assets-private", pathPrivateA, "object/authenticated"), { key: anonKey, token: anonKey });
  if (anonymousRead.response.ok) throw new Error("Anonymous caller read a private Site Studio object.");

  const publicRead = await request(objectPath("site-studio-assets", pathPublicA, "object/public"), { key: anonKey, token: anonKey });
  if (!publicRead.response.ok) throw new Error("Anonymous public-bucket read failed: " + publicRead.response.status);

  const browserDelete = await request("/storage/v1/object/site-studio-assets-private", { method: "DELETE", token: tokenA, jsonBody: { prefixes: [pathPrivateA] } });
  // The browser delete policy is intentionally absent; verify the private object
  // remains persisted even if Storage responds with an empty 2xx result.
  const afterBrowserDelete = runSql(
    "select count(*) from storage.objects where bucket_id='site-studio-assets-private' and name='" + pathPrivateA + "'"
  );
  if (afterBrowserDelete !== "1") {
    throw new Error("Authenticated browser caller removed a managed private object (HTTP " +
      browserDelete.response.status + "; remaining rows " + afterBrowserDelete + ").");
  }

  runServiceSql("select public.prepare_account_deletion('" + userA.id + "'); " +
    "select public.prepare_site_asset_deletion('" + userA.id + "')");
  const persisted = runSql("select site_asset_paths::text from private.account_deletion_jobs where user_id='" + userA.id + "'");
  if (!persisted.includes(pathPublicA) || !persisted.includes("private:" + pathPrivateA)) {
    throw new Error("Both Storage paths were not persisted in the deletion manifest: " + persisted);
  }

  await removeObject("site-studio-assets", pathPublicA);
  await removeObject("site-studio-assets-private", pathPrivateA);

  const remainingDeletionObjects = runSql(
    "select count(*) from storage.objects where " +
    "(bucket_id='site-studio-assets' and name='" + pathPublicA + "') or " +
    "(bucket_id='site-studio-assets-private' and name='" + pathPrivateA + "')"
  );
  if (remainingDeletionObjects !== "0") {
    throw new Error("Storage API returned success but deletion objects remain (" + remainingDeletionObjects + ").");
  }

  await deleteAuthUser(userA);

  // Bind confirmed Storage API deletion to the exact persisted manifests before
  // the completion RPC is allowed to clear the durable account-deletion barrier.
  const receipt = runServiceSql("select public.mark_account_deletion_storage_cleanup_complete('" + userA.id + "')");
  if (receipt !== "t") throw new Error("Storage cleanup receipt returned " + receipt + ", expected true.");

  const resumedRaw = runServiceSql("select public.resume_account_deletion_storage('" + userA.id + "')::text");
  const resumed = JSON.parse(resumedRaw);
  if (!resumed.site_asset_paths || !resumed.site_asset_paths.includes(pathPublicA) ||
      !resumed.site_asset_paths.includes("private:" + pathPrivateA)) {
    throw new Error("Post-Auth recovery did not resume both Storage paths: " + resumedRaw);
  }

  const result = runServiceSql("select public.complete_account_deletion_storage('" + userA.id + "')");
  if (result !== "t") throw new Error("Deletion completion returned " + result + ", expected true.");
  if (runSql("select count(*) from private.account_deletion_jobs where user_id='" + userA.id + "'") !== "0") {
    throw new Error("Deletion job remained after completion.");
  }

  await removeObject("site-studio-assets-private", pathPrivateB);
  await deleteAuthUser(userB);
  completed = true;
  console.log("Storage API checks passed: owner upload, anonymous upload/update/delete denial, no-overwrite, MIME/size rejection, cross-owner upload/read denial, private anonymous-read denial, public read and browser-delete denial.");
  console.log("Account-deletion recovery passed through actual Storage API deletes, Auth deletion, persisted-manifest resume and completion-barrier cleanup.");
} finally {
  if (!completed) {
    await removeObject("site-studio-assets", pathPublicA).catch(() => {});
    await removeObject("site-studio-assets-private", pathPrivateA).catch(() => {});
    await removeObject("site-studio-assets-private", pathPrivateB).catch(() => {});
    await removeObject("site-studio-assets-private", pathCrossOwner).catch(() => {});
    await removeObject("site-studio-assets-private", pathBadMime).catch(() => {});
    await removeObject("site-studio-assets-private", pathOversize).catch(() => {});
    await removeObject("site-studio-assets", pathAnonymous).catch(() => {});
    if (userA.id || userB.id) {
      const ids = [userA.id, userB.id].filter(Boolean).map((id) => "'" + id + "'").join(",");
      if (ids) {
        try { runSql("delete from private.account_deletion_jobs where user_id in (" + ids + ")"); } catch {}
      }
    }
    await deleteAuthUser(userA).catch(() => {});
    await deleteAuthUser(userB).catch(() => {});
  }
}
