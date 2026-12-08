import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const workspace=read("src/site-studio/SiteStudioWorkspace.jsx");
const start=workspace.indexOf('if (screen === "publish-plans" && activeDraft) return');
const end=workspace.indexOf('if (screen === "test-payments" && activeDraft) return',start);
const page=workspace.slice(start,end);
test("recovery actions precede heading, trial and plan cards",()=>{
 assert.ok(start>=0&&end>start);
 const recovery=page.indexOf('className="bmw-checkout-recovery"');
 const offers=page.indexOf('className="bmw-billing-plans" aria-label="Paid publishing plans"');
 assert.ok(recovery>=0&&offers>recovery);
 for(const action of ["Continue existing ₹","Switch to {plan.label}","Cancel unstarted order","Reconcile paid order","Check existing order status","Check payment status","Check same upgrade order"]){const i=page.indexOf(action);assert.ok(i>recovery&&i<offers,action);}
 assert.match(page,/Boolean\(blockedPlanOrder\)/);
});
test("dismissed checkout reveals recovery after status checks, not new order creation",()=>{
 assert.match(workspace,/revealCheckoutRecovery\.current = true;\s*setCheckoutBusy\(false\)/);
 assert.match(workspace,/target\.focus\(\{preventScroll:true\}\)/);
 assert.match(workspace,/target\.scrollIntoView\(\{block:"start",behavior:"auto"\}\)/);
 assert.match(workspace,/if \(!revealCheckoutRecovery\.current \|\| checkoutBusy/);
});
test("editor help is optional and remains accessible",()=>{
 const guide=read("src/site-studio/editor/SimpleEditorGettingStarted.jsx");
 assert.match(guide,/<details className="ss-simple-getting-started"/);
 assert.match(guide,/<summary className="ss-simple-getting-started__heading"/);
 assert.doesNotMatch(guide,/<details[^>]+\bopen\b/);
 assert.match(guide,/You can use Undo/);
});
