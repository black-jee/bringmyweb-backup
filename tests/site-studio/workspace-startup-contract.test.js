import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workspace = readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url), "utf8");

test("My Sites request has a bounded wait and aborts stalled database requests", () => {
  assert.match(workspace, /const controller = new AbortController\(\)/);
  assert.match(workspace, /setTimeout\(\(\) => controller\.abort\(\), 12000\)/);
  assert.match(workspace, /abortSignal\(controller\.signal\)/);
  assert.match(workspace, /clearTimeout\(requestTimeout\)/);
  assert.match(workspace, /Loading your websites took too long/);
});

test("My Sites exposes a retry action after a failed or timed-out request", () => {
  assert.match(workspace, /onClick=\{\(\)=>void loadSites\(\)\}/);
  assert.match(workspace, />Try again<\/button>/);
});

test("trial entitlement state is owned by the workspace that reads and updates it", () => {
  const reminderPanel = workspace.slice(workspace.indexOf("function SiteTrialReminderPanel"), workspace.indexOf("function ", workspace.indexOf("function SiteTrialReminderPanel") + 10));
  const workspaceComponent = workspace.slice(workspace.indexOf("function SiteStudioWorkspace"));
  assert.doesNotMatch(reminderPanel, /setTrialEntitlement/);
  assert.ok(workspaceComponent.includes('const [entitlementResult, setTrialEntitlement] = useState(null)'));
  assert.ok(workspaceComponent.includes('put({ status: "checking"'));
  assert.match(workspaceComponent, /entitlementResult\?\.projectId === activeDraft\?\.projectId && entitlementResult\?\.ownerId === user\.id/);
  assert.match(workspaceComponent, /setTrialEntitlement\(\{ \.\.\.state, projectId, ownerId \}\)/);
  assert.match(workspaceComponent, /if \(current\) put\(normalizeEntitlement/);
  assert.match(workspaceComponent, /return \(\) => \{ current = false; \}/);
});
