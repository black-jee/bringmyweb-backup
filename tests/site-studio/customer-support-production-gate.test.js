import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../../" + path, import.meta.url), "utf8");

test("owner dashboard keeps disabled Production support APIs dormant", async () => {
  const app = await read("src/site-studio/BhavishyaDashboardApp.jsx");
  const workspace = await read("src/site-studio/SiteStudioWorkspace.jsx");
  const shell = await read("src/site-studio/refresh/StudioRefreshShell.jsx");
  const supportSql = await read("supabase/production-baseline/015_customer_support.sql");
  const ownerSql = await read("supabase/production-baseline/017_platform_owner_aal2_operations.sql");
  const runbook = await read("docs/PRODUCTION-INSTALLATION-AND-OWNER-BOOTSTRAP-RUNBOOK-2026-12-01.md");

  assert.match(supportSql, /enabled boolean not null default false/);
  assert.match(ownerSql, /perform private\.require_site_customer_support_enabled\(\)/);
  assert.match(app, /VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true"/);
  assert.match(app, /if \(!CUSTOMER_SUPPORT_ENABLED\) \{/);
  assert.match(app, /if \(CUSTOMER_SUPPORT_ENABLED\) \{/);
  assert.match(app, /CUSTOMER_SUPPORT_ENABLED \? <button[^\n]*Support inbox/);
  assert.match(app, /CUSTOMER_SUPPORT_ENABLED \? <button[^\n]*Open support inbox/);
  assert.match(app, /\) : CUSTOMER_SUPPORT_ENABLED \?\s*\(\s*<section className="bhavishya-reports bhavishya-support-inbox"/);
  assert.match(app, /CUSTOMER_SUPPORT_ENABLED \? <button[^\n]*Customer Help &amp; Feedback/);
  assert.match(app, /\{CUSTOMER_SUPPORT_ENABLED \?\s*<section className="bhavishya-platform-feedback"/);
  assert.match(workspace, /if \(!CUSTOMER_SUPPORT_ENABLED\) \{/);
  assert.match(workspace, /if \(!CUSTOMER_SUPPORT_ENABLED \|\| busy\) return/);
  assert.match(workspace, /screen === "help"\) return CUSTOMER_SUPPORT_ENABLED/);
  assert.match(shell, /NAV_ITEMS\.filter\(\(\{id\}\) => id !== "help" \|\| CUSTOMER_SUPPORT_ENABLED\)/);
  assert.match(runbook, /support operations.*disabled/i);
  assert.match(runbook, /VITE_SITE_CUSTOMER_SUPPORT_ENABLED/);
});
