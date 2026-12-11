export const DISCOVERY_SOURCES=Object.freeze([
 ["instagram","Instagram"],["youtube","YouTube"],["google","Google"],["whatsapp","WhatsApp"],["word_of_mouth","Friend or family"],["affiliate_or_influencer","Affiliate or influencer"],["other","Other"]
].map(Object.freeze));
export const discoveryLabel=s=>DISCOVERY_SOURCES.find(x=>x[0]===s)?.[1]??null;
const count=v=>Number.isSafeInteger(v)&&v>=0;
export function validateDiscoveryFeedback(v){
 if(!v||typeof v.eligible!=="boolean"||!(v.answer===null||v.answer==="skipped"||discoveryLabel(v.answer))||v.eligible&&v.answer!==null)throw Error("discovery_feedback_invalid");
 return {eligible:v.eligible,answer:v.answer};
}
export function validateDiscoverySummary(v){
 if(!v||v.version!==1||v.mode!=="test"||v.basis!=="self_reported_respondents"||!count(v.skipped)||!Array.isArray(v.rows)||v.rows.length>DISCOVERY_SOURCES.length)throw Error("discovery_summary_invalid");
 const seen=new Set();
 for(const r of v.rows){
  if(!r||!discoveryLabel(r.source)||seen.has(r.source)||!count(r.respondents)||r.respondents<1||!count(r.captured_accounts)||r.captured_accounts>r.respondents||!count(r.gross_minor)||r.captured_accounts===0&&r.gross_minor!==0||r.captured_accounts>0&&r.gross_minor===0)throw Error("discovery_summary_row_invalid");
  seen.add(r.source);
 }
 return {rows:v.rows.map(r=>({source:r.source,respondents:r.respondents,captured_accounts:r.captured_accounts,gross_minor:r.gross_minor})),skipped:v.skipped};
}
