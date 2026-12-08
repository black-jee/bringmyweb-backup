import test from "node:test";
import assert from "node:assert/strict";
import {quoteTemplateUpgrade} from "../../supabase/proposals/template-billing/upgrade-quote.mjs";
const source={packageId:"tpl_biostudio_v1",paymentMode:"test",pricingRevision:1,planId:"publish_1_month",amountMinor:30000,durationDays:30,currency:"INR"};
const target={...source,pricingRevision:2,planId:"publish_3_months",amountMinor:70000,durationDays:90};
test("historical purchase price, not revised price, determines unused credit",()=>{
 assert.deepEqual(quoteTemplateUpgrade(source,target,15*86400),{sourcePricingRevision:1,targetPricingRevision:2,sourceAmountMinor:30000,targetAmountMinor:70000,targetDurationDays:90,unusedCreditMinor:15000,amountDueMinor:55000});
});
test("fractional paise credit is floored",()=>assert.equal(quoteTemplateUpgrade(source,target,1).unusedCreditMinor,0));
test("reject cross-template, cross-mode, same-plan, downgrade and invalid remaining time",()=>{
 for(const changed of [{packageId:"tpl_dimw_universal_business_v1"},{paymentMode:"live"},{planId:source.planId},{durationDays:10},{amountMinor:10000},{currency:"USD"},{pricingRevision:0}])assert.throws(()=>quoteTemplateUpgrade(source,{...target,...changed},86400));
 for(const seconds of [0,-1,30*86400+1,0.5])assert.throws(()=>quoteTemplateUpgrade(source,target,seconds));
});
