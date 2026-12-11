import {submitFinanceV2RefundDraft} from "./finance-v2-refund-execution-draft.mjs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reply=(status,body)=>({status,body});
export async function runFinanceV2RefundSubmission({body,config,userClient,providerGet,fetchImpl=fetch}){
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.lane!=="true"||config.executionFlag!=="true"||!/^rzp_test_[A-Za-z0-9]+$/.test(config.keyId||"")||!config.keySecret)return reply(503,{error:"refund_execution_closed"});
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).sort().join(",")!=="action,requestId"||body.action!=="submit-refund"||!uuid.test(body.requestId||""))return reply(400,{error:"refund_execution_invalid"});
 try{
  const prepared=await userClient.rpc("finance_v2_prepare_refund_submission",{p_request:body.requestId});
  if(prepared.error||prepared.data?.request_id!==body.requestId)return reply(403,{error:"refund_execution_not_authorized"});
  const result=await submitFinanceV2RefundDraft({intent:prepared.data,config,providerGet,fetchImpl,claimSubmission:async id=>{
   const claim=await userClient.rpc("finance_v2_claim_refund_submission",{p_request:id});
   return claim.error?null:claim.data;
  }});
  // No refund or bank-credit assertion. Reconciliation must independently
  // discover the refund by the immutable receipt and verify payment evidence.
  return reply(202,{requestId:body.requestId,status:result.status,moneyConfirmed:false});
 }catch{return reply(503,{error:"refund_execution_unconfirmed",moneyConfirmed:false});}
}
