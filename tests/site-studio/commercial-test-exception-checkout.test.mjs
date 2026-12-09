import test from "node:test";
import assert from "node:assert/strict";
import {buildCommercialTestOrderPayload} from "../../supabase/functions/_shared/commercial-test-order-payload.js";
import {validateQuote,reservationAction} from "../../src/site-studio/commercial/commercial-test-client.js";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const order={order_id:id(1),quote_id:id(2),reservation_id:id(3),payment_mode:"test",currency:"INR",receipt:"test_fixture",plan_id:"commercial_test_90d",price_reason:"exceptional",duration_days:90,renewal_minor:69900,exception_discount_bps:9000,amount_minor:6990};
const r={id:id(3),quote_id:id(2),project_id:id(4),draft_id:id(5),price_reason:"exceptional",days:90,due_minor:6990,renewal_minor:69900,exception_discount_bps:9000,currency:"INR",expires_at:"2099-01-01T00:00:00Z",status:"reserved",review_only:true};
test("exceptional discounts preserve exact whole-paise price for all plans",()=>{
 for(const [regular,days] of [[69900,90],[89900,90],[199900,365],[249900,365],[69901,90]])for(const discount of [1,3333,9000]){const amt=Math.ceil(regular*(10000-discount)/10000);assert.equal(buildCommercialTestOrderPayload({...order,renewal_minor:regular,amount_minor:amt,exception_discount_bps:discount,duration_days:days,plan_id:days===90?"commercial_test_90d":"commercial_test_365d"}).amount,amt);assert.equal(validateQuote({...r,days,renewal_minor:regular,due_minor:amt,exception_discount_bps:discount},days).due_minor,amt);}
});
test("malformed, excessive or mixed discounts cannot produce a provider payload",()=>{
 for(const bad of [{amount_minor:1},{exception_discount_bps:9001},{exception_discount_bps:null},{price_reason:"personal"},{duration_days:6},{payment_mode:"live"},{flex_daily_minor:1500}])assert.throws(()=>buildCommercialTestOrderPayload({...order,...bad}));
});
test("exception release gates new checkout without blocking recovery",()=>{
 const scope={projectId:r.project_id,draftId:r.draft_id};
 assert.equal(reservationAction({enabled:true,exception_enabled:false,reservation:r},scope),"disabled");
 assert.equal(reservationAction({enabled:true,exception_enabled:true,reservation:r},scope),"checkout");
 assert.equal(reservationAction({enabled:true,exception_enabled:false,reservation:{...r,status:"submitted",order_status:"created"}},scope),"recover");
});
