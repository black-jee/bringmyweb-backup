import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dashboard = readFileSync("src/site-studio/BhavishyaDashboardApp.jsx", "utf8");
const setup = readFileSync("supabase/functions/bhavishya-owner-initial-setup/index.ts", "utf8");

assert.match(dashboard, /const OWNER_USERNAME = "bhavishya"/);
assert.match(dashboard, /bhavishya@auth\.bhavishyacodz\.invalid/);
assert.match(dashboard, /signInWithPassword/);
assert.match(dashboard, /functions\.invoke\("bhavishya-owner-initial-setup"/);
assert.match(dashboard, /platform_role/);
assert.match(dashboard, /getUserIdentities/);
assert.match(dashboard, /unlinkIdentity\(googleIdentity\)/);
assert.doesNotMatch(dashboard, /resetPasswordForEmail|PASSWORD_RECOVERY|Set \/ change password/);
assert.doesNotMatch(dashboard, /SUPABASE_SERVICE_ROLE_KEY|service_role/);

assert.match(setup, /verify_jwt|Bearer/);
assert.match(setup, /auth\.getUser/);
assert.match(setup, /profiles/);
assert.match(setup, /platform_role/);
assert.match(setup, /auth\.admin\.updateUserById/);
assert.match(setup, /email_confirm: true/);
assert.match(setup, /password,/);
assert.match(setup, /SUPABASE_SERVICE_ROLE_KEY/);
assert.doesNotMatch(setup, /console\.log\(.*password/i);

console.log("Bhavishya username-auth contract checks passed.");

assert.doesNotMatch(dashboard, /getAuthenticatorAssuranceLevel|supabase\.auth\.mfa|mfa-required|signInWithOAuth|One-time owner setup/);
assert.match(dashboard, /signInWithPassword/);
assert.match(dashboard, /profile\?\.platform_role !== "owner"/);
