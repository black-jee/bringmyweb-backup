import {validateFinalizationContext} from "./refund-finalization-model.js";
import {validateRefundNotifications} from "./refund-notifications-model.js";
import {refundId,supportRefundRequestInput,validateRefundTracking,validateRefundOwnerRows} from "./refund-ui-model.js";
// A deadline applies to confirmed read-only RPCs, never to financial mutations.
// Do not infer an empty history, successful cancellation or failed payment from a timeout.
async function readRefundRpc(client,name,args,timeoutMs){
 const controller=new AbortController();let timer;
 try{
  const query=args===undefined?client.rpc(name):client.rpc(name,args);
  const pending=typeof query?.abortSignal==="function"?query.abortSignal(controller.signal):query;
  return await Promise.race([Promise.resolve(pending),new Promise((_,reject)=>{
   timer=setTimeout(()=>{reject(Error("refund_read_unavailable"));controller.abort();},timeoutMs);
  })]);
 }finally{clearTimeout(timer);}
}
export function createRefundApi(client,capability,{readTimeoutMs=12000}={}){
 if(!client||typeof client.rpc!=="function"||capability?.target!=="Testing001"||capability?.mode!=="test"||(capability?.released!==true&&!(capability?.released===false&&capability?.intake_ready===true)))return null;
 const executionReady=capability.released===true;
 const requireExecution=()=>{if(!executionReady)throw Error("refund_execution_closed");};
 const rpc=async(name,args)=>{const r=await client.rpc(name,args);if(r.error)throw r.error;return r.data;};
 const read=async(name,args)=>{const r=await readRefundRpc(client,name,args,readTimeoutMs);if(r.error)throw r.error;return r.data;};
 async function isolatedScope(){
  if(executionReady)return null;
  try{const s=await read("finance_v2_single_refund_status");return refundId(s?.request_id)&&s.amount_minor===24900&&["may_decide","may_submit","may_recover"].every(k=>typeof s[k]==="boolean")?s:null;}catch{return null;}
 }
 function forRequest(row,scope){
  if(executionReady)return null;
  if(!refundId(row?.id)||scope?.request_id!==row.id||scope?.amount_minor!==24900||row.captured_minor!==24900||(!scope.may_decide&&!scope.may_submit&&!scope.may_recover))return null;
  const id=row.id;const requireId=value=>{if(value!==id)throw Error("single_refund_scope_denied");};
  return Object.freeze({released:true,executionReady:true,isolated:true,mayDecide:scope.may_decide,maySubmit:scope.may_submit,mayRecover:scope.may_recover,
   async decide(i){requireId(i?.request_id);if(!scope.may_decide||!["approved","rejected"].includes(i.decision)||i.amount_minor!==(i.decision==="approved"?24900:0)||typeof i.reason!=="string"||i.reason.trim().length<8||i.reason.trim().length>1000)throw Error("single_refund_decision_invalid");return rpc("finance_v2_single_refund_decide",{p_request:id,p_decision:i.decision,p_amount:i.amount_minor,p_reason:i.reason.trim()});},
   async execute(requestId,action){requireId(requestId);if(!["submit-refund","recover-refund"].includes(action)||(action==="submit-refund"?!scope.may_submit:!(scope.may_recover||scope.may_submit)))throw Error("single_refund_execution_closed");const r=await client.functions.invoke("finance-v2-provider",{body:{action:"single-"+action,requestId:id}});if(r.error||r.data?.requestId!==id||r.data.moneyConfirmed!==false||!["provider_observed","review_required","reconciling"].includes(r.data.status))throw Error("refund_execution_unconfirmed");return r.data;},
   async finalizationContext(requestId){requireId(requestId);return validateFinalizationContext(await rpc("finance_v2_owner_refund_finalization_context",{p_request:id}),id);},
   async finalizeFull(requestId){requireId(requestId);return rpc("finance_v2_single_refund_finalize",{p_request:id});},
   async finalize(){throw Error("single_refund_exact_full_amount_required");}
  });
 }
 return Object.freeze({released:true,executionReady,isolatedScope,forRequest,
  async execute(requestId,action){
   requireExecution();
   if(!refundId(requestId)||!["submit-refund","recover-refund"].includes(action)||typeof client.functions?.invoke!=="function")throw Error("refund_execution_invalid");
   const r=await client.functions.invoke("finance-v2-provider",{body:{action,requestId}});
   if(r.error||r.data?.requestId!==requestId||r.data.moneyConfirmed!==false||!["provider_observed","review_required","reconciling"].includes(r.data.status))throw Error("refund_execution_unconfirmed");
   return r.data;
  },
  async finalizeFull(id){requireExecution();if(!refundId(id))throw Error("refund_request_invalid");return rpc("finance_v2_owner_finalize_full_refund",{p_request:id});},
  async finalizationContext(id){requireExecution();if(!refundId(id))throw Error("refund_request_invalid");return validateFinalizationContext(await rpc("finance_v2_owner_refund_finalization_context",{p_request:id}),id);},
  async finalize(i){
   requireExecution();
   if(!refundId(i?.request_id)||!Number.isSafeInteger(i.retained_tax)||i.retained_tax<0||!Number.isSafeInteger(i.retained_gateway)||i.retained_gateway<0||!(i.retained_end===null||typeof i.retained_end==="string"&&Number.isFinite(Date.parse(i.retained_end)))||typeof i.reference!=="string"||i.reference.length<5||i.reference.length>180||typeof i.reason!=="string"||i.reason.trim().length<8||i.reason.length>1000)throw Error("refund_finalization_invalid");
   return rpc("finance_v2_owner_finalize_refund",{p_request:i.request_id,p_retained_end:i.retained_end,p_retained_tax:i.retained_tax,p_retained_gateway:i.retained_gateway,p_reference:i.reference,p_reason:i.reason.trim()});
  },
  async notifications(){return validateRefundNotifications(await read("finance_v2_my_refund_notifications",{p_limit:30}));},
  async list(order){if(!refundId(order))throw Error("refund_order_invalid");return validateRefundTracking(await read("finance_v2_list_refund_requests",{p_order:order}));},
  async request({order_id,request_key,reason,details,mobile}){const input=supportRefundRequestInput(reason,details,mobile);if(!refundId(order_id)||!refundId(request_key)||!input)throw Error("refund_request_invalid");return rpc("finance_v2_submit_support_refund_request",{p_order:order_id,p_key:request_key,p_reason:input.reason,p_details:input.details,p_mobile:input.mobile});},
  async queue({limit,offset}){if(!Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(offset)||offset<0||offset>100000)throw Error("refund_queue_invalid");return validateRefundOwnerRows(await read("finance_v2_list_owner_refunds",{p_limit:limit,p_offset:offset}));},
  async decide({request_id,decision,amount_minor,reason}){requireExecution();if(!refundId(request_id)||!["approved","rejected"].includes(decision)||!Number.isSafeInteger(amount_minor)||amount_minor<0||amount_minor>10000000||(decision==="approved"?amount_minor<100:amount_minor!==0)||typeof reason!=="string"||reason.trim().length<8||reason.trim().length>1000)throw Error("refund_decision_invalid");return rpc("finance_v2_review_refund_request",{p_request:request_id,p_decision:decision,p_amount:amount_minor,p_reason:reason.trim()});}
 });
}
export async function loadRefundApi(client,{deployment,url,flag},{readTimeoutMs=12000}={}){
 if(deployment!=="preview"||url!=="https://vctyqqzedytovfsayqae.supabase.co"||flag!=="true")return null;
 try{const r=await readRefundRpc(client,"finance_v2_refund_capability",undefined,readTimeoutMs);return r.error?null:createRefundApi(client,r.data,{readTimeoutMs});}catch{return null;}
}
