import {requestAffiliateProviderEvidence} from "./affiliate-provider-transport.js";
const collection=v=>v?.entity==="collection"&&Array.isArray(v.items)&&Number.isSafeInteger(v.count)&&v.count===v.items.length;
const validPaymentId=id=>typeof id==="string"&&/^pay_[A-Za-z0-9_-]{1,120}$/.test(id);
export async function inspectAffiliateProviderEvidence({paymentId,keyId,keySecret,fetchImpl=fetch}={}){
 const unknown={complete:false,hasRefund:null,hasDispute:null};
 if(!validPaymentId(paymentId))return unknown;
 try{
  const read=path=>requestAffiliateProviderEvidence({path,keyId,keySecret,mode:"live",fetchImpl});
  const [refunds,disputes]=await Promise.all([read("payments/"+paymentId+"/refunds?count=100"),read("disputes")]);
  if(!refunds.ok||!disputes.ok||!collection(refunds.body)||!collection(disputes.body))return unknown;
  if(refunds.body.items.some(x=>x?.entity!=="refund"||x.payment_id!==paymentId||typeof x.id!=="string"||!x.id.startsWith("rfnd_")))return unknown;
  if(disputes.body.items.some(x=>x?.entity!=="dispute"||!validPaymentId(x.payment_id)||typeof x.id!=="string"||!x.id.startsWith("disp_")))return unknown;
  // A positive match is sufficient to block a payout. An absent match is
  // not proof of complete dispute history until provider coverage is validated.
  return {complete:false,hasRefund:refunds.body.items.length>0,hasDispute:disputes.body.items.some(x=>x.payment_id===paymentId)};
 }catch{return unknown;}
}
