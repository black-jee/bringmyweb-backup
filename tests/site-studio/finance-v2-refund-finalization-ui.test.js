import test from "node:test";
import assert from "node:assert/strict";
import {validateFinalizationContext,refundFinalizationInput} from "../../src/site-studio/finance-v2/refund-finalization-model.js";
const id="00000000-0000-4000-8000-000000000001";
const c={request_id:id,approved_minor:10000,captured_minor:30000,cumulative_minor:10000,full_refund:false,has_settlement:true,starts_at:"2026-12-01T00:00:00Z",expires_at:"2026-12-31T00:00:00Z",retained_end_limit:"2026-12-21T00:00:00Z",referred:true};
const f={confirmed:true,end:"2026-12-21T00:00:00Z",tax:"0",gateway:"12.50",reference:"verified-cost",reason:"Verified adjustment"};
test("finalization needs exact context, confirmation and explicit retained costs",()=>{
 assert.deepEqual(validateFinalizationContext(c,id),c);
 assert.equal(refundFinalizationInput(c,f).retained_gateway,1250);
 for(const changes of [{confirmed:false},{end:"2026-12-22T00:00:00Z"},{end:"2026-12-21"},{tax:""},{gateway:"301"},{reference:""},{reason:"short"}])assert.equal(refundFinalizationInput(c,{...f,...changes}),null);
 assert.throws(()=>validateFinalizationContext({...c,full_refund:true},id));
});
test("full refund delegates interval removal to backend, no artificial retained validity",()=>{
 const full={...c,cumulative_minor:30000,full_refund:true};
 assert.equal(refundFinalizationInput(full,{...f,end:"not used"}).retained_end,null);
 assert.equal(refundFinalizationInput(full,{...f,gateway:""}),null);
});
