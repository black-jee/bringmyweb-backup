import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("subscription monitor is owner-only and shows all website entitlement states", () => {
  const dashboard = read("../../src/site-studio/BhavishyaDashboardApp.jsx");
  const panel = read("../../src/site-studio/WebsiteSubscriptionsPanel.jsx");
  assert.match(dashboard, /WebsiteSubscriptionsPanel/);
  assert.match(dashboard, /Subscriptions/);
  assert.match(panel, /admin_list_site_entitlement_monitor/);
  assert.match(panel, /admin_send_site_expiry_reminder/);
  assert.match(panel, /owner_email/);
  assert.match(panel, /expires_at/);
  assert.match(panel, /remainingLabel/);
  assert.match(panel, /needs_review/);
  assert.match(panel, /notification_count/);
  assert.match(panel, /last_notification_event/);
  assert.match(panel, /p_status: "all"/);
  assert.match(panel, /matchesFilter/);
});

test("customer reminders are in-app only with 6-hour, 3-hour and expiry events", () => {
  const workspace = read("../../src/site-studio/SiteStudioWorkspace.jsx");
  const sql = read("../../supabase/validation/site_studio_subscription_monitor_proposal.sql");
  assert.match(workspace, /VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED/);
  assert.match(workspace, /get_my_site_entitlement_notifications/);
  assert.match(workspace, /mark_my_site_entitlement_notification_read/);
  assert.match(workspace, /setInterval\(\(\) => \{ void refreshNotifications\(\); \}, 30000\)/);
  assert.doesNotMatch(workspace, /get_my_site_trial_reminders/);
  assert.match(sql, /trial_6h/);
  assert.match(sql, /trial_3h/);
  assert.match(sql, /trial_expired/);
  assert.match(sql, /paid_6h/);
  assert.match(sql, /paid_3h/);
  assert.match(sql, /paid_expired/);
  assert.match(sql, /No email, SMS, WhatsApp or external message is sent/);
  assert.match(sql, /admin_send_site_expiry_reminder/);
  assert.match(sql, /p_status = 'paid' and/);
  assert.match(sql, /notice\.entitlement_expires_at/);
  assert.match(sql, /billing\.billing_status = 'grace' and billing\.grace_ends_at is null/);
  assert.match(sql, /when billing\.billing_status = 'paused' then 'paused'/);
  assert.match(sql, /mark_my_site_entitlement_notification_read/);
});

test("existing trial timestamps are not rewritten by the monitor proposal", () => {
  const sql = read("../../supabase/validation/site_studio_subscription_monitor_proposal.sql");
  assert.match(sql, /never resets, extends,/i);
  assert.match(sql, /backfills or rewrites/i);
  assert.match(sql, /first_published_at \/ trial_ends_at/i);
  assert.doesNotMatch(sql, /update\s+public\.site_billing_accounts\s+set[\s\S]{0,500}trial_ends_at\s*=/i);
  assert.match(sql, /needs_review/);
  assert.match(sql, /site_entitlement_notification_auto_once/);
});
