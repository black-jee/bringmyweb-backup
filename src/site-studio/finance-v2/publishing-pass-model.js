import {activeEntitlement} from "../entitlement-ui.js";
import {billingWebsitePresentation} from "./billing-website-presentation.js";
const timestamp=v=>typeof v==="string"&&v.trim()&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
// Keep the interval from the SAME authorized entitlement response, never an order's original term.
export function verifiedPassInterval(raw,entry){
 const row=Array.isArray(raw)&&raw.length===1?raw[0]:Array.isArray(raw)?null:raw;
 const start=timestamp(row?.starts_at),end=timestamp(entry?.expiresAt);
 return !entry?.error&&["active","expired"].includes(entry?.status)&&start!==null&&end!==null&&start<end?{startsAt:row.starts_at,expiresAt:entry.expiresAt}:null;
}
export function publishingPass(site,entry,interval,account,now=Date.now()){
 const confirmed=!entry?.error&&["active","expired"].includes(entry?.status)&&timestamp(entry.expiresAt)!==null;
 // A past publication is evidence of history, not an entitlement. A slug alone is not proof.
 const historical=site.status==="published"||timestamp(account?.first_published_at)!==null;
 if(!confirmed&&!historical)return null;
 const contradictory=confirmed&&entry.status==="expired"&&timestamp(entry.expiresAt)>now;
 if(contradictory)return {tone:"unknown",active:false,percent:null,startsAt:null,expiry:null,timeLeft:null,title:"Publishing validity needs confirmation",type:"Previous publishing",renew:false};
 const v=billingWebsitePresentation(entry,now),active=activeEntitlement(entry,now);
 const start=timestamp(interval?.startsAt),end=timestamp(interval?.expiresAt);
 const valid=confirmed&&interval?.expiresAt===entry.expiresAt&&start!==null&&end!==null&&start<end&&start<=now;
 const percent=valid&&(active||v.tone==="ended"&&end<=now)?(active?Math.max(0,Math.min(100,(end-now)/(end-start)*100)):0):null;
 const tone=active?(entry.type==="trial"?"trial":v.tone==="soon"?"soon":"active"):v.tone==="ended"?"ended":"unknown";
 return {...v,tone,active,percent,startsAt:valid?interval.startsAt:null,expiry:confirmed?v.expiry:null,
 title:confirmed?v.title:"Publishing history · access not confirmed",
 type:confirmed?({paid:"Paid access",trial:"Free trial",complimentary:"Complimentary access",grace:"Grace access"}[entry.type]||"Publishing access"):"Previous publishing",
 renew:confirmed&&(v.tone==="ended"||active&&(entry.type==="trial"||v.tone==="soon"))&&site.legalPublicationStatus!=="held"};
}
export function passDate(value){
 if(timestamp(value)===null)return null;
 const date=new Date(value);
 return {day:new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"long",year:"numeric",timeZone:"Asia/Kolkata"}).format(date),time:new Intl.DateTimeFormat("en-IN",{hour:"numeric",minute:"2-digit",hour12:true,timeZone:"Asia/Kolkata"}).format(date).toUpperCase()+" IST"};
}
