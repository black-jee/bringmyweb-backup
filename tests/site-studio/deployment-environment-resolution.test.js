import test from "node:test";
import assert from "node:assert/strict";
import { resolveDeploymentEnvironment } from "../../scripts/deployment-environment.mjs";

test("Vercel Preview and Production classifications are preserved", () => {
  assert.equal(resolveDeploymentEnvironment({ isVercel: true, vercelEnvironment: "preview" }), "preview");
  assert.equal(resolveDeploymentEnvironment({ isVercel: true, vercelEnvironment: "production" }), "production");
});

test("Render requires an explicit Preview or Production classification", () => {
  assert.equal(resolveDeploymentEnvironment({ isRender: true, renderEnvironment: "preview" }), "preview");
  assert.equal(resolveDeploymentEnvironment({ isRender: true, renderEnvironment: "production" }), "production");
  assert.throws(() => resolveDeploymentEnvironment({ isRender: true }), /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
  assert.throws(() => resolveDeploymentEnvironment({ isRender: true, renderEnvironment: "development" }), /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
});

test("local builds default to development without affecting hosted builds", () => {
  assert.equal(resolveDeploymentEnvironment(), "development");
});

test("ambiguous or unsupported hosted environments fail closed", () => {
  assert.throws(() => resolveDeploymentEnvironment({ isVercel: true, isRender: true, vercelEnvironment: "preview", renderEnvironment: "preview" }), /ambiguous/);
  assert.throws(() => resolveDeploymentEnvironment({ isVercel: true, vercelEnvironment: "" }), /VERCEL_ENV/);
  assert.throws(() => resolveDeploymentEnvironment({ isVercel: true, vercelEnvironment: "staging" }), /VERCEL_ENV/);
});


test("Cloudflare requires explicit hosted classification and rejects mixed platforms", () => {
  for(const environment of ["preview","production"]) assert.equal(resolveDeploymentEnvironment({isCloudflare:true,cloudflareEnvironment:environment}),environment);
  for(const environment of ["","development","staging"]) assert.throws(()=>resolveDeploymentEnvironment({isCloudflare:true,cloudflareEnvironment:environment}),/VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT/);
  for(const provider of [{isVercel:true},{isRender:true}]) assert.throws(()=>resolveDeploymentEnvironment({...provider,isCloudflare:true,cloudflareEnvironment:"preview"}),/ambiguous/);
});
