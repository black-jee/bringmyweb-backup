import {activeEntitlement} from "../entitlement-ui.js";

export function publishingAccessLabel(entitlement,now=Date.now()){
 if(!entitlement)return {title:"Checking access",note:"Verifying publishing status.",action:"Manage publishing"};
 if(entitlement.error)return {title:"Access unavailable",note:"Publishing status could not be confirmed. Open the website to check.",action:"Check access"};
 if(entitlement.status==="expired"&&Date.parse(entitlement.expiresAt)>now)return {title:"Publishing validity needs confirmation",note:"Refresh publishing status before deciding whether to renew.",action:"Check access"};
 if(activeEntitlement(entitlement,now))return {title:entitlement.type==="trial"?"Free trial active":entitlement.type==="complimentary"?"Complimentary access active":entitlement.type==="paid"?"Paid access active":"Publishing access active",note:"Valid until "+new Date(entitlement.expiresAt).toLocaleString("en-IN"),action:"Manage publishing"};
 if(entitlement.status==="expired"||(entitlement.status==="active"&&Number.isFinite(Date.parse(entitlement.expiresAt))&&Date.parse(entitlement.expiresAt)<=now))return {title:"Publishing access ended",note:"Your saved website is protected.",action:"Renew publishing"};
 if(entitlement.status==="eligible")return {title:entitlement.type==="trial"?"Free trial available":"Free publishing invitation",note:"Review available access on this website.",action:"Manage publishing"};
 return {title:"No confirmed active access",note:"Open this website to check its publishing options.",action:"Manage publishing"};
}
