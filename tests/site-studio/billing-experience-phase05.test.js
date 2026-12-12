import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const w=read("src/site-studio/SiteStudioWorkspace.jsx"),a=read("src/site-studio/finance-v2/FinanceWebsiteAccess.jsx"),h=read("src/site-studio/finance-v2/FinanceHistory.jsx"),css=read("src/site-studio/reconstruction/billing-workspace.css");
const route=w.slice(w.indexOf('if (screen === "billing" && COMMERCIAL_PRICING_PREVIEW) return'),w.indexOf('if (screen === "billing") return'));
test("website list is not reported empty while loading or unconfirmed",()=>{
 for(const marker of ["billingView&&sites.length===0&&sitesLoading","billingView&&sites.length===0&&sitesUnconfirmed"]){assert.ok(a.indexOf(marker)>=0&&a.indexOf(marker)<a.indexOf("No websites yet"));}
 assert.match(route,/sitesLoading=\{loading\}/);
 assert.match(route,/onReloadSites=\{\(\)=>void loadSites\(\)\}/);
});
test("payment recovery shortcut has a keyboard focus target",()=>{
 assert.match(route,/target\.focus\(\{preventScroll:true\}\);target\.scrollIntoView/);
 assert.match(route,/id="billing-payment-activity" tabIndex=\{-1\}/);
});
test("existing support navigation and recovery remain available",()=>{
 assert.match(route,/CUSTOMER_SUPPORT_ENABLED&&<section[^>]*aria-label="Payment support"/);
 assert.match(route,/setSupportProjectId\(""\);setSupportInitialKind\("message"\);setScreen\("help"\)/);
 assert.match(route,/setSupportInitialKind\("refund"\);setScreen\("help"\)/);
 assert.match(route,/onReconcile=\{reconcileTestPaymentTransaction\}/);
});
test("loading and retry copy is billing-only and never signals payment success",()=>{
 assert.match(h,/compact&&historyLoading/);
 assert.match(h,/error\?"Retry payment history":"Refresh history"/);
 assert.match(h,/Refresh your history before relying on these records or paying again/);
 assert.match(a,/entry\?v.action:"Checking access…"/);
});
test("new refinement styles remain in the billing namespace",()=>{
 const tail=css.split("/* Phase 05")[1];
 assert.ok(tail);
 for(const line of tail.split("\n").filter(l=>l.includes("{")&&!l.trim().startsWith("@")))assert.ok(line.trim().startsWith(".bmw-billing-v2"),line);
 assert.doesNotMatch(tail,/display:\s*none|visibility:\s*hidden/);
});
