import test from "node:test";
import assert from "node:assert/strict";
import {REFUND_POLICY_VERSION,REFUND_POLICY_COPY,validateCheckoutRefundPolicy} from "../../src/site-studio/finance-v2/refund-checkout-policy.js";
const v1={target:"Testing001",version:"refund-v1-72h",required:false};
test("closed policy remains compatible with prior Preview",()=>assert.deepEqual(validateCheckoutRefundPolicy(v1),v1));
test("active policy must be the owner-exception version",()=>{
 assert.throws(()=>validateCheckoutRefundPolicy({...v1,required:true}));
 const v2={...v1,version:REFUND_POLICY_VERSION,required:true};assert.deepEqual(validateCheckoutRefundPolicy(v2),v2);
 assert.throws(()=>validateCheckoutRefundPolicy({...v2,target:"Production"}));
 assert.match(REFUND_POLICY_COPY,/After 72 hours, you can still request a refund/);
});
