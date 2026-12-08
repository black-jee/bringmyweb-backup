// Read-only RazorpayX candidate. No creation, validation charges or transfer initiation.
import {razorpayKeyMatchesMode} from "./razorpay-provider-core.js";
const fund=/^fa_[A-Za-z0-9_-]{1,120}$/,validation=/^fav_[A-Za-z0-9_-]{1,120}$/,payout=/^pout_[A-Za-z0-9_-]{1,120}$/;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const safeTime=v=>Number.isSafeInteger(v)&&v>0&&v<=Math.floor(Date.now()/1000);
const digest=async data=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(data))))].map(n=>n.toString(16).padStart(2,"0")).join("");
async function get(path,{keyId,keySecret,fetchImpl=fetch}){
 if(!razorpayKeyMatchesMode("live",keyId)||typeof keySecret!=="string"||!keySecret)throw Error("live_credentials_required");
 if(!/^fund_accounts\/validations\/fav_[A-Za-z0-9_-]{1,120}$|^fund_accounts\/fa_[A-Za-z0-9_-]{1,120}$|^payouts\/pout_[A-Za-z0-9_-]{1,120}$/.test(path))throw Error("provider_path_invalid");
 const r=await fetchImpl("https://api.razorpay.com/v1/"+path,{method:"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000),headers:{Authorization:"Basic "+btoa(keyId+":"+keySecret)}});
 if(!r.ok)throw Error("provider_unavailable");return r.json();
}
export async function readVerifiedAffiliateDestination({expected,validationId,...opts}={}){
 // expected must come from a trusted identity-bound onboarding record,
 // never directly from the customer's browser or a claimed UPI address.
 if(!expected||!uuid.test(expected.affiliateId||"")||!fund.test(expected.fundAccountId||"")||!validation.test(validationId||"")||typeof expected.vpa!=="string"||typeof expected.verifiedLegalName!=="string"||!expected.verifiedLegalName.trim())return null;
 try{
 const [v,f]=await Promise.all([get("fund_accounts/validations/"+validationId,opts),get("fund_accounts/"+expected.fundAccountId,opts)]);
 const normalize=s=>typeof s==="string"?s.trim().replace(/\s+/g," ").toLowerCase():"";
 if(v?.id!==validationId||v.entity!=="fund_account.validation"||v.status!=="completed"||v.fund_account?.id!==expected.fundAccountId||v.results?.account_status!=="active"||normalize(v.results?.registered_name)!==normalize(expected.verifiedLegalName)||!safeTime(v.created_at)||f?.id!==expected.fundAccountId||f.entity!=="fund_account"||f.active!==true||f.account_type!=="vpa"||normalize(f.vpa?.address)!==normalize(expected.vpa))return null;
 const handle=expected.vpa.split("@");if(handle.length!==2||!handle[0]||!/^[A-Za-z0-9._-]{2,40}$/.test(handle[1]))return null;
 const data={affiliateId:expected.affiliateId,providerReference:f.id,maskedLabel:"***@"+handle[1],verifiedAt:new Date(v.created_at*1000).toISOString(),validationId};
 return {...data,digest:await digest(data)};
 }catch{return null;}
}
export async function readVerifiedAffiliateTransfer({expected,providerPayoutId,...opts}={}){
 // Payout reference must be our exact internal request UUID; provider ID
 // alone is never enough. The creation timestamp is a lower bound, not
 // a claim about the bank's exact transfer completion time.
 if(!expected||!uuid.test(expected.payoutId||"")||!uuid.test(expected.destinationId||"")||!fund.test(expected.fundAccountId||"")||!payout.test(providerPayoutId||"")||!Number.isSafeInteger(expected.amountMinor)||expected.amountMinor<50000||!Number.isFinite(Date.parse(expected.boundAt)))return null;
 try{
 const p=await get("payouts/"+providerPayoutId,opts);
 if(p?.id!==providerPayoutId||p.entity!=="payout"||p.reference_id!==expected.payoutId||p.fund_account_id!==expected.fundAccountId||p.amount!==expected.amountMinor||p.currency!=="INR"||p.mode!=="UPI"||p.status!=="processed"||typeof p.utr!=="string"||! /^[A-Za-z0-9_-]{8,128}$/.test(p.utr)||!safeTime(p.created_at)||p.created_at*1000<Date.parse(expected.boundAt))return null;
 // No fabricated transferred_at: the provider response does not establish
 // completion time. Require independently verified processed-event timestamp.
 const completedAt=Date.parse(expected.verifiedProcessedAt);
 if(!Number.isFinite(completedAt)||completedAt<p.created_at*1000||completedAt>Date.now())return null;
 const data={payoutId:expected.payoutId,destinationId:expected.destinationId,providerPayoutId,bankReference:p.utr,amountMinor:p.amount,currency:"INR",transferredAt:new Date(completedAt).toISOString()};
 return {...data,digest:await digest(data)};
 }catch{return null;}
}
