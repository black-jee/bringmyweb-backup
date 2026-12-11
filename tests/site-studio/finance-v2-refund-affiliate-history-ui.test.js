import test from "node:test";
import assert from "node:assert/strict";
import {validateRefundAffiliateHistory} from "../../src/site-studio/finance-v2/refund-affiliate-history-model.js";
const id="00000000-0000-4000-8000-000000000001",time="2026-12-01T00:00:00Z";
const row={order_id:id,capture_at:time,rate_bps:1500,original_minor:15000,corrected_minor:7500,refunded_minor:50000,status:"eligible_component"};
const data={mode:"test",payable:false,referrals:1,paid_referrals:1,standard_rate_min:1500,standard_rate_max:1500,personal_rate:null,rows:[row],has_more:false,earlier_requests:[]};
test("history accepts corrected amounts and rejected unknown or inflated values",()=>{
 assert.equal(validateRefundAffiliateHistory(data),data);
 for(const r of [{...row,corrected_minor:15001},{...row,corrected_minor:null},{...row,refunded_minor:-1},{...row,status:"unverified"}])assert.throws(()=>validateRefundAffiliateHistory({...data,rows:[r]}));
 assert.throws(()=>validateRefundAffiliateHistory({...data,rows:[row,row]}));
 assert.throws(()=>validateRefundAffiliateHistory({...data,payable:true}));
});
test("recorded full refund preserves earlier payout without a new eligible amount",()=>{
 const r={...row,corrected_minor:0,refunded_minor:100000,status:"simulation_recorded"};
 assert.equal(validateRefundAffiliateHistory({...data,rows:[r]}).rows[0].corrected_minor,0);
 const earlier={id,amount_minor:50000,requested_at:time,status:"recorded",reference:"SIM-TEST-12345678"};
 assert.equal(validateRefundAffiliateHistory({...data,earlier_requests:[earlier]}).earlier_requests.length,1);
 assert.throws(()=>validateRefundAffiliateHistory({...data,earlier_requests:[{...earlier,reference:null}]}));
});
