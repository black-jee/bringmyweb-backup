const minor=n=>Number.isSafeInteger(n)&&n>=0;
const date=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export function validateRefundPaymentRow(r){
 if(!minor(r.refunded_minor)||!(r.captured_minor===null||minor(r.captured_minor)&&r.captured_minor===r.amount_minor)||typeof r.validity_review_required!=="boolean"||!["none","full","partial","review_required"].includes(r.refund_state))throw Error("refund_history_amount_invalid");
 const expected=r.refunded_minor===0?"none":r.captured_minor===null||r.refunded_minor>r.captured_minor?"review_required":r.refunded_minor===r.captured_minor?"full":"partial";
 if(r.refund_state!==expected||r.net_paid_minor!==(r.captured_minor===null||r.refunded_minor>r.captured_minor?null:r.captured_minor-r.refunded_minor))throw Error("refund_history_balance_invalid");
 if(r.status==="fulfilled"){
  if(r.validity_review_required){if(r.retained_end!==null)throw Error("refund_history_validity_invalid");}
  else if(!date(r.retained_end)||!date(r.starts_at)||!date(r.expires_at)||Date.parse(r.retained_end)<Date.parse(r.starts_at)||Date.parse(r.retained_end)>Date.parse(r.expires_at)||r.refund_state==="none"&&Date.parse(r.retained_end)!==Date.parse(r.expires_at)||r.refund_state==="full"&&Date.parse(r.retained_end)!==Date.parse(r.starts_at))throw Error("refund_history_validity_invalid");
 }else if(r.retained_end!==null||r.validity_review_required)throw Error("refund_history_unsettled_invalid");
 return r;
}
export function validateRefundPaymentHistory(data){
 if(data?.refund_history_version!==1||!Array.isArray(data.rows))throw Error("refund_history_missing");
 data.rows.forEach(validateRefundPaymentRow);return data;
}
