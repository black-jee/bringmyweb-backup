import test from "node:test";
import assert from "node:assert/strict";
import { uploadR2SiteImage } from "../../src/site-studio/r2-upload-client.js";

const projectId = "11111111-1111-4111-8111-111111111111";
const assetId = "ast_r2_fixture123";
const token = 'aaa.'+Buffer.from(JSON.stringify({iss:'https://vctyqqzedytovfsayqae.supabase.co/auth/v1',role:'authenticated'})).toString('base64url')+'.ccc';
const image = new Blob([new Uint8Array([255,216,255])], { type: "image/jpeg" });

test("R2 upload sends an authenticated single PUT to the Worker", async () => {
  const calls = [];
  const result = await uploadR2SiteImage({ endpoint: "https://bringmyweb-assets-preview.blackjee-learn.workers.dev/", accessToken: token, projectId, assetId, file: image, fetcher: async (...args) => {
    calls.push(args);
    return new Response(JSON.stringify({ code: "stored" }), { status: 201 });
  }});
  assert.deepEqual(result, { assetId });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "https://bringmyweb-assets-preview.blackjee-learn.workers.dev/v1/assets/" + projectId + "/" + assetId);
  assert.equal(calls[0][1].headers.Authorization, "Bearer " + token);
});

test("R2 upload refuses unsafe endpoint and ambiguous retries", async () => {
  await assert.rejects(() => uploadR2SiteImage({ endpoint: "http://assets.example", accessToken: token, projectId, assetId, file: image }), /not configured/);
  await assert.rejects(() => uploadR2SiteImage({ endpoint: "https://bringmyweb-assets-preview.blackjee-learn.workers.dev", accessToken: token, projectId, assetId, file: image, fetcher: async () => new Response("", { status: 503 }) }), /uncertain/);
});

const endpoint = "https://bringmyweb-assets-preview.blackjee-learn.workers.dev";
const base = { endpoint, accessToken: token, projectId, assetId, file: image };
test("direct upload rejects credential-routing lookalikes and legacy IDs", async () => {
  for (const patch of [{endpoint:"https://bringmyweb-assets-preview.other-account.workers.dev"},{endpoint:endpoint+":444"},{endpoint:endpoint+"/path"},{endpoint:endpoint+"?x=1"},{assetId:"ast_fixture123"},{projectId:"AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA"}]) {
    await assert.rejects(uploadR2SiteImage({...base,...patch,fetcher:()=>assert.fail("network")}), /not configured/);
  }
});
test("invalid token, unsupported image and aborted scope never send PUT", async () => {
  const controller = new AbortController(); controller.abort();
  for (const patch of [{accessToken:"a".repeat(24)},{file:new Blob([],{type:"image/png"})},{file:new Blob(["x"],{type:"image/svg+xml"})},{file:new Blob([new Uint8Array(3145729)],{type:"image/png"})},{signal:controller.signal}]) {
    await assert.rejects(uploadR2SiteImage({...base,...patch,fetcher:()=>assert.fail("network")}));
  }
});
test("network failure, invalid 201 receipt and timeout never retry automatically", async () => {
  for (const mode of ["network","receipt","timeout"]) {
    let calls = 0;
    await assert.rejects(uploadR2SiteImage({...base,fetcher:async()=>{calls++;if(mode==="network")throw Error("interrupted");return mode==="receipt"?Response.json({code:"other"},{status:201}):new Response("",{status:408});}}), /uncertain/);
    assert.equal(calls,1);
  }
});
