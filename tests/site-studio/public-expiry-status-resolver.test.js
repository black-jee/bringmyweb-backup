import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql", import.meta.url),
  "utf8",
);
const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);

test("public availability resolver returns only expired or unavailable", () => {
  const start = proposal.indexOf("create or replace function public.get_public_site_availability");
  assert.ok(start >= 0, "public-safe availability RPC exists");
  const nextFunction = proposal.indexOf("create or replace function", start + 1);
  const resolver = proposal.slice(start, nextFunction > start ? nextFunction : undefined);
  assert.match(resolver, /returns text[\s\S]*security definer[\s\S]*set search_path = ''/i);
  assert.match(resolver, /return 'expired'/i);
  assert.match(resolver, /site_billing_enforcement_settings[\s\S]*if not coalesce\(v_enabled, false\) then return 'unavailable'/i);
  assert.match(resolver, /return 'unavailable'/i);
  assert.match(resolver, /billing.first_published_at is not null/i);
  assert.match(resolver, /revoke all on function public.get_public_site_availability\(text\)[\s\S]*from public, service_role/i);
  assert.match(resolver, /grant execute on function public.get_public_site_availability\(text\)[\s\S]*to anon, authenticated/i);
  assert.doesNotMatch(resolver, /returns table|return query/i);
});

test("public page displays expired copy only after the server confirms it", () => {
  const start = workspace.indexOf("function SiteStudioPublicPage");
  const end = workspace.indexOf("class AdvancedEditorErrorBoundary", start);
  assert.ok(start >= 0 && end > start, "public route component exists");
  const component = workspace.slice(start, end);
  assert.match(component, /get_public_site_availability/);
  assert.match(component, /availability\.data === "expired"/);
  assert.match(component, /Publishing period ended/);
  assert.match(component, /Its saved content remains private to the website owner/);
  assert.match(component, /Are you the website owner\? Open your workspace/);
  assert.doesNotMatch(component, /billing_status|trial_ends_at|owner_user_id|site_drafts/);
  assert.match(component, /This website is currently unavailable/);
});
