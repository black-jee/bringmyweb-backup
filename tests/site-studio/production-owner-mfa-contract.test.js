import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../../src/site-studio/SiteStudioApp.jsx", import.meta.url), "utf8");
const auth = readFileSync(new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx", import.meta.url), "utf8");
const edge = readFileSync(new URL("../../supabase/functions/production-owner-bootstrap/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../../supabase/migrations/20261203120000_production_owner_bootstrap_aal2.sql", import.meta.url), "utf8");

test("Production primary owner sessions require AAL2 after every auth source", () => {
  assert.match(app, /deploymentEnvironment === "production"/);
  assert.match(app, /bhavishyanamdeo23@gmail\.com/);
  assert.match(app, /supabase\.auth\.mfa\.getAuthenticatorAssuranceLevel/);
  assert.match(app, /authStatus === "owner-mfa"/);
  assert.match(app, /productionSupabaseUrl: import\.meta\.env\.VITE_SITE_STUDIO_PRODUCTION_SUPABASE_URL \|\| "https:\/\/gttcbcmwibafbvkebhhh\.supabase\.co"/);
  assert.match(app, /canResolveAuth = canOpenSiteStudio/);
  assert.match(app, /if \(!canResolveAuth \|\| isPublicRoute\)/);
  assert.match(app, /Owner identity verification is complete/);
  assert.match(auth, /supabase\.auth\.mfa\.enroll/);
  assert.match(auth, /supabase\.auth\.mfa\.challenge/);
  assert.match(auth, /supabase\.auth\.mfa\.verify/);
});

test("first-owner claim occurs only after AAL2 is verified and only once", () => {
  const resolver = app.indexOf("const resolveAccess");
  const aal2Gate = app.indexOf('assurance?.currentLevel !== "aal2"', resolver);
  const claim = app.indexOf('supabase.functions.invoke("production-owner-bootstrap"', resolver);
  const profileRead = app.indexOf('.from("profiles")', resolver);
  assert.ok(resolver >= 0 && aal2Gate > resolver && claim > aal2Gate);
  assert.ok(profileRead > aal2Gate, "Production profile reads must wait until owner AAL2 is verified");
  assert.doesNotMatch(auth.slice(auth.indexOf("const beginOwnerMfa"), auth.indexOf("const verifyOwnerMfa")), /from\("profiles"\)/);
  const verify = auth.indexOf("const verifyOwnerMfa");
  const clientAal2 = auth.indexOf('assurance?.currentLevel !== "aal2"', verify);
  assert.ok(verify >= 0 && clientAal2 > verify);
  assert.doesNotMatch(auth, /functions\.invoke\("production-owner-bootstrap"/);
});

test("server and SQL independently fail closed for owner bootstrap", () => {
  assert.match(edge, /admin\.auth\.getUser\(match\[1\]\)/);
  assert.match(edge, /claims\.aal !== "aal2"/);
  assert.match(edge, /claims\.sub !== user\.id/);
  assert.match(edge, /user\.email_confirmed_at/);
  assert.match(migration, /account\\.banned_until is null or account\\.banned_until <= pg_catalog\\.now\\(\\)/);
  assert.match(edge, /admin\.rpc\("claim_initial_platform_owner"/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /initial_owner_already_claimed/);
  assert.match(migration, /grant execute on function public\.claim_initial_platform_owner\(uuid\) to service_role/);
  assert.doesNotMatch(migration, /to authenticated/);
});
