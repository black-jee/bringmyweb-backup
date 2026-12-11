// Read-only diagnostic. No provider order creation, capture, refund or DB writes.
import {assessTestOrderAttempts,TESTING001_URL} from "./test-reconciliation-transport.mjs";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER=/^order_[A-Za-z0-9_-]{1,120}$/;
const RECEIPT=/^[A-Za-z0-9_:-]{1,40}$/;
const STATES=["pending","requesting","provider_unknown","created","captured"];
const reply=(status,body)=>({status,body});
const validId=x=>typeof x==="string"&&UUID.test(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const targetValid=t=>t&&validId(t.order_id)&&validId(t.project_id)&&["legacy","finance_v2"].includes(t.generation)&&STATES.includes(t.status)&&(t.generation!=="legacy"||t.status!=="captured")&&typeof t.receipt==="string"&&RECEIPT.test(t.receipt)&&(t.generation!=="finance_v2"||t.receipt==="fv2_"+t.order_id.replaceAll("-","").toLowerCase())&&(t.provider_order_id===null||typeof t.provider_order_id==="string"&&ORDER.test(t.provider_order_id))&&integer(t.amount_minor)&&t.amount_minor>0&&t.currency==="INR"&&typeof t.created_at==="string"&&Number.isFinite(Date.parse(t.created_at));
async function classify(t,get){
 if(t.status==="pending"&&t.provider_order_id===null)return "unstarted_candidate";
 if(t.status==="pending"||(["created","captured"].includes(t.status)&&!t.provider_order_id))return "identity_review";
 let provider;
 try{
  if(t.provider_order_id)provider=await get("https://api.razorpay.com/v1/orders/"+t.provider_order_id);
  else{
   const params=new URLSearchParams({receipt:t.receipt,count:"100"});
   const found=await get("https://api.razorpay.com/v1/orders?"+params);
   if(!Array.isArray(found?.items)||found.count!==found.items.length||found.items.length>=100)return "identity_review";
   const matches=found.items.filter(o=>o?.receipt===t.receipt);
   if(matches.length===0)return "provider_reference_unconfirmed";
   if(matches.length!==1)return "identity_review";
   provider=matches[0];
  }
  if(!provider||typeof provider.id!=="string"||!ORDER.test(provider.id)||(t.provider_order_id&&provider.id!==t.provider_order_id)||provider.receipt!==t.receipt||provider.amount!==t.amount_minor||provider.currency!==t.currency||provider.partial_payment===true)return "identity_review";
  const attempts=await get("https://api.razorpay.com/v1/orders/"+provider.id+"/payments");
  const assessment=assessTestOrderAttempts({orderId:provider.id,amountPaise:provider.amount,currency:provider.currency,status:provider.status,amountPaid:provider.amount_paid,amountDue:provider.amount_due,attempts:provider.attempts},attempts);
  if(t.status==="captured"&&assessment.kind!=="capture")return "identity_review";
  if(assessment.kind==="not_paid")return "unpaid_observed";
  if(assessment.kind==="capture")return assessment.fulfillmentAllowed?"capture_observed":"capture_review";
  if(assessment.kind==="pending")return "payment_pending";
  return "identity_review";
 }catch{return "provider_unavailable";}
}
export async function diagnoseLegacyOrders({config,userClient,get,offset}){
 const base={target:"Testing001",readOnly:true};
 if(config?.url!==TESTING001_URL||config.mode!=="test"||config.lane!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return reply(503,{...base,error:"provider_unavailable"});
 if(!integer(offset)||offset>10000)return reply(400,{...base,error:"invalid_offset"});
 let page;
 try{
  const r=await userClient.rpc("finance_v2_owner_legacy_order_targets",{p_offset:offset});
  if(r.error)return reply(r.error.code==="42501"?403:503,{...base,error:"diagnostic_unavailable"});
  page=r.data;
 }catch{return reply(503,{...base,error:"diagnostic_unavailable"});}
 if(page?.target!=="Testing001"||page.offset!==offset||!integer(page.total)||!Array.isArray(page.records)||page.records.length>4||page.records.length!==Math.max(0,Math.min(4,page.total-offset))||!page.records.every(targetValid)||new Set(page.records.map(t=>t.generation+":"+t.order_id)).size!==page.records.length)return reply(503,{...base,error:"diagnostic_unavailable"});
 const rows=await Promise.all(page.records.map(async t=>({generation:t.generation,orderId:t.order_id,projectId:t.project_id,localStatus:t.status,amountMinor:t.amount_minor,createdAt:t.created_at,observation:await classify(t,get)})));
 return reply(200,{...base,total:page.total,offset,rows,hasMore:offset+rows.length<page.total});
}
