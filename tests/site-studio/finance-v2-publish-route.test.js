import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("Finance V2 Preview returns one Publish route before any legacy price UI",()=>{
 const s=read("SiteStudioWorkspace.jsx");
 const begin=s.indexOf('if (screen === "publish-plans" && activeDraft && COMMERCIAL_PRICING_PREVIEW) return');
 const end=s.indexOf('if (screen === "publish-plans" && activeDraft) return',begin);
 assert.ok(begin>=0&&end>begin);
 const route=s.slice(begin,end);
 assert.equal((route.match(/<FinancePublish /g)||[]).length,1);
 assert.doesNotMatch(route,/<CommercialPriceShowcase|<CommercialCheckout|PUBLISHING_PLANS\.map/);
 assert.match(route,/reviewPolicies=\{\(\)=>reviewPublishingPolicies\(activeDraft\)\}/);
 assert.match(route,/confirmPayment=\{requestPaymentConsent\}/);
 assert.match(s,/<FinanceTemplateStart key=\{user.id\+":"\+selectedTemplateId\}/);
});
test("Finance V2 template start and Publish use one database catalogue, not old prices",()=>{
 const start=read("finance-v2/FinanceTemplateStart.jsx"),publish=read("finance-v2/FinancePublish.jsx");
 assert.match(start,/rpc\("finance_v2_catalogue"/);
 assert.match(publish,/rpc\("finance_v2_publish_state"/);
 assert.match(publish,/rpc\("finance_v2_reserve_order"/);
 assert.match(publish,/p_expected_amount_minor:chosen.amount_minor/);
 assert.match(publish,/p_expected_draft_revision:state.draft_revision/);
 assert.match(publish,/await reviewPolicies\(\)/);
 assert.match(publish,/await confirmPayment\(/);
 assert.match(publish,/client.functions.invoke\("finance-v2-provider"/);
 assert.match(publish,/order\?<div className="fv2-card"><h2>Existing order/);
 assert.doesNotMatch(start+publish,/commercial_test_prepare_quote|PUBLISHING_PLANS|create-site-test-payment-order/);
});


test("Legacy payment verification retains the current plan catalogue without bypassing payment protection",()=>{
 const publish=read("finance-v2/FinancePublish.jsx");
 assert.match(publish,/\[null,"checkout_closed","legacy_order_review"\]\.includes\(s\.block\)/);
 assert.doesNotMatch(publish,/<h2>Check your earlier payment<\/h2>/);
 assert.match(publish,/\{state\.block==="legacy_order_review"&&<button[^>]*onClick=\{onAccountBilling\|\|onBilling\}>Check payment status<\/button>/);
 assert.match(publish,/disabled=\{locked\|\|!state\.payment_enabled\|\|!chosen\}/);
 assert.match(publish,/if\(!chosen\|\|!state\.payment_enabled\|\|order\)throw Error\("not payable"\)/);
});
