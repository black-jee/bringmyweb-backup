// Commercial review only. Never used by the existing checkout or entitlement writer.
export const REVISION=2;
const plan=(id,days,amountMinor)=>Object.freeze({id,days,amountMinor});
const plans=prices=>Object.freeze([plan("publish_1_month",30,prices[0]),plan("publish_3_months",90,prices[1]),plan("publish_6_months",180,prices[2]),plan("publish_12_months",365,prices[3])]);
export const CATALOGUE=Object.freeze({
 tpl_biostudio_v1:Object.freeze({label:"BioStudio",item:"products",base:30,extra:20,packMinor:7900,plans:plans([29900,69900,119900,199900])}),
 tpl_skillbridge_education_v1:Object.freeze({label:"SkillBridge",item:"courses",base:12,extra:8,packMinor:9900,plans:plans([39900,89900,149900,249900])})
});
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function get(id){if(!Object.hasOwn(CATALOGUE,id))throw Error("Unknown template");return CATALOGUE[id];}
function find(id,planId){const p=get(id).plans.find(p=>p.id===planId);if(!p)throw Error("Unknown plan");return p;}
function time(s){if(typeof s!=="string"||!/(?:Z|[+-]\d\d:\d\d)$/.test(s)||!Number.isFinite(Date.parse(s)))throw Error("Explicit valid timestamp required");return Date.parse(s);}
const ceil=(n,d)=>Number((BigInt(n)+BigInt(d)-1n)/BigInt(d));
export function comparePlan(id,planId){const p=find(id,planId),periods=Math.floor(p.days/30);return Object.freeze({...p,per30Minor:ceil(p.amountMinor*30,p.days),comparisonDays:periods*30,savingsMinor:Math.max(0,periods*get(id).plans[0].amountMinor-p.amountMinor)});}
export function reviewOffer({packageId,planId,ownerId,firstPaid,minimumMinor,offer=null,now}){
 const p=find(packageId,planId),at=time(now);
 if(typeof ownerId!=="string"||!ownerId||typeof firstPaid!=="boolean"||!int(minimumMinor,1,100000000))throw Error("Verified account history and selling floor required");
 let discount=0;
 if(offer!==null){
 if(!offer||typeof offer.id!=="string"||!offer.id||offer.packageId!==packageId||offer.planId!==planId||offer.revision!==REVISION||offer.redeemed!==false||offer.revoked!==false||!int(offer.discountMinor,1,p.amountMinor-1)||at<time(offer.startsAt)||at>=time(offer.endsAt))throw Error("Offer unavailable");
 if(offer.kind==="personal"){if(offer.ownerId!==ownerId)throw Error("Wrong owner");}
 else if(offer.kind==="introductory"){if(!firstPaid||planId!=="publish_3_months"||offer.ownerId!=null)throw Error("Introductory offer unavailable");}
 else throw Error("Unknown offer");
 discount=offer.discountMinor;
 }
 if(p.amountMinor-discount<minimumMinor)throw Error("Below approved selling floor");
 return Object.freeze({reviewOnly:true,packageId,planId,ownerId,revision:REVISION,days:p.days,currency:"INR",baseMinor:p.amountMinor,discountMinor:discount,amountMinor:p.amountMinor-discount,offerId:offer?.id??null});
}
export function reviewPack({packageId,projectId,activePaid,packActive,remainingCapacity,now,expiresAt}){
 const p=get(packageId),ms=time(expiresAt)-time(now);
 if(typeof projectId!=="string"||!projectId||activePaid!==true||packActive!==false||remainingCapacity!==0||ms<=0||ms>366*86400000)throw Error("Expansion unavailable");
 const days=Math.ceil(ms/86400000);
 return Object.freeze({reviewOnly:true,packageId,projectId,revision:REVISION,days,expiresAt,amountMinor:ceil(p.packMinor*days,30),capacity:p.base+p.extra,commissionMinor:0,extendsPublishing:false});
}
export function reviewCapacity(packageId,count,packActive){const p=get(packageId);if(!int(count,0,10000)||typeof packActive!=="boolean")throw Error("Invalid capacity");const limit=p.base+(packActive?p.extra:0);return Object.freeze({limit,canAdd:count<limit,overLimit:count>limit,preserveExisting:true});}
// Illustrative input only; real eligibility must be derived by the locked server from complete Live payment history.
export function reviewCommission({paymentMode,kind,firstPaid,attributed,verified,refunded,eligibleMinor,rateBps}){
 if(!int(eligibleMinor,0,100000000)||!int(rateBps,0,3000))throw Error("Invalid commission basis or rate");
 if(paymentMode!=="live"||kind!=="initial_publish"||firstPaid!==true||attributed!==true||verified!==true||refunded!==false)return 0;
 return Number(BigInt(eligibleMinor)*BigInt(rateBps)/10000n);
}
export function reviewContribution({amountMinor,commissionMinor,gatewayBps,outputTaxBps,operatingMinor}){
 if(!int(amountMinor,1,100000000)||!int(commissionMinor,0,amountMinor)||!int(gatewayBps,0,10000)||!int(outputTaxBps,0,10000)||!int(operatingMinor,0,100000000))throw Error("Invalid cost assumptions");
 const feeMinor=ceil(amountMinor*gatewayBps,10000),taxMinor=ceil(amountMinor*outputTaxBps,10000+outputTaxBps);
 return Object.freeze({feeMinor,taxMinor,contributionMinor:amountMinor-feeMinor-taxMinor-commissionMinor-operatingMinor});
}
export function isCommercialReviewRoute({environment,supabaseUrl,allowed,search}){return environment==="preview"&&supabaseUrl==="https://vctyqqzedytovfsayqae.supabase.co"&&allowed===true&&new URLSearchParams(search).get("commercial-review")==="1";}
