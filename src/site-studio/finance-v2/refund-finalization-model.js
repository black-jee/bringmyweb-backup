import {refundId,rupeesToRefundMinor} from "./refund-ui-model.js";
const minor=v=>Number.isSafeInteger(v)&&v>=0&&v<=10000000;
const time=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export function validateFinalizationContext(c,id){
 if(!refundId(id)||c?.request_id!==id||!minor(c.approved_minor)||c.approved_minor<100||!minor(c.captured_minor)||!minor(c.cumulative_minor)||c.cumulative_minor<c.approved_minor||c.cumulative_minor>c.captured_minor||c.full_refund!==(c.cumulative_minor===c.captured_minor)||typeof c.referred!=="boolean"||typeof c.has_settlement!=="boolean")throw Error("refund_finalization_context_invalid");
 if(c.has_settlement?(!time(c.starts_at)||!time(c.expires_at)||!time(c.retained_end_limit)||Date.parse(c.starts_at)>=Date.parse(c.expires_at)||Date.parse(c.retained_end_limit)<Date.parse(c.starts_at)||Date.parse(c.retained_end_limit)>Date.parse(c.expires_at)):[c.starts_at,c.expires_at,c.retained_end_limit].some(v=>v!==null))throw Error("refund_finalization_context_invalid");
 return c;
}
export function refundFinalizationInput(c,f){
 try{validateFinalizationContext(c,c.request_id);}catch{return null;}
 const reason=typeof f.reason==="string"?f.reason.trim():"",reference=typeof f.reference==="string"?f.reference.trim():"";
 if(f.confirmed!==true||reason.length<8||reason.length>1000)return null;
 const tax=c.referred?rupeesToRefundMinor(f.tax):0,gateway=c.referred?rupeesToRefundMinor(f.gateway):0;
 if(tax===null||gateway===null||tax+gateway>c.captured_minor||c.referred&&(reference.length<5||reference.length>180))return null;
 let end=null;
 if(c.has_settlement&&!c.full_refund){
 if(typeof f.end!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(f.end)||!time(f.end)||Date.parse(f.end)<Date.parse(c.starts_at)||Date.parse(f.end)>Date.parse(c.retained_end_limit))return null;
 end=new Date(f.end).toISOString();
 }
 return {request_id:c.request_id,retained_end:end,retained_tax:tax,retained_gateway:gateway,reference:c.referred?reference:"not-referred",reason};
}
