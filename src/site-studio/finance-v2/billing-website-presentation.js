import {activeEntitlement} from "../entitlement-ui.js";
import {publishingAccessLabel} from "./publishing-access-label.js";

// Display only: never authorize purchases, infer publication, or calculate plan eligibility.
const DAY=86400000,HOUR=3600000,MINUTE=60000;
export function billingWebsitePresentation(entry,now=Date.now()){
 const base=publishingAccessLabel(entry,now);
 const active=activeEntitlement(entry,now);
 const expires=Date.parse(entry?.expiresAt);
 const remaining=active?expires-now:0;
 const knownExpiry=!entry?.error&&["active","expired"].includes(entry?.status)&&Number.isFinite(expires)&&!(entry.status==="expired"&&expires>now);
 let timeLeft=null;
 if(active){
  if(remaining>=DAY)timeLeft=Math.floor(remaining/DAY)+(Math.floor(remaining/DAY)===1?" day":" days")+" left";
  else if(remaining>=HOUR)timeLeft=Math.floor(remaining/HOUR)+(Math.floor(remaining/HOUR)===1?" hour":" hours")+" left";
  else if(remaining>=MINUTE)timeLeft=Math.floor(remaining/MINUTE)+(Math.floor(remaining/MINUTE)===1?" minute":" minutes")+" left";
  else timeLeft="Less than a minute left";
 }
 const expiring=active&&remaining<=3*DAY;
 const ended=knownExpiry&&!active&&(entry.status==="expired"||expires<=now);
 return {
  ...base,
  tone:expiring?"soon":active?"active":ended?"ended":"neutral",
  title:expiring?base.title+" · Ending soon":base.title,
  action:active&&entry.type==="paid"&&expiring?"Review renewal":ended?"Review renewal":entry?.status==="eligible"&&!entry.error?"View publishing options":base.action,
  expiry:knownExpiry?entry.expiresAt:null,
  expiryLabel:ended?"Access ended":"Valid until",
  timeLeft
 };
}
