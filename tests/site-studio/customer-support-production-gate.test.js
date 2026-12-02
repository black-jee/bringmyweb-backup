import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("customer support remains hidden in the frontend until the explicit release flag is enabled", async () => {
  const app = await read("src/site-studio/BhavishyaDashboardApp.jsx");
  const workspace = await read("src/site-studio/SiteStudioWorkspace.jsx");
  const shell = await read("src/site-studio/refresh/StudioRefreshShell.jsx");
  const runbook = await read("docs/PRODUCTION-INSTALLATION-AND-OWNER-BOOTSTRAP-RUNBOOK-2026-12-01.md");

  assert.match(app, /VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true"/);
  assert.match(app, /if \(!CUSTOMER_SUPPORT_ENABLED\) \{/);
  assert.match(app, /if \(!CUSTOMER_SUPPORT_ENABLED \|\| !ticketId\) return/);
  assert.match(app, /CUSTOMER_SUPPORT_ENABLED \? <button[^\n]*Support inbox/);
  assert.match(app, /CUSTOMER_SUPPORT_ENABLED \? <button[^\n]*Customer Help &amp; Feedback/);
  assert.match(app, /\{CUSTOMER_SUPPORT_ENABLED \? <section className="bhavishya-platform-feedback"/);
  assert.match(app, /Customer support is not activated/);

  assert.match(workspace, /VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true"/);
  assert.match(workspace, /if \(screen === "help"\) return CUSTOMER_SUPPORT_ENABLED/);
  assert.match(workspace, /Help &amp; Feedback is not activated/);
  assert.match(shell, /NAV_ITEMS\.filter\(\(\{id\}\) => id !== "help" \|\| CUSTOMER_SUPPORT_ENABLED\)/);
  assert.match(runbook, /support operations.*disabled/i);
  assert.match(runbook, /VITE_SITE_CUSTOMER_SUPPORT_ENABLED/);
});

test("the database setting remains the authoritative fail-closed support release gate", async () => {
  const supportSql = await read("supabase/production-baseline/015_customer_support.sql");
  const ownerSql = await read("supabase/production-baseline/017_platform_owner_aal2_operations.sql");

  assert.match(supportSql, /enabled boolean not null default false/);
  assert.match(supportSql, /where settings\.singleton is true and settings\.enabled is true/);
  assert.match(supportSql, /raise exception 'support_feature_disabled'/);
  assert.match(ownerSql, /perform private\.require_site_customer_support_enabled\(\)/);
  assert.match(ownerSql, /private\.is_platform_owner_aal2\(\)/);
});
