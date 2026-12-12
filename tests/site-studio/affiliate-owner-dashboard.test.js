import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("affiliate operator lives only in the private owner dashboard",()=>{
 const customer=read("src/site-studio/SiteStudioApp.jsx"),owner=read("src/site-studio/BhavishyaDashboardApp.jsx"),panel=read("src/site-studio/affiliate/AffiliateOperatorPanel.jsx");
 assert.doesNotMatch(customer,/AffiliateOperatorPanel|affiliate-operator/);
 assert.match(owner,/dashboardView === "affiliates" && AFFILIATE_OPERATOR_ENABLED/);
 assert.match(owner,/setVerifiedOwnerId\(user.id\)/);
 assert.match(owner,/enabled=\{status === "owner" && Boolean\(verifiedOwnerId\)\}/);
 assert.match(owner,/VITE_SITE_AFFILIATE_OPERATOR_ENABLED === "true"/);
 assert.match(panel,/currentLevel!=="aal2"/);
});

test("owner workspace links inventory, customer and billing cards to existing authorized service",()=>{
 const owner=read("src/site-studio/BhavishyaDashboardApp.jsx"),inventory=read("src/site-studio/WebsiteSubscriptionsPanel.jsx");
 for(const view of ["websites","customers","billing"])assert.ok(owner.includes('setDashboardView("'+view+'")'));
 assert.ok(owner.includes('initialFilter={dashboardView === "billing" ? "paid" : "all"}'));
 assert.ok(inventory.includes('admin_list_site_entitlement_monitor'));
 assert.ok(inventory.includes('!customerId || row.owner_user_id === customerId'));
 assert.ok(inventory.includes('loaded ? counts.total : "—"'));
});

test("remaining owner directory entries use real read-only sources",()=>{
 const owner=read("src/site-studio/BhavishyaDashboardApp.jsx"),modules=read("src/site-studio/BhavishyaExistingModules.jsx");
 for(const view of ["templates","health","security"])assert.ok(owner.includes('setDashboardView("'+view+'")'));
 assert.ok(modules.includes('listSiteStudioTemplates({includeNonActive:true})'));
 assert.ok(modules.includes('supabase.auth.mfa.listFactors()'));
 assert.ok(modules.includes('Provider health is not connected'));
 assert.doesNotMatch(modules,/\.enroll\(|\.updateUser\(|\.rpc\(/);
});

test("private owner route requires explicit Testing001 Preview flag and notifications respect feature gates",()=>{
 const entry=read("src/main.jsx"),owner=read("src/site-studio/BhavishyaDashboardApp.jsx");
 assert.match(entry,/VITE_SITE_OWNER_PREVIEW_ENABLED === "true"/);
 assert.match(entry,/VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT === "preview"/);
 assert.ok(entry.includes('https://vctyqqzedytovfsayqae.supabase.co'));
 assert.ok(entry.includes('isBhavishyaDashboardRoute && ownerPreviewEnabled'));
 assert.ok(owner.includes('if (CUSTOMER_SUPPORT_ENABLED && supportAccessRef.current==="verified") requests.push'));
 assert.match(owner,/supportAccessQueues\(OWNER_NOTIFICATION_QUEUES,supportAccessRef\.current\)/);
 assert.ok(owner.includes('onClick={() => openNotification(item)}'));
 assert.ok(owner.includes('["websites","customers","billing","templates","health","security"].map'));
});
