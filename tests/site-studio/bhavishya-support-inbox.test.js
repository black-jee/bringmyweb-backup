import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(
  new URL("../../src/site-studio/BhavishyaDashboardApp.jsx", import.meta.url),
  "utf8",
);
const styles = await readFile(
  new URL("../../src/site-studio/bhavishya-dashboard.css", import.meta.url),
  "utf8",
);
const proposal = await readFile(
  new URL("../../supabase/validation/site_studio_customer_support_proposal.sql", import.meta.url),
  "utf8",
);
const passwordOnlyMigration = await readFile(
  new URL("../../supabase/migrations/20261125192728_restore_password_only_owner_login.sql", import.meta.url),
  "utf8",
);

test("BHAVISHYA support inbox retains password login and requires support-specific session assurance", () => {
  assert.match(app, /VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true"/);
  assert.match(app, /if \(!CUSTOMER_SUPPORT_ENABLED\)/);
  assert.match(app, /CUSTOMER_SUPPORT_ENABLED \? <button/);
  assert.match(app, /list_site_customer_support_tickets/);
  assert.match(app, /get_site_customer_support_ticket/);
  assert.match(app, /list_site_customer_support_internal_notes/);
  assert.match(app, /add_site_customer_support_internal_note/);
  assert.match(app, /update_site_customer_support_ticket_status/);
  assert.match(app, /Customer Help &amp; Feedback/);
  assert.match(app, /OWNER ONLY/);
  assert.match(app, /Internal notes \(BHAVISHYA only\)/);
  assert.match(app, /setStatus\("owner"\)/);
  assert.match(app, /readOwnerSupportAccess\(supabase,verifiedOwnerId\)/);
  assert.match(app, /if \(supportAccessRef\.current!=="verified"\) return/);
  assert.match(proposal, /perform private\.require_site_customer_support_owner\(\)/);
  assert.match(proposal, /private\.is_platform_owner_aal2\(\)/);
  assert.match(proposal, /private\.is_active_account\(\)/);
});

test("BHAVISHYA support inbox layout remains responsive", () => {
  assert.match(styles, /\.bhavishya-support-layout\{display:grid/);
  assert.match(styles, /@media\(max-width:760px\)\{\.bhavishya-support-layout\{grid-template-columns:1fr\}/);
});


test("Help-page general feedback is surfaced in Reviews & Feedback without reclassifying site reviews", () => {
  assert.match(app, /PLATFORM FEEDBACK/);
  assert.match(app, /Help-page reviews &amp; messages/);
  assert.match(app, /ticket\.category === "general_feedback"/);
  assert.match(app, /void loadSupportTickets\("all"\)/);
  assert.match(app, /These are separate from reviews left on individual published websites/);
});

test("BHAVISHYA dashboard polls private feedback and review queues for activity notifications", () => {
  assert.match(app, /bhavishya-notification-button/);
  assert.match(app, /bhavishya-bell-icon/);
  assert.match(app, /bhavishya-notification-count/);
  assert.match(app, /notificationTotal > 0 \?/);
  assert.match(app, /Close notifications/);
  assert.match(styles, /bhavishya-notification-heading-actions/);
  assert.match(styles, /prefers-reduced-motion:reduce\)\{\.bhavishya-notification-panel\{animation:none/);
  assert.doesNotMatch(app, />Updates <span>/);
  assert.match(app, /list_site_customer_support_tickets/);
  assert.match(app, /list_site_customer_reviews/);
  assert.match(app, /window\.setInterval\(\(\) => \{ void refreshNotifications\(\); \}, 30000\)/);
  assert.match(app, /Outstanding customer tasks increased/);
  assert.match(app, /notificationItems/);
  assert.match(app, /LIVE WORKSPACE ACTIVITY/);
  assert.match(app, /New submissions are checked automatically every 30 seconds/);
  assert.match(app, /notificationRefresh/);
  assert.match(app, /bhavishya-notification-list/);
  assert.match(app, /const queues=supportAccessQueues\(OWNER_NOTIFICATION_QUEUES,supportAccessRef\.current\)/);
  assert.match(app, /readOwnerQueueCounts\(supabase, queues,request\.signal\)/);
  assert.match(app, /readLegacyOwnerQueueCounts\(supabase,queues,request\.signal\)/);
  assert.match(app, /support:supportAccess==="verified"\?rawNotificationCounts\.support:null/);
  assert.match(app, /if \(CUSTOMER_SUPPORT_ENABLED && supportAccessRef\.current==="verified"\) requests\.push\(supabase\.rpc\("list_site_customer_support_tickets"/);
  assert.match(app, /notificationCounts\.support\?\?"—"/);
  assert.match(app, /notificationCounts\.reports\?\?"—"/);
  assert.match(app, /Open Help feedback/);
  assert.match(app, /aria-label="Dashboard notifications"/);
  assert.match(styles, /\.bhavishya-notification-panel/);
  assert.match(styles, /\.bhavishya-platform-feedback/);
});


test("BHAVISHYA owner dashboard uses simple password login before showing private inboxes", () => {
  assert.match(app, /signInWithPassword/);
  assert.match(app, /profile\?\.platform_role !== "owner"/);
  assert.doesNotMatch(app, /getAuthenticatorAssuranceLevel|supabase\.auth\.mfa|mfa-required|Authenticator setup QR code/);
  assert.doesNotMatch(styles, /bhavishya-mfa-/);
  assert.match(passwordOnlyMigration, /select \(select private\.is_platform_owner\(\)\)/);
  assert.doesNotMatch(passwordOnlyMigration, /auth\.jwt\(\)|auth\.jwt\(\)->>/);
});

test("notification polling uses exact aggregate data and only reads recent details when open",()=>{
  assert.match(app,/if \(status !== "owner" \|\| !verifiedOwnerId \|\| !notificationOpen\)/);
  assert.match(app,/notificationCountsUnknown/);
  assert.match(app,/setDashboardView\("reports"\)/);
});

test("support mutations require confirmed results, refresh counts and distinguish note storage from read failure",()=>{
  const status=app.slice(app.indexOf("const updateSupportStatus = async"),app.indexOf("const addSupportInternalNote = async"));
  const note=app.slice(app.indexOf("const addSupportInternalNote = async"),app.indexOf("useEffect(() => {",app.indexOf("const addSupportInternalNote = async")));
  assert.match(status,/supportMutationLock\.current/);
  assert.match(status,/confirmed\?\.ticket_id!==ticketId/);
  assert.match(status,/confirmed\.status!==nextStatus/);
  assert.match(status,/setNotificationRefresh\(v=>v\+1\)/);
  assert.match(status,/nextStatus!=="in_progress"/);
  assert.match(note,/Number\.isSafeInteger\(data\)&&data>0/);
  assert.match(note,/setSupportNoteDraft\(""\);\s*try \{/);
  assert.match(note,/The note was saved, but the note list could not refresh/);
  assert.match(note,/Reopen the ticket and check its notes before retrying/);
});
