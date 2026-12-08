// Pure validation only. No network access or financial state mutation.
const paymentId=/^pay_[A-Za-z0-9_-]{1,120}$/;
const orderId=/^order_[A-Za-z0-9_-]{1,120}$/;
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
export function assessAffiliatePaymentClearance({payment,expected,disputeClearance}={}){
 if(!record(payment)||!record(expected)||expected.mode!=="live"||
 !paymentId.test(expected.paymentId||"")||!orderId.test(expected.orderId||"")||
 !Number.isSafeInteger(expected.amountMinor)||expected.amountMinor<=0)
 return {clear:false,reason:"invalid_expected_payment"};
 if(payment.id!==expected.paymentId||payment.order_id!==expected.orderId||
 payment.amount!==expected.amountMinor||payment.currency!=="INR"||
 payment.status!=="captured"||payment.captured!==true)
 return {clear:false,reason:"payment_mismatch"};
 if(payment.amount_refunded!==0||payment.refund_status!==null)
 return {clear:false,reason:"refund_or_unknown_refund_state"};
 // A payment lookup alone cannot establish that no dispute exists.
 // No dispute ingestion adapter is wired; this function cannot authenticate
 // the supplied evidence. Only a trusted server adapter may supply it.
 if(!record(disputeClearance)||disputeClearance.paymentId!==expected.paymentId||
 disputeClearance.mode!=="live"||disputeClearance.complete!==true||
 disputeClearance.hasDispute!==false)
 return {clear:false,reason:"dispute_clearance_missing"};
 return {clear:true,reason:"candidate_clearance"};
}
