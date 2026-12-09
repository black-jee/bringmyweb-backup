// Trusted internal Test Mode review orchestration. Never accepts browser financial facts.
import {reviewCommercialUpgradeProvider} from "./commercial-test-upgrade-clearance.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validId=v=>typeof v==="string"&&uuid.test(v);
const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const fail=()=>{throw Error("commercial_upgrade_review_unconfirmed");};
export function parseCommercialUpgradeReviewRequest(body){
 if(!record(body)||Object.keys(body).length!==1||!validId(body.reservationId))throw Error("commercial_upgrade_review_request_invalid");
 return body.reservationId;
}
// Hash only the financial fields used by the provider review; never include
// customer names, email, contact, card data, dispute documents or credentials.
const fields={
 payment:["entity","id","order_id","amount","currency","captured","status","amount_refunded","refund_status","created_at"],
 order:["entity","id","amount","amount_paid","amount_due","currency","status","attempts","created_at"],
 refund:["entity","id","payment_id","currency","amount","status"],
 dispute:["entity","id","payment_id","status","created_at"]
};
function normalized(body){
 if(!record(body))fail();
 if(body.entity==="collection"){
  if(!Array.isArray(body.items)||body.items.length>100)fail();
  return {entity:"collection",count:body.count,items:body.items.map(item=>{
   if(!record(item)||!Object.hasOwn(fields,item.entity))fail();
   return normalized(item);
  })};
 }
 if(!Object.hasOwn(fields,body.entity))fail();
 const result={};
 for(const k of fields[body.entity]){
  const v=body[k];
  if(v!==undefined&&v!==null&&!["string","number","boolean"].includes(typeof v))fail();
  result[k]=v??null;
 }
 return result;
}
async function sha256(value){
 const bytes=new TextEncoder().encode(value);
 const hash=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");
}
export async function runCommercialUpgradeReview({reservationId,prepareReview,providerGet,recordReview,now=Date.now,digest=sha256}){
 if(!validId(reservationId)||typeof prepareReview!=="function"||typeof providerGet!=="function"||typeof recordReview!=="function"||typeof now!=="function"||typeof digest!=="function")throw Error("commercial_upgrade_review_request_invalid");
 const job=await prepareReview(reservationId);
 const expires=typeof job?.expires_at==="string"?Date.parse(job.expires_at):NaN;
 if(!record(job)||!validId(job.job_id)||job.reservation_id!==reservationId||job.settlement_authorized!==false||!Array.isArray(job.expected_payments)||!Number.isFinite(expires)||expires<=now()||expires-now()>120000)fail();
 const trace=[];
 const tracedGet=async path=>{
  if(now()>=expires||trace.length>=500)fail();
  const response=await providerGet(path);
  if(now()>=expires||response?.ok!==true||response.status!==200)fail();
  const hash=await digest(JSON.stringify(normalized(response.body)));
  if(typeof hash!=="string"||!/^[0-9a-f]{64}$/.test(hash))fail();
  trace.push({path,status:200,digest:hash});
  return response;
 };
 const reviewed=await reviewCommercialUpgradeProvider({mode:"test",expectedPayments:job.expected_payments,providerGet:tracedGet,maxDisputePages:3,now});
 if(reviewed.review_complete!==true||reviewed.settlement_authorized!==false||reviewed.clearance_recorded!==false||reviewed.requires_atomic_database_revalidation!==true||now()>=expires)fail();
 const payload={p_job:job.job_id,p_verified_at:reviewed.verified_at,p_facts:reviewed.facts,p_trace:trace};
 const result=await recordReview(payload);
 if(!record(result)||result.recorded!==true||typeof result.duplicate!=="boolean"||result.job_id!==job.job_id||!validId(result.clearance_id)||result.settlement_authorized!==false)fail();
 return {recorded:true,duplicate:result.duplicate,job_id:job.job_id,clearance_id:result.clearance_id,settlement_authorized:false};
}
