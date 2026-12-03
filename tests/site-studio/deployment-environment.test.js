import test from "node:test";
import assert from "node:assert/strict";
import { getSiteStudioDeploymentAccess } from "../../src/site-studio/deployment-environment.js";

const testingUrl = "https://vctyqqzedytovfsayqae.supabase.co";
const productionUrl = "https://gttcbcmwibafbvkebhhh.supabase.co";
const legacyBackupUrl = "https://zkzgkovwktljfuuuhivk.supabase.co";

test("Vercel Production uses the separate Production project and stays gated until schema approval", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: productionUrl }), { allowed: false, customerWorkspaceAllowed: false, status: "production-schema-pending" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: productionUrl, productionSchemaReady: true }), { allowed: true, customerWorkspaceAllowed: true, status: "production" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: testingUrl, productionSchemaReady: true }), { allowed: false, customerWorkspaceAllowed: false, status: "production-target-mismatch" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl: legacyBackupUrl, productionSchemaReady: true }), { allowed: false, customerWorkspaceAllowed: false, status: "production-target-mismatch" });
});

test("Vercel Preview uses Testing001 and rejects the separate Production project", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: testingUrl }), { allowed: true, customerWorkspaceAllowed: true, status: "preview" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: productionUrl }), { allowed: false, customerWorkspaceAllowed: false, status: "preview-target-mismatch" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl: legacyBackupUrl }), { allowed: false, customerWorkspaceAllowed: false, status: "preview-target-mismatch" });
});

test("local development uses Testing001 only", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "development", supabaseUrl: testingUrl }), { allowed: true, customerWorkspaceAllowed: true, status: "development" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "development", supabaseUrl: productionUrl }), { allowed: false, customerWorkspaceAllowed: false, status: "unsupported-environment" });
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "development", supabaseUrl: legacyBackupUrl }), { allowed: false, customerWorkspaceAllowed: false, status: "unsupported-environment" });
});

test("unknown deployment environments fail closed", () => {
  assert.deepEqual(getSiteStudioDeploymentAccess({ deploymentEnvironment: "unknown", supabaseUrl: testingUrl }), { allowed: false, customerWorkspaceAllowed: false, status: "unsupported-environment" });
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
    "https://gttcbcmwibafbvkebhhh.supabase.co.attacker.example",
    "https://gttcbcmwibafbvkebhhh.supabase.co/path",
    "https://zkzgkovwktljfuuuhivk.supabase.co.attacker.example",
    "https://zkzgkovwktljfuuuhivk.supabase.co/path",
    "https://user@vctyqqzedytovfsayqae.supabase.co",
    "not a URL"
  ];

  for (const supabaseUrl of lookalikes) {
    assert.deepEqual(
      getSiteStudioDeploymentAccess({ deploymentEnvironment: "preview", supabaseUrl }),
      { allowed: false, customerWorkspaceAllowed: false, status: "preview-target-mismatch" }
    );
    assert.deepEqual(
      getSiteStudioDeploymentAccess({ deploymentEnvironment: "production", supabaseUrl, productionSchemaReady: true }),
      { allowed: false, customerWorkspaceAllowed: false, status: "production-target-mismatch" }
    );
  }
});

test("Production customer workspace can be released without enabling public publishing", () => {
  assert.deepEqual(
    getSiteStudioDeploymentAccess({
      deploymentEnvironment: "production",
      supabaseUrl: productionUrl,
      productionWorkspaceReady: true
    }),
    { allowed: false, customerWorkspaceAllowed: true, status: "production-workspace-only" }
  );
  assert.deepEqual(
    getSiteStudioDeploymentAccess({
      deploymentEnvironment: "production",
      supabaseUrl: productionUrl,
      productionWorkspaceReady: false
    }),
    { allowed: false, customerWorkspaceAllowed: false, status: "production-schema-pending" }
  );
  assert.deepEqual(
    getSiteStudioDeploymentAccess({
      deploymentEnvironment: "production",
      supabaseUrl: testingUrl,
      productionWorkspaceReady: true
    }),
    { allowed: false, customerWorkspaceAllowed: false, status: "production-target-mismatch" }
  );
});
