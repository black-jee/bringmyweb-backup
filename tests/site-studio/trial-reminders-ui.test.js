import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workspace = await readFile(
  new URL("../../src/site-studio/SiteStudioWorkspace.jsx", import.meta.url),
  "utf8",
);
const styles = await readFile(
  new URL("../../src/site-studio/site-studio-app.css", import.meta.url),
  "utf8",
);

test("in-app entitlement notifications stay disabled until the server proposal is approved", () => {
  assert.match(workspace, /VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED === "true"/);
  const componentStart = workspace.indexOf("function SiteTrialReminderPanel");
  const componentEnd = workspace.indexOf("function SiteStudioPublicPage", componentStart);
  assert.ok(componentStart >= 0 && componentEnd > componentStart, "notification panel exists");
  const component = workspace.slice(componentStart, componentEnd);
  assert.match(component, /if \(!SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED\) return null/);
  assert.match(component, /get_my_site_entitlement_notifications/);
  assert.match(component, /mark_my_site_entitlement_notification_read/);
  assert.match(component, /reminder\.entitlement_expires_at/);
  assert.match(component, /View plans/);
  assert.match(component, /Mark as read/);
  assert.match(component, /setInterval\(\(\) => \{ void refreshNotifications\(\); \}, 30000\)/);
  assert.doesNotMatch(component, /Date\.now\(/, "client clock must not decide expiry or reminder thresholds");
});

test("entitlement notifications are available in My Sites and publishing plans", () => {
  assert.match(workspace, /<SiteTrialReminderPanel onUpgrade=\{\(\) => setScreen\("billing"\)\}\s*\/>/);
  assert.match(workspace, /id="studio-billing-plan-options"/);
  assert.match(workspace, /scrollIntoView\(\{ behavior: "smooth", block: "start" \}\)/);
});

test("notification cards remain responsive and have visible actions", () => {
  assert.match(styles, /\.studio-trial-reminder\s*\{/);
  assert.match(styles, /\.studio-trial-reminder__actions/);
  assert.match(styles, /@media\s*\(max-width:\s*720px\)/);
});
