const KEY="bmw:affiliate-referral:v1";
const TTL=30*24*60*60*1000;
const validCode=code=>typeof code==="string"&&/^[A-Z0-9]{12,32}$/.test(code);
export function readAffiliateReferral(storage,now=Date.now()){
 try{const value=JSON.parse(storage.getItem(KEY)||"null");if(value&&validCode(value.code)&&Number.isFinite(value.at)&&value.at<=now&&now-value.at<TTL)return value.code;storage.removeItem(KEY);}catch{}
 return null;
}
export function captureAffiliateReferral({search="",storage,enabled=false,now=Date.now()}={}){
 if(!enabled)return null;
 const existing=readAffiliateReferral(storage,now);if(existing)return existing;
 const codes=new URLSearchParams(search).getAll("ref");
 if(codes.length!==1||!validCode(codes[0]))return null;
 try{storage.setItem(KEY,JSON.stringify({code:codes[0],at:now}));return codes[0];}catch{return null;}
}
export function clearAffiliateReferral(storage){try{storage.removeItem(KEY);}catch{}}
export function createAffiliateClient({supabase,enabled=false,withdrawalsEnabled=false}={}){
 async function call(name,args={}){
  if(!enabled)throw Error("affiliate_disabled");
  const {data,error}=await supabase.rpc(name,args);
  if(error)throw Error("affiliate_request_failed");
  return data;
 }
 return {
  async commissionHistory(before=null){const rows=await call('bmw_affiliate_my_commissions',{p_limit:50,p_before:before?.captured_at??null,p_before_id:before?.commission_id??null});if(!Array.isArray(rows))throw Error('invalid_commission_history');return rows;},
  async payoutHistory(before=null){if(!withdrawalsEnabled)throw Error("withdrawals_disabled");const rows=await call("bmw_affiliate_customer_payout_history",{p_limit:25,p_before:before?.requested_at??null,p_before_id:before?.payout_id??null});if(!Array.isArray(rows))throw Error("invalid_payout_history");return rows;},
  async manualDestinationStatus(){if(!withdrawalsEnabled)throw Error("withdrawals_disabled");const result=await call("bmw_affiliate_manual_destination_status");if(result!==null&&!["pending","approved","rejected"].includes(result))throw Error("invalid_manual_destination_status");return result;},
  async submitManualDestination(vpa,consent){if(!withdrawalsEnabled||consent!==true)throw Error("withdrawals_disabled");const result=await call("bmw_affiliate_submit_manual_destination",{p_vpa:vpa,p_consent:true});if(typeof result!=="string"||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(result))throw Error("invalid_manual_destination_receipt");return result;},
  async register(){return call("bmw_affiliate_register");},
  async withdrawalStatus(){if(!withdrawalsEnabled)throw Error("withdrawals_disabled");const rows=await call("bmw_affiliate_withdrawal_status");if(!Array.isArray(rows)||rows.length>1)throw Error("invalid_withdrawal_status");return rows[0]??null;},
  async requestWithdrawal(){if(!withdrawalsEnabled)throw Error("withdrawals_disabled");const result=await call("bmw_affiliate_request_withdrawal");if(typeof result!=="string"||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(result))throw Error("invalid_withdrawal_receipt");return result;},
  async attribute(code){if(!validCode(code))throw Error("affiliate_invalid_code");return call("bmw_affiliate_attribute",{p_code:code});},
  async dashboard(){const rows=await call("bmw_affiliate_dashboard");if(!Array.isArray(rows)||rows.length>1)throw Error("affiliate_invalid_summary");return rows[0]??null;}
 };
}
