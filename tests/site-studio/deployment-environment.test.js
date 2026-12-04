import test from "node:test";
import assert from "node:assert/strict";
import { getSiteStudioDeploymentAccess } from "../../src/site-studio/deployment-environment.js";

const testingUrl = "https://vctyqqzedytovfsayqae.supabase.co";
const productionUrl = "https://prodexample123.supabase.co";
const legacyBackupUrl = "https://zkzgkovwktljfuuuhivk.supabase.co";

test("Preview remains pinned to Testing001", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: testingUrl }), { allowed: true, status: "preview", publishingAllowed: true });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: productionUrl }), { allowed: false, status: "preview-target-mismatch", publishingAllowed: false });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: legacyBackupUrl }), { allowed: false, status: "preview-target-mismatch" });
});

test("Production requires a distinct explicit project and remains gated until schema approval", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: testingUrl, productionSupabaseUrl: testingUrl, productionSchemaReady: true }), { allowed: false, status: "production-target-mismatch", publishingAllowed: false });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: productionUrl, productionSupabaseUrl: productionUrl }), { allowed: false, status: "production-schema-pending", publishingAllowed: false });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: productionUrl, productionSupabaseUrl: productionUrl, productionWorkspaceAccessEnabled: true }), { allowed: true, status: "production-workspace-limited", publishingAllowed: false });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: productionUrl, productionSupabaseUrl: productionUrl, productionSchemaReady: true }), { allowed: true, status: "production", publishingAllowed: true });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: testingUrl, productionSupabaseUrl: productionUrl, productionSchemaReady: true }), { allowed: false, status: "production-target-mismatch" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: productionUrl, productionSchemaReady: true }), { allowed: false, status: "production-target-mismatch" });
});

test("local development is allowed on Testing001 only", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "development", supabaseUrl: testingUrl }), { allowed: true, status: "development", publishingAllowed: true });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "development", supabaseUrl: productionUrl }), { allowed: false, status: "unsupported-environment", publishingAllowed: false });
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
      getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl, productionSupabaseUrl: productionUrl, productionSchemaReady: true }),
      { allowed: false, status: "production-target-mismatch" }
    );
  }
});
