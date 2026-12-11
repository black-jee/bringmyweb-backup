import {assessTestOrderAttempts,TESTING001_URL} from "./test-reconciliation-transport.mjs";
import {sha256Hex} from "./razorpay-webhook-core.js";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER=/^order_[A-Za-z0-9_-]{1,120}$/;
const reply=(status,body)=>({status,body});
function validTarget(t,id){
 return t?.target==="Testing001"&&t.mode==="test"&&t.order_id===id&&UUID.test(t.account_id||"")&&UUID.test(t.project_id||"")&&t.currency==="INR"&&Number.isSafeInteger(t.amount_minor)&&t.amount_minor>=1000&&t.amount_minor<=10000000&&ORDER.test(t.provider_order_id||"")&&t.receipt==="fv2_"+id.replaceAll("-","").toLowerCase();
}
function snapshot(t,order,attempts){
 if(order?.id!==t.provider_order_id||order.receipt!==t.receipt||order.amount!==t.amount_minor||order.currency!=="INR"||order.partial_payment!==false||!["created","attempted"].includes(order.status)||order.amount_paid!==0||order.amount_due!==t.amount_minor)return null;
 const result=assessTestOrderAttempts({orderId:order.id,amountPaise:order.amount,currency:order.currency,status:order.status,amountPaid:order.amount_paid,amountDue:order.amount_due,attempts:order.attempts},attempts);
 if(!["not_paid","pending"].includes(result.kind)||!Array.isArray(attempts?.items)||attempts.items.length>=100||!attempts.items.every(p=>p.status==="failed"&&p.captured===false&&p.amount_refunded===0&&p.refund_status===null))return null;
 return JSON.stringify({order:order.id,receipt:order.receipt,amount:order.amount,currency:order.currency,status:order.status,attempts:order.attempts,failed:attempts.items.map(p=>p.id).sort()});
}
// All HTTP operations are GET via the bounded allowlisted transport.
// This candidate has no deployed route and its service RPC remains revoked.
export async function abandonVerifiedCheckout({body,config,userClient,admin,get}){
 const base={target:"Testing001",mode:"test"};
 const deny=(status,error)=>reply(status,{...base,error});
 if(config?.url!==TESTING001_URL||config.mode!=="test"||config.lane!=="true"||config.closureFlag!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return deny(503,"checkout_closure_closed");
 if(!body||Object.keys(body).sort().join(",")!=="action,orderRecordId"||body.action!=="abandon-verified-checkout"||!UUID.test(body.orderRecordId||""))return deny(400,"invalid_closure_request");
 const id=body.orderRecordId;
 try{
  const r=await userClient.rpc("finance_v2_owner_abandonment_target",{p_order:id});
  if(r.error)return deny(r.error.code==="42501"?403:409,"closure_review_required");
  const t=r.data;
  if(!validTarget(t,id))return deny(409,"closure_review_required");
  const url="https://api.razorpay.com/v1/orders/"+t.provider_order_id;
  const started=Date.now();
  const first=await get(url),firstAttempts=await get(url+"/payments");
  const a=snapshot(t,first,firstAttempts);
  if(a===null)return deny(409,"closure_review_required");
  const second=await get(url),secondAttempts=await get(url+"/payments");
  const b=snapshot(t,second,secondAttempts);
  if(b===null||a!==b||Date.now()-started>=20000)return deny(409,"closure_review_required");
  const observed=new Date(started).toISOString();
  const hash=await sha256Hex(new TextEncoder().encode(JSON.stringify({orderRecordId:id,project:t.project_id,account:t.account_id,observed,proof:b})));
  const saved=await admin.rpc("finance_v2_service_abandon_checkout",{p_order:id,p_actor:t.account_id,p_provider:t.provider_order_id,p_observed:observed,p_hash:hash});
  if(saved.error||saved.data?.order_id!==id||saved.data.project_id!==t.project_id||saved.data.abandoned!==true||saved.data.provider_cancelled!==false)return deny(409,"closure_not_confirmed");
  return reply(200,{...base,orderRecordId:id,abandoned:true,providerCancelled:false});
 }catch{return deny(503,"closure_not_confirmed");}
}
