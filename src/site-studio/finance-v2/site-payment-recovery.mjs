// This recovery helper never creates or cancels an order or assumes that an unpaid
// provider observation is terminal. The authenticated edge verifies provider evidence.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isId=v=>typeof v==="string"&&UUID.test(v);
export async function checkSiteLegacyPayments(client,{projectId,draftId}){
 if(!isId(projectId)||!isId(draftId))throw Error("recovery_scope_invalid");
 const r=await client.rpc("finance_v2_site_recovery_targets",{p_draft:draftId});
 if(r.error||r.data?.project_id!==projectId||!Array.isArray(r.data.targets)||r.data.targets.length>5)throw Error("recovery_targets_unavailable");
 const seen=new Set();
 // Validate the entire response before any invocation.
 for(const target of r.data.targets){
  if(!isId(target?.order_id)||target.project_id!==projectId||seen.has(target.order_id))throw Error("recovery_target_invalid");
  seen.add(target.order_id);
 }
 if(!seen.size)return {kind:"no_targets",checked:0};
 let checked=0,verified=0,unpaid=0,pending=0;
 for(const target of r.data.targets){
  let response;
  try{response=await client.functions.invoke("reconcile-site-test-payment-order",{body:{orderId:target.order_id}});}
  catch{return {kind:"unconfirmed",checked,verified,unpaid,pending};}
  const data=response?.data;
  if(response?.error||data?.ok!==true||data.reconciled!==true)return {kind:"unconfirmed",checked,verified,unpaid,pending};
  if(data.payment==="verified"&&data.published===true)verified++;
  else if(data.payment==="not_paid")unpaid++;
  else if(data.payment==="captured_publication_pending"&&data.evidenceRecorded===true)pending++;
  else if(data.payment==="awaiting_verified_webhook")pending++;
  else return {kind:"unconfirmed",checked,verified,unpaid,pending};
  checked++;
  // A confirmed or pending capture changes the financial state. Refresh before checking another order.
  if(verified>0||pending>0)break;
 }
 return {kind:"checked",checked,verified,unpaid,pending};
}
