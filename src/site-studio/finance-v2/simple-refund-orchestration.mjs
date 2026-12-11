// Candidate for Finance V2, Test Mode only. Existing server MFA, release and permit checks remain authoritative.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const minor=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000;
const pending=(status,requestId)=>({status,requestId});
const valid=(api,id)=>api?.released===true&&typeof id==='string'&&uuid.test(id);
export async function finishVerifiedFullRefund(api,id,expectedAmount){
 if(!valid(api,id)||!minor(expectedAmount)||expectedAmount<100||typeof api.finalizationContext!=='function'||typeof api.finalize!=='function')return pending('review_required',id);
 try{
  const c=await api.finalizationContext(id);
  // Never infer retained costs on referred sales or choose a retained interval for partial refunds.
  if(c?.request_id!==id||c.approved_minor!==expectedAmount||c.full_refund!==true||c.referred!==false||!minor(c.captured_minor)||c.captured_minor!==c.cumulative_minor||c.cumulative_minor<expectedAmount)return pending('review_required',id);
  const r=await api.finalize({request_id:id,retained_end:null,retained_tax:0,retained_gateway:0,reference:'not-referred',reason:'Verified full refund; automatic financial reconciliation.'});
  if(r?.request_id!==id||r.status!=='processed'||r.refunded_minor!==expectedAmount||typeof r.duplicate!=='boolean')return pending('review_required',id);
  return pending('processed',id);
 }catch{return pending('review_required',id);}
}
export async function verifyAndFinalizeRefund(api,id,expectedAmount){
 if(!valid(api,id)||!minor(expectedAmount)||expectedAmount<100||typeof api.execute!=='function')return pending('review_required',id);
 try{
  const r=await api.execute(id,'recover-refund');
  if(r?.requestId!==id||r.moneyConfirmed!==false||r.status!=='reconciling'||r.providerProcessed!==true)return pending('processing',id);
  return await finishVerifiedFullRefund(api,id,expectedAmount);
 }catch{return pending('review_required',id);}
}
export async function decideAndStartRefund(api,row,input){
 const id=row?.id;
 if(!valid(api,id)||row.status!=='under_review'||typeof api.decide!=='function'||!minor(row.remaining_minor)||!['approved','rejected'].includes(input?.decision)||!minor(input.amount_minor)||input.amount_minor>row.remaining_minor||typeof input.reason!=='string'||input.reason.trim().length<8||input.reason.trim().length>1000||(input.decision==='approved'?input.amount_minor<100:input.amount_minor!==0))throw Error('refund_decision_invalid');
 const r=await api.decide({request_id:id,...input});
 if(r?.request_id!==id||r.status!==input.decision||r.approved_minor!==input.amount_minor||r.money_moved!==false)throw Error('refund_decision_unconfirmed');
 if(input.decision==='rejected')return pending('rejected',id);
 if(typeof api.execute!=='function')return pending('approved',id);
 try{
  const s=await api.execute(id,'submit-refund');
  if(s?.requestId!==id||s.moneyConfirmed!==false||!['provider_observed','review_required','reconciling'].includes(s.status))return pending('review_required',id);
  // Only lookup; never perform a second POST.
  return await verifyAndFinalizeRefund(api,id,input.amount_minor);
 }catch{return pending('review_required',id);}
}
