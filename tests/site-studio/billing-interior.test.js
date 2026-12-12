import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
test("billing interior retains mounted financial components and original route guards",()=>{
 const ws=read("src/site-studio/SiteStudioWorkspace.jsx"),pane=read("src/site-studio/finance-v2/BillingInterior.jsx");
 assert.match(ws,/bmw-billing-overview[^>]*hidden=\{Boolean\(view\)\}/);
 for(const id of ["billing-payment-activity","billing-profile-panel","billing-support-panel"])assert.ok(ws.includes('BillingPane id="'+id+'"'));
 assert.match(pane,/hidden=\{!active\}.*\{children\}/s);
 assert.match(ws,/onReconcile=\{reconcileTestPaymentTransaction\}/);
});
test("refund timeline represents recorded status without invented approval or bank credit",()=>{
 const r=read("src/site-studio/finance-v2/RefundPanels.jsx");
 assert.match(r,/Request recorded/);assert.match(r,/Current recorded status/);
 assert.match(r,/refundStatuses\[r.status\]/);assert.match(r,/provider may take additional time/);
});
test("visual evidence captures opened panels rather than only the overview",()=>{
 const r=read("tests/finance-v2-browser/run-publishing-pass.mjs");
 for(const name of ["payment-history","transaction-details","receipt","refund-form","refund-status","refunds","payment-recovery","billing-information","payment-support","earlier-records"])assert.ok(r.includes('capture("'+name+'")'));
});
