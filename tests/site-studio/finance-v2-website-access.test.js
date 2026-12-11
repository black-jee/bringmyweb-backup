import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {publishingAccessLabel} from "../../src/site-studio/finance-v2/publishing-access-label.js";
const now=Date.parse("2026-12-11T09:00:00Z");
const label=(status,type,expiresAt,error=false)=>publishingAccessLabel({status,type,expiresAt,error},now);
test("billing shows only server-confirmed paid and trial access",()=>{
 assert.equal(label("active","paid","2026-12-21T09:00:00Z").title,"Paid access active");
 assert.equal(label("active","trial","2026-12-11T12:00:00Z").title,"Free trial active");
 assert.equal(label("active","complimentary","2026-12-12T09:00:00Z").title,"Complimentary access active");
 assert.equal(label("active","paid","2026-12-11T09:00:00Z").action,"Renew publishing");
 assert.equal(label("expired","paid","2026-12-01T09:00:00Z").title,"Publishing access ended");
 assert.equal(label("active","paid",null).title,"No confirmed active access");
 assert.equal(label("active","paid","2027-01-01T00:00:00Z",true).title,"Access unavailable");
});
test("new websites do not display a trial guarantee",()=>{
 assert.equal(label("unavailable",null,null).title,"No confirmed active access");
 assert.equal(label("eligible","trial",null).title,"Free trial available");
 assert.equal(label("eligible","complimentary",null).title,"Free publishing invitation");
 assert.equal(publishingAccessLabel(undefined,now).title,"Checking access");
});
test("preview billing uses exact website entitlement and preserves legacy history",()=>{
 const workspace=readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx",import.meta.url),"utf8");
 const start=workspace.indexOf('if (screen === "billing" && COMMERCIAL_PRICING_PREVIEW) return'),end=workspace.indexOf('if (screen === "billing") return',start);
 assert.ok(start>=0&&end>start);
 const route=workspace.slice(start,end);
 assert.match(route,/<FinanceWebsiteAccess key=\{user.id\}/);
 assert.match(route,/<FinanceHistory key=\{user.id\+":all"\}/);
 assert.match(route,/<LegacyHistoryArchive archive needsRecovery=\{financeRecoveryRequested\}/);
 assert.match(route,/onManage=\{site=>void openSite\(site,"publish-plans"\)\}/);
 assert.doesNotMatch(route,/PUBLISHING_PLANS|billingByProject|SiteTrialReminderPanel/);
 const view=readFileSync(new URL("../../src/site-studio/finance-v2/FinanceWebsiteAccess.jsx",import.meta.url),"utf8");
 assert.match(view,/get_my_site_publishing_entitlement",\{p_project_id:project\}/);
 assert.match(view,/normalizeEntitlement\(r.data,r.error\)/);
 assert.match(view,/Math.min\(4,pending.length\)/);
 assert.match(view,/previous.scope===ids/);
 assert.match(view,/live=false;controller.abort\(\)/);
});
