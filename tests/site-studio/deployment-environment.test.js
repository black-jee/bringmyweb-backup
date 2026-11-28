import test from "node:test";
import assert from "node:assert/strict";
import { getSiteStudioDeploymentAccess } from "../../src/site-studio/deployment-environment.js";

const testingUrl = "https://vctyqqzedytovfsayqae.supabase.co";
const legacyBackupUrl = "https://zkzgkovwktljfuuuhivk.supabase.co";

test("Vercel Production uses Testing001 only and remains gated until all approved migrations are verified", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: testingUrl }), { allowed: false, status: "production-schema-pending" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: testingUrl, productionSchemaReady: true }), { allowed: true, status: "production" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: legacyBackupUrl, productionSchemaReady: true }), { allowed: false, status: "production-target-mismatch" });
});

test("Vercel Preview uses the same approved Testing001 project as Production", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: testingUrl }), { allowed: true, status: "preview" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: legacyBackupUrl }), { allowed: false, status: "preview-target-mismatch" });
});

test("local development is allowed on Testing001 only and rejects the preserved legacy backup", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "development", supabaseUrl: testingUrl }), { allowed: true, status: "development" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "development", supabaseUrl: legacyBackupUrl }), { allowed: false, status: "unsupported-environment" });
});

test("unknown deployment environments fail closed", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "unknown", supabaseUrl: testingUrl }), { allowed: false, status: "unsupported-environment" });
});

test("project matching rejects lookalike hosts, URL paths, query strings, credentials, ports, and insecure protocols", () => {
  const lookalikes = [
    "https://vctyqqzedytovfsayqae.supabase.co.attacker.example",
    "https://attacker.example/vctyqqzedytovfsayqae",
    "https://attacker.example/?project=vctyqqzedytovfsayqae",
    "https://vctyqqzedytovfsayqae.supabase.co/path",
    "https://vctyqqzedytovfsayqae.supabase.co/?project=other",
    "https://vctyqqzedytovfsayqae.supabase.co/#fragment",
    "https://vctyqqzedytovfsayqae.supabase.co:8443",
    "http://vctyqqzedytovfsayqae.supabase.co",
    "https://zkzgkovwktljfuuuhivk.supabase.co.attacker.example",
    "https://zkzgkovwktljfuuuhivk.supabase.co/path",
    "https://user@vctyqqzedytovfsayqae.supabase.co",
    "not a URL"
  ];

  for (const supabaseUrl of lookalikes) {
    assert.deepEqual(
      getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl }),
      { allowed: false, status: "preview-target-mismatch" }
    );
    assert.deepEqual(
      getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl, productionSchemaReady: true }),
      { allowed: false, status: "production-target-mismatch" }
    );
  }
});
