import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../../scripts/check-vercel-env.mjs", import.meta.url));
const releaseFlags = [
  "VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY",
  "VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED",
  "VITE_SITE_TRIAL_ACTIVATION_ENABLED",
  "VITE_SITE_TEST_PAYMENT_LANE_ENABLED",
  "VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED",
  "VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY"
];

function withFlags(overrides = {}) {
  return Object.fromEntries(releaseFlags.map((name) => [name, name === "VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY" ? "true" : "false"]).concat(Object.entries(overrides)));
}

function baseEnvironment(overrides = {}) {
  const env = { ...process.env };
  // Each test simulates exactly one platform; do not inherit the host CI provider.
  delete env.VERCEL;
  delete env.RENDER;
  delete env.WORKERS_CI;
  delete env.CLOUDFLARE_WORKERS;
  delete env.VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL;
  // Production simulations must never inherit enabled Preview-only features.
  for (const key of ["VITE_SITE_OWNER_PREVIEW_ENABLED","VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW","VITE_SITE_AFFILIATE_ENABLED","VITE_SITE_AFFILIATE_OPERATOR_ENABLED","VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED","VITE_SITE_AFFILIATE_DEMO_ENABLED","VITE_SITE_AFFILIATE_TEST_ENABLED"]) delete env[key];
  return { ...env, ...withFlags(), ...overrides };
}

function run(overrides = {}) {
  const env = baseEnvironment(overrides);
  return spawnSync(process.execPath, [script], { env, encoding: "utf8" });
}

test("deployment environment guard skips non-Vercel local builds", () => {
  const env = baseEnvironment({ VERCEL: "0" });
  delete env.RENDER;
  delete env.VITE_SUPABASE_URL;
  delete env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Skipped outside Vercel and Render/);
});

test("deployment environment guard blocks Vercel builds when required values are missing", () => {
  const env = baseEnvironment({ VERCEL: "1", VERCEL_ENV: "preview" });
  delete env.RENDER;
  delete env.VITE_SUPABASE_URL;
  delete env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/);
});

test("deployment environment guard accepts complete Vercel Preview configuration with private asset delivery enabled", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Vercel preview configuration is present/);
});

test("deployment environment guard accepts complete Render Preview configuration", () => {
  const result = run({
    VERCEL: "0",
    RENDER: "true",
    VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "preview",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Render preview configuration is present/);
});

test("deployment environment guard rejects Render when its environment classification is missing", () => {
  const env = baseEnvironment({
    VERCEL: "0",
    RENDER: "true",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  delete env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT=preview or production/);
});

test("deployment environment guard rejects an unsupported Render environment", () => {
  const result = run({
    VERCEL: "0",
    RENDER: "true",
    VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "development",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT=preview or production/);
});

test("deployment environment guard rejects Preview builds pointed at the preserved backup project", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VITE_SUPABASE_URL: "https://zkzgkovwktljfuuuhivk.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /must target the approved Testing001/);
});

test("deployment environment guard rejects missing explicit release flag values", () => {
  const env = baseEnvironment({ VERCEL: "1", VERCEL_ENV: "preview" });
  delete env.VITE_SITE_TRIAL_ACTIVATION_ENABLED;
  env.VITE_SUPABASE_URL = "https://vctyqqzedytovfsayqae.supabase.co";
  env.VITE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_value";
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /VITE_SITE_TRIAL_ACTIVATION_ENABLED/);
});

test("deployment environment guard accepts explicit false non-asset flags without enabling those features", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value",
    ...Object.fromEntries(releaseFlags.map((name) => [name, name === "VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY" ? "true" : "false"]))
  });
  assert.equal(result.status, 0, result.stderr);
});

test("deployment environment guard rejects malformed or non-HTTPS project URLs", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VITE_SUPABASE_URL: "http://example.com",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /HTTPS Supabase project URL/);
});

test("deployment environment guard blocks Render builds when required Supabase values are missing", () => {
  const env = baseEnvironment({ VERCEL: "0", RENDER: "true", VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "preview" });
  delete env.VITE_SUPABASE_URL;
  delete env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const result = spawnSync(process.execPath, [script], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing required Render environment variable/);
  assert.match(result.stderr, /VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY/);
});

test("deployment environment guard rejects Production without a separate explicit project", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "production",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL is required/);
});

test("deployment environment guard rejects Production configured to use Testing001", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "production",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Production must use a separate Supabase project/);
});

test("deployment environment guard accepts Production only when both URLs match the approved project", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "production",
    VITE_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co",
    VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_production_value"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Vercel production configuration is present/);
});

test("deployment environment guard rejects Production URL mismatch", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "production",
    VITE_SUPABASE_URL: "https://vctyqqzedytovfsayqae.supabase.co",
    VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /must exactly match/);
});


for (const platform of [
  { name: "Vercel Preview", values: { VERCEL: "1", VERCEL_ENV: "preview" } },
  { name: "Vercel Production", values: { VERCEL: "1", VERCEL_ENV: "production", VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co" } },
  { name: "Render Preview", values: { VERCEL: "0", RENDER: "true", VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "preview" } },
  { name: "Render Production", values: { VERCEL: "0", RENDER: "true", VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT: "production", VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co" } }
]) {
  test("deployment guard rejects " + platform.name + " when private asset delivery is false", () => {
    const production = platform.name.endsWith("Production");
    const result = run({
      ...platform.values,
      VITE_SUPABASE_URL: production ? "https://gttcbcmwibafbvkebhhh.supabase.co" : "https://vctyqqzedytovfsayqae.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_value",
      VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY: "false"
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY must be true/);
  });
}


test("deployment environment guard rejects the QA Test Mode payment lane in Production", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "production",
    VITE_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co",
    VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_production_value",
    VITE_SITE_TEST_PAYMENT_LANE_ENABLED: "true"
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /VITE_SITE_TEST_PAYMENT_LANE_ENABLED must be false/);
});

test("deployment environment guard accepts Production when the QA Test Mode payment lane is explicitly disabled", () => {
  const result = run({
    VERCEL: "1",
    VERCEL_ENV: "production",
    VITE_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co",
    VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL: "https://gttcbcmwibafbvkebhhh.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_production_value",
    VITE_SITE_TEST_PAYMENT_LANE_ENABLED: "false"
  });
  assert.equal(result.status, 0, result.stderr);
});


for(const detected of [{WORKERS_CI:"1"},{CLOUDFLARE_WORKERS:"1"}]){
  test("Cloudflare build guard: explicit targets and release flags "+Object.keys(detected)[0],()=>{
    const preview={...detected,VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT:"preview",VITE_SUPABASE_URL:"https://vctyqqzedytovfsayqae.supabase.co",VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture"};
    const prod={...preview,VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT:"production",VITE_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co"};
    for(const config of [preview,prod]){const r=run(config);assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/Cloudflare (preview|production) configuration is present/);}
    for(const [config,reason] of [[{...preview,VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT:""},/DEPLOYMENT_ENVIRONMENT/],[{...preview,VITE_SUPABASE_URL:prod.VITE_SUPABASE_URL},/approved Testing001/],[{...preview,VITE_SUPABASE_PUBLISHABLE_KEY:""},/missing required Cloudflare/],[{...preview,VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY:"false"},/PRIVATE_ASSET_DELIVERY/],[{...preview,VITE_SITE_TRIAL_ACTIVATION_ENABLED:""},/release flag/],[{...preview,VERCEL:"1",VERCEL_ENV:"preview"},/ambiguous/],[{...prod,VITE_SITE_TEST_PAYMENT_LANE_ENABLED:"true"},/Test Mode/],[{...prod,VITE_SUPABASE_URL:preview.VITE_SUPABASE_URL},/exactly match/],[{...prod,VITE_SUPABASE_URL:"https://wrongproject.supabase.co",VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL:"https://wrongproject.supabase.co"},/approved BringMyWeb Production/]]){
      const r=run(config);assert.equal(r.status,1,r.stdout);assert.match(r.stderr,reason);
    }
  });
}


for(const platform of [
  {name:"Vercel",values:{VERCEL:"1",VERCEL_ENV:"production"}},
  {name:"Render",values:{RENDER:"true",VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT:"production"}}
]){
  test(platform.name+" Production pins both URLs to the exact approved project",()=>{
    const correct={...platform.values,VITE_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture"};
    const passed=run(correct);assert.equal(passed.status,0,passed.stderr);
    for(const wrong of ["https://wrongproject.supabase.co","https://zkzgkovwktljfuuuhivk.supabase.co"]){
      const rejected=run({...correct,VITE_SUPABASE_URL:wrong,VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL:wrong});
      assert.equal(rejected.status,1,rejected.stdout);
      assert.match(rejected.stderr,/approved BringMyWeb Production/);
    }
    const mismatch=run({...correct,VITE_SUPABASE_URL:"https://wrongproject.supabase.co"});
    assert.equal(mismatch.status,1,mismatch.stdout);assert.match(mismatch.stderr,/exactly match/);
  });
}

for (const flag of ["VITE_SITE_OWNER_PREVIEW_ENABLED","VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW","VITE_SITE_AFFILIATE_ENABLED","VITE_SITE_AFFILIATE_OPERATOR_ENABLED","VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED"]) {
 test("Production rejects unreleased flag "+flag,()=>{
  const result=run({VERCEL:"1",VERCEL_ENV:"production",VITE_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture",[flag]:"true"});
  assert.equal(result.status,1);assert.match(result.stderr,/unreleased owner or affiliate flags/);
 });
 test("Testing001 Preview permits "+flag,()=>{
  const result=run({VERCEL:"1",VERCEL_ENV:"preview",VITE_SUPABASE_URL:"https://vctyqqzedytovfsayqae.supabase.co",VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture",[flag]:"true"});
  assert.equal(result.status,0,result.stderr);
 });
}

test("practice mode requires enrollment-only Testing001 Preview",()=>{
 const preview={VERCEL:"1",VERCEL_ENV:"preview",VITE_SUPABASE_URL:"https://vctyqqzedytovfsayqae.supabase.co",VITE_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture",VITE_SITE_AFFILIATE_DEMO_ENABLED:"true",VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW:"true",VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED:"false"};
 const good=run(preview);assert.equal(good.status,0,good.stderr);
 for(const invalid of [{...preview,VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW:"false"},{...preview,VITE_SITE_AFFILIATE_WITHDRAWALS_ENABLED:"true"}]){const result=run(invalid);assert.equal(result.status,1);assert.match(result.stderr,/Demo requires enrollment-only Testing001 Preview/);}
 const production=run({...preview,VERCEL_ENV:"production",VITE_SITE_AFFILIATE_ENROLLMENT_PREVIEW:"false",VITE_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co",VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL:"https://gttcbcmwibafbvkebhhh.supabase.co"});assert.equal(production.status,1);assert.match(production.stderr,/unreleased owner or affiliate flags/);
});
