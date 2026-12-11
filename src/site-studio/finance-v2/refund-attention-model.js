export function validateRefundAttention(v){
 const keys=["awaiting_review","awaiting_completion","evidence_mismatch"];
 if(!v||v.version!==1||v.mode!=="test"||Object.keys(v).length!==5||keys.some(k=>!Number.isSafeInteger(v[k])||v[k]<0))throw Error("refund_attention_invalid");
 const total=keys.reduce((n,k)=>n+v[k],0);
 if(!Number.isSafeInteger(total))throw Error("refund_attention_invalid");
 return {awaitingReview:v.awaiting_review,awaitingCompletion:v.awaiting_completion,evidenceMismatch:v.evidence_mismatch,total};
}
