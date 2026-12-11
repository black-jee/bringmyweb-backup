export const RETENTION_CATEGORIES=Object.freeze([
 ["no_snapshot","No purchase-time billing snapshot"],
 ["preserve_review_evidence","Review or legal evidence — retain"],
 ["preserve_financial","Financial records — retain"],
 ["preserve_provider_evidence","Provider evidence — retain"],
 ["unstarted_cancelled_review_candidate","Cancelled before provider start — review only"],
 ["preserve_open_or_unclassified","Open or unclassified — retain"]
].map(Object.freeze));
export function validateBillingRetentionSummary(v){
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 if(!v||v.version!==1||v.mode!=="test"||typeof v.billing_required!=="boolean"||v.disposal_enabled!==false||!v.counts||!valid(v.counts.total_orders))throw Error("billing_retention_summary_invalid");
 const counts=Object.fromEntries(RETENTION_CATEGORIES.map(([key])=>[key,v.counts[key]]));
 if(Object.values(counts).some(n=>!valid(n))||Object.values(counts).reduce((n,x)=>n+x,0)!==v.counts.total_orders)throw Error("billing_retention_counts_invalid");
 return {billingRequired:v.billing_required,totalOrders:v.counts.total_orders,counts};
}
