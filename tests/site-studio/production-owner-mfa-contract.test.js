import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const auth = readFileSync(new URL("../../src/site-studio/auth/SiteStudioAuthExperience.jsx", import.meta.url), "utf8");
const edge = readFileSync(new URL("../../supabase/functions/production-owner-bootstrap/index.ts", import.meta.url), "utf8");
const migration = readFileSync(new URL("../../supabase/migrations/20261203120000_production_owner_bootstrap_aal2.sql", import.meta.url), "utf8");

test("primary owner login requires TOTP enrollment or challenge and AAL2", () => {
  assert.match(auth, /bhavishya.*@gmail\.com/);
  assert.match(auth, /supabase\.auth\.mfa\.enroll/);
  assert.match(auth, /supabase\.auth\.mfa\.challenge/);
  assert.match(auth, /supabase\.auth\.mfa\.verify/);
  assert.match(auth, /assurance\?\.currentLevel !== "aal2"/);
});

test("first-owner privilege claim is invoked only after AAL2 verification", () => {
  const verify = auth.indexOf("const verifyOwnerMfa");
  const aal2 = auth.indexOf('assurance?.currentLevel !== "aal2"', verify);
  const claim = auth.indexOf('supabase.functions.invoke("production-owner-bootstrap"', verify);
  assert.ok(verify >= 0 && aal2 > verify && claim > aal2);
});

test("server and SQL independently fail closed for owner bootstrap", () => {
  assert.match(edge, /admin\.auth\.getUser\(match\[1\]\)/);
  assert.match(edge, /claims\.aal !== "aal2"/);
  assert.match(edge, /user\.email_confirmed_at/);
  assert.match(edge, /admin\.rpc\("claim_initial_platform_owner"/);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /initial_owner_already_claimed/);
  assert.match(migration, /grant execute on function public\.claim_initial_platform_owner\(uuid\) to service_role/);
  assert.doesNotMatch(migration, /to authenticated/);
});
