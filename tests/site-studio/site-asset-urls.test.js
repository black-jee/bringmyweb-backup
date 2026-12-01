import test from "node:test";
import assert from "node:assert/strict";
import { resolveOwnerSiteAssetUrls, resolvePublicSiteAssetUrls } from "../../src/site-studio/site-asset-urls.js";

const projectId = "11111111-1111-4111-8111-111111111111";
const assetId = "ast_0123456789abcdef0123456789abcdef";
const document = { sections: [{ props: { assetId } }] };

test("public bucket compatibility keeps current public URLs while private delivery is disabled", async () => {
  const client = { storage: { from: () => ({ getPublicUrl: (path) => ({ data: { publicUrl: "https://storage.test/" + path } }) }) } };
  assert.deepEqual(await resolveOwnerSiteAssetUrls(client, document, projectId), {
    [assetId]: "https://storage.test/" + projectId + "/" + assetId
  });
  assert.deepEqual(await resolvePublicSiteAssetUrls(client, document, projectId), {
    [assetId]: "https://storage.test/" + projectId + "/" + assetId
  });
});

test("owner private previews use signed storage URLs for exact project paths", async () => {
  let requested;
  const client = { storage: { from: () => ({ createSignedUrls: async (paths, ttl) => {
    requested = { paths, ttl };
    return { data: [{ path: paths[0], signedUrl: "https://storage.test/signed/one" }], error: null };
  } }) } };
  assert.deepEqual(await resolveOwnerSiteAssetUrls(client, document, projectId, {
    privateAssetDelivery: true, expiresInSeconds: 900
  }), { [assetId]: "https://storage.test/signed/one" });
  assert.deepEqual(requested, { paths: [projectId + "/" + assetId], ttl: 900 });
});

test("public private delivery uses the no-store Edge Function proxy for each referenced asset", async () => {
  const client = {};
  const urls = await resolvePublicSiteAssetUrls(client, document, projectId, {
    privateAssetDelivery: true,
    supabaseUrl: "https://project.supabase.co"
  });
  const url = new URL(urls[assetId]);
  assert.equal(url.pathname.endsWith("/functions/v1/site-public-asset"), true);
  assert.equal(url.searchParams.get("projectId"), projectId);
  assert.equal(url.searchParams.get("assetId"), assetId);
});

test("private asset resolvers fail closed on signing errors", async () => {
  const client = { storage: { from: () => ({ createSignedUrls: async () => ({ data: null, error: new Error("denied") }) }) } };
  await assert.rejects(resolveOwnerSiteAssetUrls(client, document, projectId, { privateAssetDelivery: true }), /denied/);
  const publicClient = {};
  await assert.rejects(resolvePublicSiteAssetUrls(publicClient, document, projectId, { privateAssetDelivery: true }), /Public asset delivery URL is not configured/);
});

test("owner private previews sign legacy-bucket objects instead of exposing public URLs", async () => {
  const requestedBuckets = [];
  const client = { storage: { from: (bucket) => {
    requestedBuckets.push(bucket);
    return { createSignedUrls: async (paths) => bucket === "site-studio-assets-private"
      ? { data: [{ path: paths[0], signedUrl: null, error: { message: "Object not found" } }], error: null }
      : { data: [{ path: paths[0], signedUrl: "https://legacy.test/signed/" + paths[0], error: null }], error: null }
    };
  } } };
  assert.deepEqual(await resolveOwnerSiteAssetUrls(client, document, projectId, {
    privateAssetDelivery: true,
    bucketName: "site-studio-assets-private"
  }), { [assetId]: "https://legacy.test/signed/" + projectId + "/" + assetId });
  assert.deepEqual(requestedBuckets, ["site-studio-assets-private", "site-studio-assets"]);
});


test("hosted owner resolver rejects public delivery before touching Storage", async () => {
  let publicCalls = 0;
  const client = { storage: { from: () => ({ getPublicUrl: () => { publicCalls++; return { data: { publicUrl: "https://public.test/file" } }; } }) } };
  await assert.rejects(resolveOwnerSiteAssetUrls(client, document, projectId, { deploymentEnvironment: "preview", privateAssetDelivery: false }), /required in hosted Preview and Production/);
  assert.equal(publicCalls, 0);
});

test("hosted public resolver rejects public delivery before touching Storage", async () => {
  let publicCalls = 0;
  const client = { storage: { from: () => ({ getPublicUrl: () => { publicCalls++; return { data: { publicUrl: "https://public.test/file" } }; } }) } };
  await assert.rejects(resolvePublicSiteAssetUrls(client, document, projectId, { deploymentEnvironment: "production", privateAssetDelivery: false }), /required in hosted Preview and Production/);
  assert.equal(publicCalls, 0);
});
