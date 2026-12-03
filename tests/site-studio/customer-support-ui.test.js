import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);
const navigation = await readFile(
  new URL("../../src/site-studio/refresh/StudioRefreshShell.jsx", import.meta.url),
  "utf8",
);
const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_customer_support_proposal.sql", import.meta.url),
  "utf8",
);

test("customer Help and Feedback stays hidden until the explicit release feature flag is enabled", () => {
  assert.match(workspace, /VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true"/);
  assert.match(workspace, /screen === "help"\) return CUSTOMER_SUPPORT_ENABLED/);
  assert.match(workspace, /Help &amp; Feedback is not activated/);
  const start = workspace.indexOf("function SiteCustomerSupportPage");
  const end = workspace.indexOf("function SiteStudioWorkspace", start);
  assert.ok(start >= 0 && end > start, "support page component exists");
  const component = workspace.slice(start, end);
  assert.doesNotMatch(component, /if \(!SITE_CUSTOMER_SUPPORT_ENABLED/);
  assert.match(component, /list_my_support_tickets/);
  assert.match(component, /create_my_support_ticket/);
  assert.match(component, /p_project_id: isReview \? null : \(projectId \|\| null\)/);
  assert.match(component, /Signed in as \{user\.email\}/);
  assert.match(component, /disabled=\{busy\}/);
  assert.match(component, /Please write at least 8 characters/);
  assert.match(component, /studio-support-message-hint/);
  assert.match(component, /Submit private review/);
  assert.match(component, /site_authentication_required/);
  assert.match(component, /site_account_inactive/);
  assert.match(component, /site_customer_support_disabled/);
  assert.doesNotMatch(component, /owner_user_id|service_role|submit_platform_problem_report/);
  assert.match(navigation, /id: "help", label: "Help & Feedback"/);
});

test("customer support SQL keeps tickets and internal notes private with separate customer and AAL2 admin APIs", () => {
  for (const table of [
    "site_customer_support_tickets",
    "site_customer_support_ticket_events",
    "site_customer_support_internal_notes",
    "site_customer_support_rate_limits",
  ]) {
    assert.match(proposal, new RegExp("alter table private\\." + table + " enable row level security"));
  }
  assert.ok(proposal.includes("revoke all on table private.site_customer_support_tickets,") && proposal.includes("private.site_customer_support_settings\n  from public, anon, authenticated, service_role"), "all support tables are covered by the grouped privilege revoke");
  assert.match(proposal, /auth\.uid\(\)/);
  assert.match(proposal, /private\.is_active_account_for_write\(\)/);
  assert.match(proposal, /where limits\.request_count < 5/);
  assert.match(proposal, /enabled boolean not null default false/);
  assert.match(proposal, /private\.require_site_customer_support_enabled\(\)/);
  assert.match(proposal, /private\.is_platform_owner_aal2\(\)/);
  assert.match(proposal, /private\.is_active_account\(\)/);
  assert.match(proposal, /create or replace function public\.create_my_support_ticket/);
  assert.match(proposal, /create or replace function public\.list_my_support_tickets/);
  assert.match(proposal, /create or replace function public\.list_site_customer_support_tickets/);
  assert.match(proposal, /create or replace function public\.add_site_customer_support_internal_note/);
  assert.match(proposal, /security invoker/);
  assert.doesNotMatch(proposal.slice(proposal.indexOf("create or replace function private.list_my_site_customer_support_tickets"), proposal.indexOf("create or replace function private.list_site_customer_support_tickets")), /internal_notes/);
});

test("signed-in customers can submit a private 1–5 star Bring My Web review through the support inbox", () => {
  const start = workspace.indexOf("function SiteCustomerSupportPage");
  const end = workspace.indexOf("function SiteStudioWorkspace", start);
  const component = workspace.slice(start, end);
  assert.match(component, /submissionKind === "review"/);
  assert.match(component, /aria-label={value \+ " out of 5 stars"}/);
  assert.match(component, /event.key === "ArrowRight"/);
  assert.match(component, /event.key === "ArrowLeft"/);
  assert.match(component, /nextRating - 1\]\?\.focus\(\)/);
  assert.match(component, /tabIndex={rating === value \? 0 : -1}/);
  assert.ok(component.includes("onClick={() => setRating(value)}"));
  assert.match(component, /Bring My Web review — \$\{rating\}\/5 stars/);
  assert.match(component, /p_category: isReview \? "general_feedback" : category/);
  assert.match(component, /Your review/);
  assert.match(component, /minimumLength = isReview \? 8 : 5/);
  assert.doesNotMatch(component, /submissions are not being accepted or stored yet/);
  assert.doesNotMatch(component, /disabled=\{!SITE_CUSTOMER_SUPPORT_ENABLED/);
});
