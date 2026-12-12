import {publicationPresentation} from "../legal/publication-recovery.js";

// UI guidance only. No payment, publishing or entitlement authorization here.
// A missing or incomplete history is never proof that a payment can be made.
export function mySitesPaymentAttention(rows,projectIds){
 const allowed=new Set(projectIds),result={};
 for(const row of rows||[]){
  if(!allowed.has(row.project_id))continue;
  const rank={reserved:1,reconciliation_required:2,payment_pending:2,captured_pending:3,late_payment_review:3}[row.status]||0;
  if(rank>(result[row.project_id]?.rank||0))result[row.project_id]={rank,status:row.status};
 }
 return result;
}
export function mySitesCardPresentation(site,entry,payment,now=Date.now()){
 const publication=publicationPresentation(site),live=publication.live,canOpen=live&&Boolean(site.slug);
 const expired=entry?.status==="expired"&&!entry.error&&Number.isFinite(Date.parse(entry.expiresAt))&&Date.parse(entry.expiresAt)<=now;
 const active=entry?.status==="active"&&!entry.error&&Number.isFinite(Date.parse(entry.expiresAt))&&Date.parse(entry.expiresAt)>now;
 const held=site.legalPublicationStatus==="held";
 const unknown=site.status==="published"&&site.legalPublicationStatus==="unknown";
 const detail=held?"Your website needs a policy review before it can be public. If paid access is active, republish without another payment.":unknown?"We could not verify whether your website is online. Refresh its status.":live?(site.legalPublicationStatus==="live"?"Your website is online.":"Your website is marked as published.") : site.status==="published"?"Your website is not public. Check its publishing access.":"Your website is private.";
 const base={detail,accessNote:expired?"Your verified publishing period has ended.":active?"Your publishing access is active.":null,attention:null,action:"preview",label:"Preview & publish",emphasize:false};
 if(payment?.status==="late_payment_review")return {...base,attention:"An earlier payment needs review. Check its record before paying again.",action:"billing",label:"Review payment history",emphasize:true};
 if(payment?.status==="captured_pending")return {...base,attention:"Payment recorded. Review the existing payment before paying again.",action:"manage",label:"Review payment status",emphasize:true};
 if(["reconciliation_required","payment_pending"].includes(payment?.status))return {...base,attention:"An earlier payment needs verification. Do not pay again before checking it.",action:"manage",label:"Check payment status",emphasize:true};
 if(payment?.status==="reserved")return {...base,attention:"You have an existing checkout. Review that order before starting another.",action:"manage",label:"Review existing checkout",emphasize:true};
 if(held)return {...base,action:"preview",label:"Review & republish",emphasize:true};
 if(unknown)return {...base,action:"refresh",label:"Check website status",emphasize:true};
 if(expired&&!live)return {...base,action:"manage",label:"Review renewal",emphasize:true};
 if(canOpen)return {...base,action:"open",label:"Open website"};
 if(site.status==="published"||live)return {...base,action:"manage",label:"Check publishing access",emphasize:true};
 return {...base,attention:"Already paid? Check the existing order before paying again."};
}
