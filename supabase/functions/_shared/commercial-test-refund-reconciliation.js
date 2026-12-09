// Test-only provider read adapter. Never issues a refund or trusts browser amounts.
const refundId=/^rfnd_[A-Za-z0-9_-]{1,120}$/;
const paymentId=/^pay_[A-Za-z0-9_-]{1,120}$/;
const orderId=/^order_[A-Za-z0-9_-]{1,120}$/;
const localOrderId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validAmount=n=>Number.isSafeInteger(n)&&n>=1&&n<=10000000;
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
export async function reconcileCommercialTestRefund({refund,providerGet,recordRefund,now=Date.now()}){
 if(typeof refund!=="string"||!refundId.test(refund))throw Error("invalid_refund_id");
 const r=await providerGet("refunds/"+refund);
 if(!r?.ok||!record(r.body))throw Error("refund_lookup_unavailable");
 const f=r.body;
 if(f.id!==refund||f.entity!=="refund"||typeof f.payment_id!=="string"||!paymentId.test(f.payment_id)||f.currency!=="INR"||!validAmount(f.amount)||!Number.isSafeInteger(f.created_at)||f.created_at<=0||f.created_at*1000>now)throw Error("refund_evidence_invalid");
 if(f.status==="pending"||f.status==="failed")return {recorded:false,status:f.status};
 if(f.status!=="processed")throw Error("refund_status_unknown");
 const p=await providerGet("payments/"+f.payment_id);
 if(!p?.ok||!record(p.body))throw Error("refund_payment_lookup_unavailable");
 const v=p.body;
 if(v.entity!=="payment"||v.id!==f.payment_id||typeof v.order_id!=="string"||!orderId.test(v.order_id)||v.currency!=="INR"||!validAmount(v.amount)||v.amount<f.amount||v.captured!==true||!["captured","refunded"].includes(v.status)||!Number.isSafeInteger(v.amount_refunded)||v.amount_refunded<f.amount||v.amount_refunded>v.amount||!Number.isSafeInteger(v.created_at)||v.created_at<=0||v.created_at>f.created_at)throw Error("refund_payment_mismatch");
 const result=await recordRefund({p_refund:f.id,p_payment:f.payment_id,p_provider_order:v.order_id,p_amount:f.amount,p_capture_amount:v.amount,p_currency:f.currency,p_created_at:new Date(f.created_at*1000).toISOString()});
 if(!record(result)||result.recorded!==true||typeof result.duplicate!=="boolean"||typeof result.order_id!=="string"||!localOrderId.test(result.order_id))throw Error("refund_evidence_unconfirmed");
 return {recorded:true,duplicate:result.duplicate,order_id:result.order_id,status:"processed"};
}
