import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationPath = new URL("../../supabase/migrations/20261124091448_site_studio_billing_trial_foundation.sql", import.meta.url);
const listRpcPath = new URL("../../supabase/migrations/20261124091631_site_studio_billing_owner_list_rpc.sql", import.meta.url);
const workspacePath = new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url);
const shellPath = new URL("../../src/site-studio/refresh/StudioRefreshShell.jsx", import.meta.url);
const themePath = new URL("../../src/site-studio/refresh/studio-refresh-theme.css", import.meta.url);

test("billing foundation creates immutable per-site first-publication trials", async () => {
  const sql = await readFile(migrationPath, "utf8");
  assert.match(sql, /create table public\.site_billing_accounts/);
  assert.match(sql, /project_id uuid primary key references public\.site_projects/);
  assert.match(sql, /'legacy_review'/);
  assert.match(sql, /select pub\.project_id, pub\.owner_user_id, 'legacy_review', null, null/);
  assert.match(sql, /after insert on public\.site_publications/);
  assert.match(sql, /new\.published_at \+ interval '24 hours'/);
  assert.match(sql, /site_billing_trial_timestamps_immutable/);
  assert.match(sql, /security invoker/);
  assert.match(sql, /and b\.owner_user_id = \(select auth\.uid\(\)\)/);
  assert.doesNotMatch(sql, /create or replace function public\.get_published_site/);
});

test("billing status list RPC is owner-derived and read-only", async () => {
  const sql = await readFile(listRpcPath, "utf8");
  assert.match(sql, /create or replace function public\.get_my_site_billing_statuses\(\)/);
  assert.match(sql, /security invoker/);
  assert.match(sql, /where b\.owner_user_id = \(select auth\.uid\(\)\)/);
  assert.match(sql, /revoke all on function public\.get_my_site_billing_statuses\(\) from public, anon/);
  assert.match(sql, /grant execute on function public\.get_my_site_billing_statuses\(\) to authenticated/);
  assert.doesNotMatch(sql, /insert into public\.site_billing_accounts|update public\.site_billing_accounts|delete from public\.site_billing_accounts/);
});

test("Site Studio billing page is read-only and does not activate checkout", async () => {
  const [workspace, shell, theme] = await Promise.all([
    readFile(workspacePath, "utf8"),
    readFile(shellPath, "utf8"),
    readFile(themePath, "utf8")
  ]);
  assert.match(workspace, /supabase\.rpc\("get_my_site_billing_statuses"\)/);
  const billingStart = workspace.indexOf('if (screen === "billing") return <StudioRefreshShell');
  const billingEnd = workspace.indexOf('if (screen === "templates")', billingStart);
  assert.ok(billingStart >= 0 && billingEnd > billingStart, "read-only billing page boundary exists");
  const billingPage = workspace.slice(billingStart, billingEnd);
  assert.match(workspace, /if \(screen === "billing"\)/);
  assert.match(workspace, /Downloadable tax invoices are not available/);
  assert.match(workspace, /Preview checkout uses Razorpay Test Mode only/);
  assert.match(workspace, /The trial starts when the server confirms activation/);
  assert.match(workspace, /Trial has not started/);
  assert.match(workspace, /No trial date has been assumed/);
  assert.match(workspace, /"billing",\s*"test-payments",\s*\.\.\.\(AFFILIATE_ENABLED \? \["affiliate"\] : \[\]\)\]/);
  assert.match(shell, /\{ id: "billing", label: "Billing", Icon: CreditCard \}/);
  assert.match(theme, /\.studio-billing-page \.studio-billing-card/);
  assert.doesNotMatch(billingPage, /razorpay\.com|checkout\.open|create-subscription|create-site-publishing-order/);
});
