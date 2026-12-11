export function validateAffiliateAttention(v){
 const keys=["applications","destinations","earlier_withdrawals","v2_legacy_withdrawals","v2_net_withdrawals"];
 if(!v||v.version!==1||v.mode!=="test"||Object.keys(v).length!==7||keys.some(k=>!Number.isSafeInteger(v[k])||v[k]<0))throw Error("affiliate_attention_invalid");
 const total=keys.reduce((n,k)=>n+v[k],0);
 if(!Number.isSafeInteger(total))throw Error("affiliate_attention_invalid");
 return {applications:v.applications,destinations:v.destinations,earlierWithdrawals:v.earlier_withdrawals,v2LegacyWithdrawals:v.v2_legacy_withdrawals,v2NetWithdrawals:v.v2_net_withdrawals,total};
}
