// Separate read-only transport: preserves deployed publishing payment code.
import {razorpayKeyMatchesMode} from "./razorpay-provider-core.js";
export async function requestAffiliateProviderEvidence({path,method="GET",body,keyId,keySecret,mode="live",fetchImpl=fetch,timeoutMs=12000}={}){
 if(mode!=="live"||!razorpayKeyMatchesMode("live",keyId)||typeof keySecret!=="string"||!keySecret)throw Error("razorpay_live_credentials_required");
 if(method!=="GET"||body!==undefined||typeof path!=="string"||!(path==="disputes"|| /^disputes\?count=100&skip=(0|100|200|300|400)$/.test(path)|| /^payments\/pay_[A-Za-z0-9_-]{1,120}\/refunds\?count=100&skip=(0|100|200|300|400)$/.test(path)|| /^disputes\/disp_[A-Za-z0-9_-]{1,120}$/.test(path)|| /^payments\/pay_[A-Za-z0-9_-]{1,120}\/refunds\/rfnd_[A-Za-z0-9_-]{1,120}$/.test(path)||/^payments\/pay_[A-Za-z0-9_-]{1,120}\/refunds\?count=100$/.test(path)))throw Error("razorpay_api_path_not_allowed");
 const response=await fetchImpl("https://api.razorpay.com/v1/"+path,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(timeoutMs),headers:{Authorization:"Basic "+btoa(keyId+":"+keySecret)}});
 let responseBody=null;try{responseBody=await response.json();}catch{}
 return {ok:response.ok,status:response.status,body:responseBody};
}
