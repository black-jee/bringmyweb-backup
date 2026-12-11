import {sendReservedRefundEmailDraft,refundEmailText} from "./finance-v2-refund-email-draft.mjs";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const email=v=>typeof v==="string"&&v.length<=254&&/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(v);
const events=new Set(["requested","approved","rejected","processed"]);
const reply=(status,body)=>({status,body});
export async function runRefundEmailWorker({body,config,userClient,admin,fetchImpl=fetch}){
 if(config?.url!=="https://vctyqqzedytovfsayqae.supabase.co"||config.mode!=="test"||config.emailFlag!=="true"||!config.apiKey||!email(config.sender)||!email(config.testSink))return reply(503,{error:"refund_email_worker_closed"});
 if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).length!==1||body.action!=="send-next-refund-test-email")return reply(400,{error:"refund_email_worker_invalid"});
 try{
 const target=await userClient.rpc("finance_v2_owner_refund_email_target");
 if(target.error)return reply(403,{error:"refund_email_owner_required"});
 if(target.data===null)return reply(200,{status:"empty",sent:false});
 const t=target.data;
 if(!uuid.test(t?.request_id||"")||!events.has(t.event))return reply(503,{error:"refund_email_target_invalid"});
 const claim=await admin.rpc("finance_v2_claim_refund_email",{p_request:t.request_id,p_event:t.event});
 if(claim.error)return reply(503,{error:"refund_email_claim_unconfirmed"});
 if(claim.data?.claimed===false)return reply(200,{status:"already_claimed",sent:false});
 const r=claim.data;
 if(r?.claimed!==true||r.request_id!==t.request_id||r.event!==t.event||!uuid.test(r.attempt_id||"")||!refundEmailText(r))return reply(503,{error:"refund_email_claim_invalid"});
 const result=await sendReservedRefundEmailDraft({reservation:r,config,fetchImpl});
 const recorded=await admin.rpc("finance_v2_finish_refund_email",{p_attempt:r.attempt_id,p_outcome:result.outcome,p_message:result.messageId});
 if(recorded.error||recorded.data?.recorded!==true)return reply(202,{status:"review_required",sent:false});
 return reply(200,{status:result.outcome,sent:false,providerAccepted:result.outcome==="accepted"});
 }catch{return reply(503,{error:"refund_email_worker_unconfirmed"});}
}
