import test from "node:test";
import assert from "node:assert/strict";
import { uploadR2SiteImage } from "../../src/site-studio/r2-upload-client.js";

const projectId = "11111111-1111-4111-8111-111111111111";
const assetId = "ast_fixture";
const token = "a".repeat(24);
const image = new Blob([new Uint8Array([255,216,255])], { type: "image/jpeg" });

test("R2 upload sends an authenticated single PUT to the Worker", async () => {
  const calls = [];
  const result = await uploadR2SiteImage({ endpoint: "https://assets.example.workers.dev/", accessToken: token, projectId, assetId, file: image, fetcher: async (...args) => {
    calls.push(args);
    return new Response(JSON.stringify({ code: "stored" }), { status: 201 });
  }});
  assert.deepEqual(result, { assetId });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "https://assets.example.workers.dev/v1/assets/" + projectId + "/" + assetId);
  assert.equal(calls[0][1].headers.Authorization, "Bearer " + token);
});

test("R2 upload refuses unsafe endpoint and ambiguous retries", async () => {
  await assert.rejects(() => uploadR2SiteImage({ endpoint: "http://assets.example", accessToken: token, projectId, assetId, file: image }), /not configured/);
  await assert.rejects(() => uploadR2SiteImage({ endpoint: "https://assets.example", accessToken: token, projectId, assetId, file: image, fetcher: async () => new Response("", { status: 503 }) }), /uncertain/);
});
