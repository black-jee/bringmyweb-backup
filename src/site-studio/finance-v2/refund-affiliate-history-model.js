const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const minor=v=>Number.isSafeInteger(v)&&v>=0;
const bps=v=>Number.isInteger(v)&&v>=0&&v<=5000;
const date=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export const refundEarningLabels=Object.freeze({review_required:"Financial or cost review required",simulation_recorded:"Test payout previously recorded",publishing_pending:"Publishing pending",no_remaining_commission:"No remaining commission",eligible_component:"Eligible commission component",holding_period:"15-day commission hold"});
export function validateRefundAffiliateHistory(d){
 if(d?.mode!=="test"||d.payable!==false||!minor(d.referrals)||!minor(d.paid_referrals)||typeof d.has_more!=="boolean"||
 (d.standard_rate_min!==null&&!bps(d.standard_rate_min))||(d.standard_rate_max!==null&&!bps(d.standard_rate_max))||(d.standard_rate_min===null)!==(d.standard_rate_max===null)||(d.standard_rate_min!==null&&d.standard_rate_min>d.standard_rate_max)||
 (d.personal_rate!==null&&(!bps(d.personal_rate?.rate_bps)||!date(d.personal_rate.expires_at)))||!Array.isArray(d.rows)||d.rows.length>100||!Array.isArray(d.earlier_requests)||d.earlier_requests.length>100)throw Error("refund_affiliate_history_invalid");
 const seen=new Set();
 for(const r of d.rows){
 if(!uuid(r?.order_id)||seen.has(r.order_id)||!date(r.capture_at)||!bps(r.rate_bps)||r.rate_bps===0||!Object.hasOwn(refundEarningLabels,r.status)||!minor(r.refunded_minor)||(r.original_minor!==null&&!minor(r.original_minor))||(r.corrected_minor!==null&&(!minor(r.corrected_minor)||r.original_minor===null||r.corrected_minor>r.original_minor))||(r.status==="eligible_component"&&!(r.corrected_minor>0))||(r.status==="no_remaining_commission"&&r.corrected_minor!==0))throw Error("refund_affiliate_earning_invalid");
 seen.add(r.order_id);
 }
 seen.clear();
 for(const r of d.earlier_requests){
 if(!uuid(r?.id)||seen.has(r.id)||!minor(r.amount_minor)||r.amount_minor<50000||!date(r.requested_at)||!["requested","approved","recorded","rejected"].includes(r.status)||(r.status==="recorded"?!/^SIM-[A-Z0-9-]{8,80}$/.test(r.reference||""):r.reference!==null))throw Error("refund_affiliate_earlier_request_invalid");
 seen.add(r.id);
 }
 return d;
}
