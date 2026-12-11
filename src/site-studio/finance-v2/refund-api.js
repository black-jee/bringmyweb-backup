import {validateRefundNotifications} from "./refund-notifications-model.js";
import {refundId,refundRequestInput,validateRefundTracking,validateRefundOwnerRows} from "./refund-ui-model.js";
export function createRefundApi(client,capability){
 if(!client||typeof client.rpc!=="function"||capability?.target!=="Testing001"||capability?.mode!=="test"||capability?.released!==true)return null;
 const rpc=async(name,args)=>{const r=await client.rpc(name,args);if(r.error)throw r.error;return r.data;};
 return Object.freeze({released:true,
  async notifications(){return validateRefundNotifications(await rpc("finance_v2_my_refund_notifications",{p_limit:30}));},
  async list(order){if(!refundId(order))throw Error("refund_order_invalid");return validateRefundTracking(await rpc("finance_v2_list_refund_requests",{p_order:order}));},
  async request({order_id,request_key,reason,details}){const input=refundRequestInput(reason,details);if(!refundId(order_id)||!refundId(request_key)||!input)throw Error("refund_request_invalid");return rpc("finance_v2_submit_refund_request",{p_order:order_id,p_key:request_key,p_reason:input.reason,p_details:input.details});},
  async queue({limit,offset}){if(!Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(offset)||offset<0||offset>100000)throw Error("refund_queue_invalid");return validateRefundOwnerRows(await rpc("finance_v2_list_owner_refunds",{p_limit:limit,p_offset:offset}));},
  async decide({request_id,decision,amount_minor,reason}){if(!refundId(request_id)||!["approved","rejected"].includes(decision)||!Number.isSafeInteger(amount_minor)||amount_minor<0||amount_minor>10000000||(decision==="approved"?amount_minor<100:amount_minor!==0)||typeof reason!=="string"||reason.trim().length<8||reason.trim().length>1000)throw Error("refund_decision_invalid");return rpc("finance_v2_review_refund_request",{p_request:request_id,p_decision:decision,p_amount:amount_minor,p_reason:reason.trim()});}
 });
}
export async function loadRefundApi(client,{deployment,url,flag}){
 if(deployment!=="preview"||url!=="https://vctyqqzedytovfsayqae.supabase.co"||flag!=="true")return null;
 try{const r=await client.rpc("finance_v2_refund_capability");return r.error?null:createRefundApi(client,r.data);}catch{return null;}
}
