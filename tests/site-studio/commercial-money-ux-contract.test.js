import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {checkoutCustomerMessage,reservationAction} from "../../src/site-studio/commercial/commercial-test-client.js";
const read=p=>readFileSync(new URL("../../src/site-studio/"+p,import.meta.url),"utf8");
test("shared publishing selection creates no default quote and uses a single selection surface",()=>{
 const checkout=read("commercial/CommercialCheckout.jsx");
 assert.match(checkout,/useState\(sharedPlanSelection\?null:"90"\)/);
 assert.match(checkout,/if\(term!==null&&!next.reservation&&next.enabled\)\{/);
 assert.match(checkout,/!sharedPlanSelection&&<label>Publishing period/);
 assert.match(checkout,/selectedPublishingTerm\(requestedSelection,state\)/);
 assert.match(checkout,/disabled=\{locked\|\|quoteExpired\|\|budgetExceeded/);
 assert.match(checkout,/onClearSelection\?\.\(\)/);
 assert.match(checkout,/confirmPayment\("Confirm Test Mode payment",money\(r.due_minor\)/);
 assert.match(checkout,/const order=await submitCheckout\(client,r\)/);
 assert.match(checkout,/const status=await reconcileCheckout\(client,order.orderRecordId\)/);
 assert.match(checkout,/verifyCheckout\(client,order,payment\)/);
});
test("customer UI highlights selected plan and keeps unavailable offers nonpayable",()=>{
 const card=read("commercial/CommercialPriceShowcase.jsx");
 assert.match(card,/aria-pressed=\{selected\}/);
 assert.match(card,/const released=checkoutUi&&paymentEnabled/);
 assert.match(card,/selectionReady=publish&&released/);
 assert.match(card,/canSelect=\{selectionReady&&!card.unavailable/);
 assert.match(card,/card.source==="proposal"\?"Reference price only\."/);
});
test("saved orders never turn into a new payment after expiry or shutdown",()=>{
 const id="site",draftId="draft",scope={projectId:id,draftId};
 const r={project_id:id,draft_id:draftId,status:"reserved",price_reason:"monthly",expires_at:"2026-12-10T00:00:00Z"};
 assert.equal(reservationAction({enabled:true,monthly_enabled:true,reservation:r},scope,Date.parse(r.expires_at)),"expired");
 assert.equal(reservationAction({enabled:false,reservation:{...r,status:"submitted",order_status:"created"}},scope),"recover");
 assert.equal(reservationAction({enabled:true,reservation:{...r,status:"submitted",order_status:"captured_pending_fulfillment"}},scope),"recover");
});
test("known errors are actionable and unknown raw provider or database details are hidden",()=>{
 assert.match(checkoutCustomerMessage({message:"commercial_account_already_bound_to_site"}),/My Sites/);
 assert.match(checkoutCustomerMessage({message:"commercial_existing_order_requires_resolution"}),/unfinished order/);
 assert.match(checkoutCustomerMessage({message:"commercial_quote_changed"}),/review the current amount/);
 assert.match(checkoutCustomerMessage({message:"monthly_checkout_unavailable"}),/not available/);
 assert.doesNotMatch(checkoutCustomerMessage({message:"private-db-debug-secret"}),/private-db-debug-secret/);
 assert.match(checkoutCustomerMessage(null),/do not create another payment/);
});
test("owner financial sections retain all pricing and campaign components",()=>{
 const ui=read("commercial/GrowthStudio.jsx");
 for(const component of ["OwnerDraftPrices","OwnerMonthlyPrices","OwnerFlexPrices","OwnerTemplateOffers","OwnerShortOffers"])assert.ok(ui.includes("<"+component+" client={client}/>"));
 for(const section of ["Pricing","Campaigns","Personal offers & access","Partner commissions","Activity"])assert.ok(ui.includes(section));
 assert.match(ui,/overview\?\.enabled!==true/);
 const history=read("commercial/CommercialBillingHistory.jsx");
 assert.match(history,/<details className="bmw-money-record-details">/);
 assert.match(history,/Check same payment order/);
 assert.match(history,/row.payment_status==="captured_pending_fulfillment"/);
});
test("financial styling retains responsive single-column layout, readable controls and reduced motion",()=>{
 const css=read("commercial/commercial-price-showcase.css");
 assert.match(css,/@media\(max-width:760px\)/);
 assert.match(css,/\.bmw-money-checkout \.bmw-money-primary\{min-height:50px/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.match(css,/focus-visible/);
});
