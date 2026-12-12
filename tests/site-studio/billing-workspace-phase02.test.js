import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const workspace=read("src/site-studio/SiteStudioWorkspace.jsx");
const start=workspace.indexOf('if (screen === "billing" && COMMERCIAL_PRICING_PREVIEW) return');
const end=workspace.indexOf('if (screen === "billing") return',start);
const route=workspace.slice(start,end);
test("billing layout is confined to the Finance V2 billing overview",()=>{
 assert.ok(start>=0&&end>start);
 assert.equal((workspace.match(/bmw-billing-layout bmw-billing-v2/g)||[]).length,1);
 assert.match(route,/bmw-billing-columns/);
 assert.ok(route.indexOf("<FinanceWebsiteAccess ")<route.indexOf("<FinanceHistory "));
 assert.doesNotMatch(workspace.slice(end),/bmw-billing-v2/);
});
test("billing keeps the existing financial action wiring",()=>{
 for(const name of ["FinanceWebsiteAccess","FinanceHistory","CustomerIdentityPanel","CommercialBillingHistory","LegacyHistoryArchive"])assert.equal(route.split("<"+name+" ").length,2);
 assert.match(route,/onManage=\{site=>void openSite\(site,"publish-plans"\)\}/);
 assert.match(route,/onReconcile=\{reconcileTestPaymentTransaction\}/);
 assert.match(route,/setSupportInitialKind\("refund"\);setScreen\("help"\)/);
 assert.match(route,/Test Mode only\. Test payments never activate Production access/);
});
test("billing visual CSS has an exclusive page namespace and a mobile layout",()=>{
 const css=read("src/site-studio/reconstruction/billing-workspace.css");
 assert.match(css,/\.bmw-billing-v2 \.bmw-billing-columns/);
 assert.match(css,/@media \(max-width: 900px\)/);
 assert.match(css,/grid-template-columns: minmax\(0, 1fr\)/);
 assert.doesNotMatch(css,/display:\s*none|visibility:\s*hidden/);
});
