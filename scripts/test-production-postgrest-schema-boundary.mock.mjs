#!/usr/bin/env node
/**
 * Deterministic HTTP contract test for the read-only Production PostgREST probe.
 * Uses a loopback mock server and synthetic data only; no network credentials.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";

const requests = [];
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  requests.push({
    path: request.url,
    schema: request.headers["accept-profile"],
    contentSchema: request.headers["content-profile"],
    apiKey: request.headers.apikey,
    authorization: request.headers.authorization,
    body: body ? JSON.parse(body) : null,
  });

  if (request.url !== "/rest/v1/rpc/list_public_site_reviews") {
    response.writeHead(404).end();
    return;
  }
  if (request.headers["accept-profile"] === "public") {
    response.writeHead(200, { "content-type": "application/json" }).end("[]");
    return;
  }
  if (request.headers["accept-profile"] === "private") {
    response.writeHead(406, { "content-type": "application/json" }).end(JSON.stringify({
      code: "PGRST106",
      message: "The schema must be one of: public, graphql_public",
    }));
    return;
  }
  response.writeHead(400).end("{}");
});

server.listen(0, "127.0.0.1");
await once(server, "listening");
const { port } = server.address();

try {
  const child = spawn(process.execPath, ["scripts/test-production-postgrest-schema-boundary.mjs"], {
    stdio: "inherit",
    env: {
      ...process.env,
      SUPABASE_URL: `http://127.0.0.1:${port}`,
      SUPABASE_ANON_KEY: "local-mock-key",
    },
  });
  const exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", resolve);
  });
  assert.equal(exitCode, 0, "PostgREST probe must pass against the deterministic mock");
  assert.equal(requests.length, 2, "probe must issue exactly two requests");
  assert.deepEqual(requests.map((item) => item.schema), ["public", "private"]);
  assert.ok(requests.every((item) => item.contentSchema === item.schema));
  assert.ok(requests.every((item) => item.apiKey === "local-mock-key"));
  assert.ok(requests.every((item) => item.authorization === "Bearer local-mock-key"));
  assert.deepEqual(requests.map((item) => item.body), [
    { p_slug: "__postgrest_private_schema_boundary_probe__", p_limit: 1 },
    { p_slug: "__postgrest_private_schema_boundary_probe__", p_limit: 1 },
  ]);
  console.log("PASS: probe sends only the two expected read-only RPC requests with synthetic inputs.");
} finally {
  server.close();
  await once(server, "close");
}
