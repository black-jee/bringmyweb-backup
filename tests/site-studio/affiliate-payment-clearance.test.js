import test from "node:test";
import assert from "node:assert/strict";
import {assessAffiliatePaymentClearance} from "../../supabase/functions/_shared/affiliate-payment-clearance-core.js";
import {reconcileAffiliatePayment} from "../../supabase/functions/_shared/affiliate-payment-reconciliation.js";
const expected={mode:"live",paymentId:"pay_fixture",orderId:"order_fixture",amountMinor:30000};
const payment={id:expected.paymentId,order_id:expected.orderId,amount:30000,currency:"INR",status:"captured",captured:true,amount_refunded:0,refund_status:null};
const disputeClearance={paymentId:expected.paymentId,mode:"live",complete:true,hasDispute:false};
test("valid candidate requires complete dispute evidence",()=>{
 assert.equal(assessAffiliatePaymentClearance({payment,expected,disputeClearance}).clear,true);
 assert.equal(assessAffiliatePaymentClearance({payment,expected}).clear,false);
});
for(const [name,patch] of Object.entries({wrongPayment:{id:"pay_other"},wrongOrder:{order_id:"order_other"},wrongAmount:{amount:1},wrongCurrency:{currency:"USD"},uncaptured:{captured:false},partialRefund:{amount_refunded:1},unknownRefund:{amount_refunded:undefined},refundStatus:{refund_status:"partial"}})){
 test(name,()=>assert.equal(assessAffiliatePaymentClearance({payment:{...payment,...patch},expected,disputeClearance}).clear,false));
}
test("test mode and incomplete or disputed records fail closed",()=>{
 assert.equal(assessAffiliatePaymentClearance({payment,expected:{...expected,mode:"test"},disputeClearance}).clear,false);
 for(const patch of [{complete:false},{hasDispute:true},{paymentId:"pay_other"},{mode:"test"}])assert.equal(assessAffiliatePaymentClearance({payment,expected,disputeClearance:{...disputeClearance,...patch}}).clear,false);
});
const options={expected,keyId:"rzp_live_fixture",keySecret:"fixture-only",fetchImpl:async(url,init)=>{assert.equal(url,"https://api.razorpay.com/v1/payments/pay_fixture");assert.equal(init.method,"GET");return {ok:true,json:async()=>payment};}};
test("adapter requires dispute reader and uses read-only lookup",async()=>{
 assert.equal((await reconcileAffiliatePayment(options)).clear,false);
 assert.equal((await reconcileAffiliatePayment({...options,readDisputeClearance:async id=>{assert.equal(id,expected.paymentId);return disputeClearance;}})).clear,true);
});
test("transport errors, test keys and dispute reader failure fail closed",async()=>{
 for(const patch of [{keyId:"rzp_test_fixture"},{fetchImpl:async()=>{throw Error("network");}},{fetchImpl:async()=>({ok:false,json:async()=>({})})},{readDisputeClearance:async()=>{throw Error("dispute error");}}])assert.equal((await reconcileAffiliatePayment({...options,...patch})).clear,false);
});
