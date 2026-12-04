#!/usr/bin/env node
/**
 * Read-only Production PostgREST schema-boundary probe.
 *
 * Required environment:
 *   SUPABASE_URL
 *   SUPABASE_ANON_KEY (legacy anon JWT) or SUPABASE_PUBLISHABLE_KEY
 *
 * This deliberately uses a synthetic, nonexistent slug and read-only RPCs only.
 * It never submits reviews, enquiries, forms, payments, or other customer data.
 */
import assert from "node:assert/strict";

const baseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const apiKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

assert.ok(baseUrl, "SUPABASE_URL is required");
assert.ok(apiKey, "SUPABASE_ANON_KEY or SUPABASE_PUBLISHABLE_KEY is required");

const probeSlug = "__postgrest_private_schema_boundary_probe__";

async function rpc(schema, functionName, body) {
  const response = await fetch(`${baseUrl}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Accept-Profile": schema,
      "Content-Profile": schema,
    },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let payload;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = text; }
  return { status: response.status, payload };
}

// Public RPC remains reachable and returns an empty result for a synthetic slug.
const publicResult = await rpc("public", "list_public_site_reviews", {
  p_slug: probeSlug,
  p_limit: 1,
});
assert.equal(
  publicResult.status,
  200,
  `public.list_public_site_reviews should remain callable; received HTTP ${publicResult.status}: ${JSON.stringify(publicResult.payload)}`,
);
assert.ok(
  Array.isArray(publicResult.payload) && publicResult.payload.length === 0,
  `synthetic public review lookup should return an empty array: ${JSON.stringify(publicResult.payload)}`,
);

// The same internal SECURITY DEFINER implementation must not be addressable
// through PostgREST. PGRST106 is PostgREST's explicit "schema not exposed" response.
const privateResult = await rpc("private", "list_public_site_reviews", {
  p_slug: probeSlug,
  p_limit: 1,
});
assert.equal(
  privateResult.status,
  406,
  `private.list_public_site_reviews must not be exposed; received HTTP ${privateResult.status}: ${JSON.stringify(privateResult.payload)}`,
);
assert.equal(
  privateResult.payload?.code,
  "PGRST106",
  `private schema should be rejected as not exposed: ${JSON.stringify(privateResult.payload)}`,
);

console.log("PASS: public review RPC is callable and returns an empty result for a synthetic slug.");
console.log("PASS: direct private SECURITY DEFINER RPC is denied because private is not exposed.");
